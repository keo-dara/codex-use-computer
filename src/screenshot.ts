import { execFileSync } from "node:child_process";
import { readFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delayTimer } from "node:timers/promises";

import { imageToJimp, mouse, screen } from "@nut-tree-fork/nut-js";
import Jimp from "jimp";
import sharp from "sharp";

export type Pixel = {
  x: number;
  y: number;
};

export type ScreenSize = {
  width: number;
  height: number;
};

export type MutableImage = {
  getWidth(): number;
  getHeight(): number;
  resize(width: number, height: number): unknown;
  setPixelColor(color: number, x: number, y: number): unknown;
  getBufferAsync(mimeType: string): Promise<Buffer>;
};

export type ScreenshotResult = {
  content: [
    {
      type: "text";
      text: string;
    },
    {
      type: "image";
      data: string;
      mimeType: "image/png";
    },
  ];
};

const MAX_API_IMAGE_WIDTH = 2048;
const MAX_API_IMAGE_HEIGHT = 2048;
const CURSOR_CROSSHAIR_COLOR = 0xff0000ff;
const CURSOR_CROSSHAIR_SIZE = 20;
const CURSOR_CROSSHAIR_THICKNESS = 3;
const SCREENSHOT_DELAY_MS = 1000;

export function buildScreenshotResult(options: {
  imageWidth: number;
  imageHeight: number;
  base64Data: string;
}): ScreenshotResult {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify({
          image_width: options.imageWidth,
          image_height: options.imageHeight,
        }),
      },
      {
        type: "image",
        data: options.base64Data,
        mimeType: "image/png",
      },
    ],
  };
}

export type GetScreenshotOptions = {
  platform?: NodeJS.Platform;
  delay?: (ms: number) => Promise<void>;
  getCursorPosition?: () => Promise<Pixel>;
  getScreenSize?: () => Promise<ScreenSize>;
  capturePrimary?: () => Promise<MutableImage>;
  captureFallback?: () => Promise<MutableImage>;
  compressPng?: (buffer: Buffer) => Promise<Buffer>;
};

export async function getScreenshot(
  options: GetScreenshotOptions = {}
): Promise<ScreenshotResult> {
  const platform = options.platform ?? process.platform;

  if (platform !== "darwin") {
    throw new Error("get_screenshot is supported only on macOS");
  }

  const delay = options.delay ?? defaultDelay;
  const getCursorPosition = options.getCursorPosition ?? defaultGetCursorPosition;
  const getScreenSize = options.getScreenSize ?? defaultGetScreenSize;
  const capturePrimary = options.capturePrimary ?? capturePrimaryImage;
  const captureFallback = options.captureFallback ?? captureFallbackImage;
  const compressPng = options.compressPng ?? defaultCompressPng;

  await delay(SCREENSHOT_DELAY_MS);

  const [cursorPosition, screenSize] = await Promise.all([
    getCursorPosition(),
    getScreenSize(),
  ]);

  let image: MutableImage;

  try {
    image = await capturePrimary();
  } catch {
    try {
      image = await captureFallback();
    } catch (fallbackError) {
      const message =
        fallbackError instanceof Error ? fallbackError.message : String(fallbackError);
      throw new Error(`Failed to capture screenshot on macOS: ${message}`);
    }
  }

  const scale = getSizeToApiScale(image.getWidth(), image.getHeight());
  if (scale < 1) {
    image.resize(
      Math.floor(image.getWidth() * scale),
      Math.floor(image.getHeight() * scale)
    );
  }

  const logicalToImageScale = Math.max(
    screenSize.width / image.getWidth(),
    screenSize.height / image.getHeight()
  );

  const cursorInImage = mapCursorToImageCoordinates({
    cursorX: cursorPosition.x,
    cursorY: cursorPosition.y,
    logicalToImageScale,
  });

  for (const pixel of getCrosshairPixels({
    imageWidth: image.getWidth(),
    imageHeight: image.getHeight(),
    centerX: cursorInImage.x,
    centerY: cursorInImage.y,
    crosshairSize: CURSOR_CROSSHAIR_SIZE,
    thickness: CURSOR_CROSSHAIR_THICKNESS,
  })) {
    image.setPixelColor(CURSOR_CROSSHAIR_COLOR, pixel.x, pixel.y);
  }

  const pngBuffer = await image.getBufferAsync("image/png");
  const optimizedBuffer = await compressPng(pngBuffer);

  return buildScreenshotResult({
    imageWidth: image.getWidth(),
    imageHeight: image.getHeight(),
    base64Data: optimizedBuffer.toString("base64"),
  });
}

export function getSizeToApiScale(width: number, height: number): number {
  if (width <= 0 || height <= 0) {
    throw new Error("Image dimensions must be positive");
  }

  return Math.min(
    1,
    MAX_API_IMAGE_WIDTH / width,
    MAX_API_IMAGE_HEIGHT / height
  );
}

export function mapCursorToImageCoordinates(options: {
  cursorX: number;
  cursorY: number;
  logicalToImageScale: number;
}): Pixel {
  if (options.logicalToImageScale <= 0) {
    throw new Error("logicalToImageScale must be positive");
  }

  return {
    x: Math.floor(options.cursorX / options.logicalToImageScale),
    y: Math.floor(options.cursorY / options.logicalToImageScale),
  };
}

export function getCrosshairPixels(options: {
  imageWidth: number;
  imageHeight: number;
  centerX: number;
  centerY: number;
  crosshairSize?: number;
  thickness?: number;
}): Pixel[] {
  const crosshairSize = options.crosshairSize ?? 20;
  const thickness = options.thickness ?? 3;
  const uniquePixels = new Map<string, Pixel>();

  const minX = Math.max(0, options.centerX - crosshairSize);
  const maxX = Math.min(options.imageWidth - 1, options.centerX + crosshairSize);
  const minY = Math.max(0, options.centerY - crosshairSize);
  const maxY = Math.min(options.imageHeight - 1, options.centerY + crosshairSize);
  const halfThickness = Math.floor(thickness / 2);

  for (let x = minX; x <= maxX; x += 1) {
    for (
      let y = options.centerY - halfThickness;
      y <= options.centerY + halfThickness;
      y += 1
    ) {
      addPixel(uniquePixels, options.imageWidth, options.imageHeight, x, y);
    }
  }

  for (let y = minY; y <= maxY; y += 1) {
    for (
      let x = options.centerX - halfThickness;
      x <= options.centerX + halfThickness;
      x += 1
    ) {
      addPixel(uniquePixels, options.imageWidth, options.imageHeight, x, y);
    }
  }

  return [...uniquePixels.values()];
}

function addPixel(
  pixels: Map<string, Pixel>,
  imageWidth: number,
  imageHeight: number,
  x: number,
  y: number
): void {
  if (x < 0 || x >= imageWidth || y < 0 || y >= imageHeight) {
    return;
  }

  pixels.set(`${x}:${y}`, { x, y });
}

async function defaultDelay(ms: number): Promise<void> {
  await delayTimer(ms);
}

async function defaultGetCursorPosition(): Promise<Pixel> {
  const point = await mouse.getPosition();
  return { x: point.x, y: point.y };
}

async function defaultGetScreenSize(): Promise<ScreenSize> {
  const [width, height] = await Promise.all([screen.width(), screen.height()]);
  return { width, height };
}

async function capturePrimaryImage(): Promise<MutableImage> {
  return imageToJimp(await screen.grab()) as unknown as MutableImage;
}

async function captureFallbackImage(): Promise<MutableImage> {
  const tmpPath = join(tmpdir(), `mcp-screenshot-${Date.now()}.png`);

  try {
    execFileSync("screencapture", ["-x", tmpPath]);
    const buffer = readFileSync(tmpPath);
    return (await Jimp.read(buffer)) as unknown as MutableImage;
  } finally {
    try {
      unlinkSync(tmpPath);
    } catch {
      // Ignore best-effort cleanup failures.
    }
  }
}

async function defaultCompressPng(buffer: Buffer): Promise<Buffer> {
  return sharp(buffer)
    .png({ quality: 80, compressionLevel: 9 })
    .toBuffer();
}
