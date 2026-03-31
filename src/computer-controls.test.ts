import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_SCROLL_AMOUNT,
  parseKeySequence,
  parseScrollInstruction,
  runComputerAction,
  scaleCoordinateFromApiToLogical,
} from "./computer-controls.js";

test("runComputerAction rejects mouse_move without coordinates", async () => {
  await assert.rejects(runComputerAction({ action: "mouse_move" }), /Coordinate required/);
});

test("runComputerAction rejects key without text", async () => {
  await assert.rejects(runComputerAction({ action: "key" }), /Text required/);
});

test("runComputerAction rejects type without text", async () => {
  await assert.rejects(runComputerAction({ action: "type" }), /Text required/);
});

test("runComputerAction rejects scroll without text", async () => {
  await assert.rejects(runComputerAction({ action: "scroll" }), /Text required/);
});

test("parseScrollInstruction uses the default amount when only a direction is provided", () => {
  assert.deepEqual(parseScrollInstruction("down"), {
    direction: "down",
    amount: DEFAULT_SCROLL_AMOUNT,
  });
});

test("parseScrollInstruction parses explicit amounts", () => {
  assert.deepEqual(parseScrollInstruction("up:500"), {
    direction: "up",
    amount: 500,
  });
});

test("parseScrollInstruction rejects malformed values", () => {
  assert.throws(() => parseScrollInstruction("bad"), /Invalid scroll direction/);
  assert.throws(() => parseScrollInstruction("left:abc"), /Invalid scroll amount/);
  assert.throws(() => parseScrollInstruction("right:0"), /Invalid scroll amount/);
});

test("scaleCoordinateFromApiToLogical maps API coordinates back to logical coordinates", () => {
  assert.deepEqual(
    scaleCoordinateFromApiToLogical({
      coordinate: [1024, 615],
      logicalWidth: 2500,
      logicalHeight: 1500,
    }),
    { x: 1250, y: 751 }
  );
});

test("scaleCoordinateFromApiToLogical rejects out-of-bounds logical coordinates", () => {
  assert.throws(
    () =>
      scaleCoordinateFromApiToLogical({
        coordinate: [3000, 2000],
        logicalWidth: 2500,
        logicalHeight: 1500,
      }),
    /outside display bounds/
  );
});

test("runComputerAction scales API coordinates and moves the mouse", async () => {
  let movedTo: { x: number; y: number } | undefined;

  const result = await runComputerAction(
    {
      action: "mouse_move",
      coordinate: [1024, 615],
    },
    {
      platform: "darwin",
      getScreenSize: async () => ({ width: 2500, height: 1500 }),
      moveMouse: async (point: { x: number; y: number }) => {
        movedTo = point;
      },
    }
  );

  assert.deepEqual(result, { ok: true });
  assert.deepEqual(movedTo, { x: 1250, y: 751 });
});

test("runComputerAction parses scroll instructions and scrolls at an optional coordinate", async () => {
  let movedTo: { x: number; y: number } | undefined;
  let scrolled: { direction: string; amount: number } | undefined;

  const result = await runComputerAction(
    {
      action: "scroll",
      coordinate: [1024, 615],
      text: "down:500",
    },
    {
      platform: "darwin",
      getScreenSize: async () => ({ width: 2500, height: 1500 }),
      moveMouse: async (point: { x: number; y: number }) => {
        movedTo = point;
      },
      scroll: async (instruction: { direction: string; amount: number }) => {
        scrolled = instruction;
      },
    }
  );

  assert.deepEqual(result, { ok: true });
  assert.deepEqual(movedTo, { x: 1250, y: 751 });
  assert.deepEqual(scrolled, { direction: "down", amount: 500 });
});

test("runComputerAction dispatches key actions", async () => {
  let keys: string | undefined;

  const result = await runComputerAction(
    {
      action: "key",
      text: "LeftCmd+Space",
    },
    {
      platform: "darwin",
      pressKeys: async (value: string) => {
        keys = value;
      },
    }
  );

  assert.deepEqual(result, { ok: true });
  assert.equal(keys, "LeftCmd+Space");
});

test("runComputerAction dispatches type actions", async () => {
  let typed: string | undefined;

  const result = await runComputerAction(
    {
      action: "type",
      text: "hello",
    },
    {
      platform: "darwin",
      typeText: async (value: string) => {
        typed = value;
      },
    }
  );

  assert.deepEqual(result, { ok: true });
  assert.equal(typed, "hello");
});

test("parseKeySequence keeps explicit nut-js key names", () => {
  assert.deepEqual(parseKeySequence("LeftCmd+Space"), ["LeftCmd", "Space"]);
});

test("parseKeySequence supports common aliases", () => {
  assert.deepEqual(parseKeySequence("cmd+shift+a"), ["LeftCmd", "LeftShift", "A"]);
  assert.deepEqual(parseKeySequence("ctrl+alt+delete"), [
    "LeftControl",
    "LeftAlt",
    "Delete",
  ]);
});

test("parseKeySequence rejects unknown keys", () => {
  assert.throws(() => parseKeySequence("MagicKey"), /Unknown key/);
});
