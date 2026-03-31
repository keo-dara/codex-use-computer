import { getSizeToApiScale } from "./screenshot.js";
import { keyboard, Key, mouse, Point as NutPoint, screen } from "@nut-tree-fork/nut-js";

export type ComputerAction = "key" | "type" | "mouse_move" | "scroll";
export type ScrollDirection = "up" | "down" | "left" | "right";
export type Point = { x: number; y: number };
export type ScreenSize = { width: number; height: number };
export type ScrollInstruction = { direction: ScrollDirection; amount: number };

export type ComputerActionInput = {
  action: ComputerAction;
  coordinate?: [number, number];
  text?: string;
};

export type ComputerActionResult = {
  ok: true;
};

export const DEFAULT_SCROLL_AMOUNT = 300;
const KEY_NAME_ALIASES: Record<string, string> = {
  alt: "LeftAlt",
  cmd: "LeftCmd",
  command: "LeftCmd",
  ctrl: "LeftControl",
  control: "LeftControl",
  delete: "Delete",
  enter: "Return",
  option: "LeftAlt",
  return: "Return",
  shift: "LeftShift",
  space: "Space",
};
const VALID_KEY_NAMES = new Set(
  Object.keys(Key).filter((key) => Number.isNaN(Number(key)))
);

export type RunComputerActionOptions = {
  platform?: NodeJS.Platform;
  getScreenSize?: () => Promise<ScreenSize>;
  moveMouse?: (point: Point) => Promise<void>;
  scroll?: (instruction: ScrollInstruction) => Promise<void>;
  pressKeys?: (value: string) => Promise<void>;
  typeText?: (value: string) => Promise<void>;
};

export function parseScrollInstruction(text: string): {
  direction: ScrollDirection;
  amount: number;
} {
  const [rawDirection, rawAmount] = text.split(":", 2);

  if (
    rawDirection !== "up" &&
    rawDirection !== "down" &&
    rawDirection !== "left" &&
    rawDirection !== "right"
  ) {
    throw new Error("Invalid scroll direction");
  }

  if (rawAmount === undefined) {
    return {
      direction: rawDirection,
      amount: DEFAULT_SCROLL_AMOUNT,
    };
  }

  if (!/^\d+$/.test(rawAmount)) {
    throw new Error("Invalid scroll amount");
  }

  const amount = Number.parseInt(rawAmount, 10);
  if (amount <= 0) {
    throw new Error("Invalid scroll amount");
  }

  return {
    direction: rawDirection,
    amount,
  };
}

export function parseKeySequence(text: string): string[] {
  return text.split("+").map((part) => normalizeKeyName(part.trim()));
}

export function scaleCoordinateFromApiToLogical(options: {
  coordinate: [number, number];
  logicalWidth: number;
  logicalHeight: number;
}): Point {
  const apiScaleFactor = getSizeToApiScale(options.logicalWidth, options.logicalHeight);
  const scale = 1 / apiScaleFactor;
  const x = Math.round(options.coordinate[0] * scale);
  const y = Math.round(options.coordinate[1] * scale);

  if (x < 0 || x >= options.logicalWidth || y < 0 || y >= options.logicalHeight) {
    throw new Error(
      `Coordinates (${x}, ${y}) are outside display bounds of ${options.logicalWidth}x${options.logicalHeight}`
    );
  }

  return { x, y };
}

export async function runComputerAction(
  input: ComputerActionInput,
  options: RunComputerActionOptions = {}
): Promise<ComputerActionResult> {
  const platform = options.platform ?? process.platform;
  if (platform !== "darwin") {
    throw new Error("computer is supported only on macOS");
  }

  switch (input.action) {
    case "mouse_move": {
      if (!input.coordinate) {
        throw new Error("Coordinate required for mouse_move");
      }

      const getScreenSize = options.getScreenSize ?? defaultGetScreenSize;
      const moveMouse = options.moveMouse ?? defaultMoveMouse;
      const screenSize = await getScreenSize();
      const point = scaleCoordinateFromApiToLogical({
        coordinate: input.coordinate,
        logicalWidth: screenSize.width,
        logicalHeight: screenSize.height,
      });

      await moveMouse(point);
      return { ok: true };
    }

    case "key": {
      if (!input.text) {
        throw new Error("Text required for key");
      }

      const pressKeys = options.pressKeys ?? defaultPressKeys;
      await pressKeys(input.text);
      return { ok: true };
    }

    case "type": {
      if (!input.text) {
        throw new Error("Text required for type");
      }

      const typeText = options.typeText ?? defaultTypeText;
      await typeText(input.text);
      return { ok: true };
    }

    case "scroll": {
      if (!input.text) {
        throw new Error("Text required for scroll");
      }

      const scroll = options.scroll ?? defaultScroll;
      const instruction = parseScrollInstruction(input.text);

      if (input.coordinate) {
        const getScreenSize = options.getScreenSize ?? defaultGetScreenSize;
        const moveMouse = options.moveMouse ?? defaultMoveMouse;
        const screenSize = await getScreenSize();
        const point = scaleCoordinateFromApiToLogical({
          coordinate: input.coordinate,
          logicalWidth: screenSize.width,
          logicalHeight: screenSize.height,
        });
        await moveMouse(point);
      }

      await scroll(instruction);
      return { ok: true };
    }
  }
}

function normalizeKeyName(text: string): string {
  if (text.length === 0) {
    throw new Error("Unknown key: ");
  }

  const alias = KEY_NAME_ALIASES[text.toLowerCase()];
  if (alias) {
    return alias;
  }

  if (/^[a-z]$/i.test(text)) {
    return text.toUpperCase();
  }

  if (/^\d$/.test(text)) {
    const name = `Num${text}`;
    if (VALID_KEY_NAMES.has(name)) {
      return name;
    }
  }

  if (/^[A-Z][A-Za-z0-9]*$/.test(text) && VALID_KEY_NAMES.has(text)) {
    return text;
  }

  throw new Error(`Unknown key: ${text}`);
}

async function defaultGetScreenSize(): Promise<ScreenSize> {
  const [width, height] = await Promise.all([screen.width(), screen.height()]);
  return { width, height };
}

async function defaultMoveMouse(point: Point): Promise<void> {
  await mouse.setPosition(new NutPoint(point.x, point.y));
}

async function defaultPressKeys(value: string): Promise<void> {
  const keyValues = parseKeySequence(value).map(
    (keyName) => Key[keyName as keyof typeof Key] as Key
  );
  await keyboard.pressKey(...keyValues);
  await keyboard.releaseKey(...keyValues);
}

async function defaultTypeText(value: string): Promise<void> {
  await keyboard.type(value);
}

async function defaultScroll(instruction: ScrollInstruction): Promise<void> {
  switch (instruction.direction) {
    case "up":
      await mouse.scrollUp(instruction.amount);
      break;
    case "down":
      await mouse.scrollDown(instruction.amount);
      break;
    case "left":
      await mouse.scrollLeft(instruction.amount);
      break;
    case "right":
      await mouse.scrollRight(instruction.amount);
      break;
  }
}
