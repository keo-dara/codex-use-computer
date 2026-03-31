import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type MousePosition = {
  x: number;
  y: number;
  screenWidth: number;
  screenHeight: number;
};

export type GetMousePositionOptions = {
  platform?: NodeJS.Platform;
  runCommand?: () => Promise<string>;
};

export function parseMousePositionOutput(raw: string): MousePosition {
  const values = Object.fromEntries(
    raw
      .trim()
      .split(/\s+/)
      .map((part) => part.split("=", 2))
  );

  const x = parseRequiredInteger(values.x, "x");
  const y = parseRequiredInteger(values.y, "y");
  const screenWidth = parseRequiredInteger(values.screenWidth, "screenWidth");
  const screenHeight = parseRequiredInteger(values.screenHeight, "screenHeight");

  if (screenWidth <= 0) {
    throw new Error("screenWidth must be a positive integer");
  }

  if (screenHeight <= 0) {
    throw new Error("screenHeight must be a positive integer");
  }

  return {
    x,
    y,
    screenWidth,
    screenHeight,
  };
}

export async function getMousePosition(
  options: GetMousePositionOptions = {}
): Promise<MousePosition> {
  const platform = options.platform ?? process.platform;

  if (platform !== "darwin") {
    throw new Error("get_mouse_position is supported only on macOS");
  }

  const runCommand = options.runCommand ?? runMacOSMousePositionCommand;
  const raw = await runCommand();

  return parseMousePositionOutput(raw);
}

function parseRequiredInteger(value: string | undefined, field: string): number {
  if (value === undefined) {
    throw new Error(`Missing ${field}`);
  }

  if (!/^-?\d+$/.test(value)) {
    throw new Error(`${field} must be an integer`);
  }

  return Number.parseInt(value, 10);
}

async function runMacOSMousePositionCommand(): Promise<string> {
  try {
    const { stdout } = await execFileAsync("swift", ["-e", SWIFT_MOUSE_SCRIPT], {
      encoding: "utf8",
      maxBuffer: 1024 * 1024,
    });

    return stdout.trim();
  } catch (error) {
    const message = extractCommandErrorMessage(error);
    throw new Error(`Failed to read mouse position on macOS: ${message}`);
  }
}

function extractCommandErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null) {
    const stderr = "stderr" in error ? String(error.stderr ?? "").trim() : "";
    const message = "message" in error ? String(error.message) : "Unknown error";

    if (stderr.length > 0) {
      return stderr;
    }

    return message;
  }

  return String(error);
}

const SWIFT_MOUSE_SCRIPT = `
import AppKit

let mouse = NSEvent.mouseLocation

guard let screen = NSScreen.screens.first else {
  fputs("Unable to determine primary screen", stderr)
  exit(1)
}

let frame = screen.frame
let x = Int(mouse.x.rounded())
let y = Int((frame.height - mouse.y).rounded())
let screenWidth = Int(frame.width.rounded())
let screenHeight = Int(frame.height.rounded())

print("x=\\(x) y=\\(y) screenWidth=\\(screenWidth) screenHeight=\\(screenHeight)")
`;
