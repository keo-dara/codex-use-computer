import assert from "node:assert/strict";
import test from "node:test";

import {
  buildScreenshotResult,
  getScreenshot,
  getCrosshairPixels,
  getSizeToApiScale,
  mapCursorToImageCoordinates,
} from "./screenshot.js";

test("buildScreenshotResult formats the exact MCP payload shape", () => {
  const result = buildScreenshotResult({
    imageWidth: 800,
    imageHeight: 600,
    base64Data: "ZmFrZQ==",
  });

  assert.equal(result.content.length, 2);
  assert.deepEqual(result.content[0], {
    type: "text",
    text: JSON.stringify({
      image_width: 800,
      image_height: 600,
    }),
  });
  assert.deepEqual(result.content[1], {
    type: "image",
    data: "ZmFrZQ==",
    mimeType: "image/png",
  });
});

test("getSizeToApiScale returns 1 when the image already fits", () => {
  assert.equal(getSizeToApiScale(1000, 800), 1);
});

test("getSizeToApiScale shrinks oversized images", () => {
  assert.ok(getSizeToApiScale(5000, 3000) < 1);
});

test("mapCursorToImageCoordinates scales logical coordinates into image coordinates", () => {
  const point = mapCursorToImageCoordinates({
    cursorX: 200,
    cursorY: 100,
    logicalToImageScale: 2,
  });

  assert.deepEqual(point, { x: 100, y: 50 });
});

test("getCrosshairPixels clips the cursor overlay to image bounds", () => {
  const pixels = getCrosshairPixels({
    imageWidth: 10,
    imageHeight: 10,
    centerX: 1,
    centerY: 1,
    crosshairSize: 4,
    thickness: 3,
  });

  assert.ok(
    pixels.some((pixel: { x: number; y: number }) => pixel.x === 1 && pixel.y === 1)
  );
  assert.ok(
    pixels.every(
      (pixel: { x: number; y: number }) =>
        pixel.x >= 0 &&
        pixel.x < 10 &&
        pixel.y >= 0 &&
        pixel.y < 10
    )
  );
});

test("getScreenshot rejects non-macOS platforms", async () => {
  await assert.rejects(
    getScreenshot({
      platform: "linux",
      delay: async () => {},
      getCursorPosition: async () => ({ x: 1, y: 2 }),
      getScreenSize: async () => ({ width: 100, height: 100 }),
      capturePrimary: async () => createFakeImage(),
      captureFallback: async () => createFakeImage(),
      compressPng: async (buffer: Buffer) => buffer,
    }),
    /macOS/
  );
});

test("getScreenshot falls back when the primary capture path fails", async () => {
  let fallbackCalled = false;

  const result = await getScreenshot({
    platform: "darwin",
    delay: async () => {},
    getCursorPosition: async () => ({ x: 20, y: 40 }),
    getScreenSize: async () => ({ width: 100, height: 100 }),
    capturePrimary: async () => {
      throw new Error("primary capture failed");
    },
    captureFallback: async () => {
      fallbackCalled = true;
      return createFakeImage();
    },
    compressPng: async (buffer: Buffer) => buffer,
  });

  assert.equal(fallbackCalled, true);
  assert.equal(result.content.length, 2);
  assert.deepEqual(JSON.parse(result.content[0].text), {
    image_width: 100,
    image_height: 100,
  });
  assert.equal(result.content[1].mimeType, "image/png");
});

test("getScreenshot reports final resized dimensions and draws a cursor overlay", async () => {
  const image = createFakeImage(5000, 3000);

  const result = await getScreenshot({
    platform: "darwin",
    delay: async () => {},
    getCursorPosition: async () => ({ x: 250, y: 150 }),
    getScreenSize: async () => ({ width: 2500, height: 1500 }),
    capturePrimary: async () => image,
    captureFallback: async () => {
      throw new Error("fallback should not run");
    },
    compressPng: async (buffer: Buffer) => buffer,
  });

  assert.ok(image.pixels.length > 0);
  assert.deepEqual(JSON.parse(result.content[0].text), {
    image_width: image.width,
    image_height: image.height,
  });
  assert.ok(image.width < 5000);
  assert.ok(image.height < 3000);
});

function createFakeImage(width = 100, height = 100) {
  return {
    width,
    height,
    pixels: [] as Array<{ x: number; y: number; color: number }>,
    getWidth() {
      return this.width;
    },
    getHeight() {
      return this.height;
    },
    resize(width: number, height: number) {
      this.width = width;
      this.height = height;
      return this;
    },
    setPixelColor(color: number, x: number, y: number) {
      this.pixels.push({ color, x, y });
      return this;
    },
    async getBufferAsync(_mimeType: string) {
      return Buffer.from("png");
    },
  };
}
