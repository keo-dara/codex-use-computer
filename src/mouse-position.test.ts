import assert from "node:assert/strict";
import test from "node:test";

import {
  getMousePosition,
  parseMousePositionOutput,
} from "./mouse-position.js";

test("parseMousePositionOutput parses valid output", () => {
  const result = parseMousePositionOutput(
    "x=120 y=340 screenWidth=1440 screenHeight=900"
  );

  assert.deepEqual(result, {
    x: 120,
    y: 340,
    screenWidth: 1440,
    screenHeight: 900,
  });
});

test("parseMousePositionOutput rejects missing fields", () => {
  assert.throws(() => parseMousePositionOutput("x=1 y=2 screenWidth=1440"));
});

test("parseMousePositionOutput rejects non-numeric values", () => {
  assert.throws(() =>
    parseMousePositionOutput("x=nope y=2 screenWidth=1440 screenHeight=900")
  );
});

test("parseMousePositionOutput rejects non-positive screen sizes", () => {
  assert.throws(() =>
    parseMousePositionOutput("x=1 y=2 screenWidth=0 screenHeight=900")
  );
});

test("getMousePosition rejects non-macOS platforms", async () => {
  await assert.rejects(
    getMousePosition({
      platform: "linux",
      runCommand: async () => "x=1 y=2 screenWidth=1440 screenHeight=900",
    }),
    /macOS/
  );
});

test("getMousePosition parses command output", async () => {
  const result = await getMousePosition({
    platform: "darwin",
    runCommand: async () => "x=400 y=500 screenWidth=1728 screenHeight=1117",
  });

  assert.deepEqual(result, {
    x: 400,
    y: 500,
    screenWidth: 1728,
    screenHeight: 1117,
  });
});
