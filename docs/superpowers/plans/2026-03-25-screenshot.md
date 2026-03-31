# Screenshot MCP Tool Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a macOS-only `get_screenshot` MCP tool that returns a PNG screenshot with a red cursor crosshair and a JSON text block containing the returned image dimensions.

**Architecture:** Keep MCP registration in `src/index.ts` and move all screenshot capture, fallback handling, scaling, cursor mapping, crosshair drawing, PNG encoding, and payload formatting into a dedicated helper module. Use `@nut-tree-fork/nut-js` as the primary capture path, `screencapture` as the macOS fallback, and `sharp` for output compression.

**Tech Stack:** TypeScript, `@modelcontextprotocol/sdk`, `@nut-tree-fork/nut-js`, `sharp`, Node.js built-in test runner, macOS `screencapture`

---

**Implementation note:** `/Users/macbook/Personal/mcp` is not a git repository. Do not include commit steps while executing this plan unless the project is moved into a git repo first.

## File Structure

- Modify: `package.json`
  Extend the test script so screenshot tests run along with the existing mouse-position tests.

- Modify: `src/index.ts`
  Register `get_screenshot` and convert helper success/failure into MCP results.

- Create: `src/screenshot.ts`
  Implement capture orchestration, fallback logic, scaling, cursor mapping, crosshair drawing, encoding, and final payload assembly.

- Create: `src/screenshot.test.ts`
  Add deterministic tests for formatting and non-I/O logic.

## Chunk 1: Test Harness And Pure Screenshot Logic

### Task 1: Extend the test script for screenshot coverage

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Write the desired test command into the plan**

The `test` script should build first and then run both compiled test files:

```json
{
  "scripts": {
    "test": "npm run build && node --test build/mouse-position.test.js build/screenshot.test.js"
  }
}
```

- [ ] **Step 2: Update the script**

Modify `package.json` so the screenshot tests are included in the standard local test command.

- [ ] **Step 3: Verify the script changed**

Run: `npm run`
Expected: `test` shows both compiled test files

### Task 2: Write the first failing payload-format test

**Files:**
- Create: `src/screenshot.test.ts`
- Create: `src/screenshot.ts`

- [ ] **Step 1: Write a failing test for final MCP payload shape**

Add a test for a helper such as `buildScreenshotResult()` using fixture data:

```ts
const result = buildScreenshotResult({
  imageWidth: 800,
  imageHeight: 600,
  base64Data: "ZmFrZQ==",
});
```

Expected result:
- `content.length === 2`
- first item is text JSON with `image_width` and `image_height`
- second item is image data with `mimeType: "image/png"`

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test`
Expected: FAIL because `src/screenshot.ts` and its exported helper do not exist yet

- [ ] **Step 3: Implement the minimal payload helper**

Create `src/screenshot.ts` with:
- a minimal helper that formats the exact two-item MCP payload

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test`
Expected: PASS for the payload-format test

### Task 3: Add failing tests for scaling and cursor mapping helpers

**Files:**
- Modify: `src/screenshot.test.ts`
- Modify: `src/screenshot.ts`

- [ ] **Step 1: Add a failing scaling-factor test**

Add a test for a helper such as `getSizeToApiScale(width, height)`:
- returns `1` when image is already within target bounds
- returns `< 1` when image exceeds target bounds

Use concrete fixture sizes such as:
- `1000 x 800` -> `1`
- `5000 x 3000` -> less than `1`

- [ ] **Step 2: Add a failing cursor-mapping test**

Add a test for a helper such as `mapCursorToImageCoordinates()`:

```ts
const point = mapCursorToImageCoordinates({
  cursorX: 200,
  cursorY: 100,
  logicalToImageScale: 2,
});
```

Expected:

```ts
{ x: 100, y: 50 }
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL because the new helpers do not exist yet

- [ ] **Step 4: Implement the minimal helpers**

In `src/screenshot.ts`, add:
- `getSizeToApiScale(width, height)`
- `mapCursorToImageCoordinates(...)`

Requirements:
- keep aspect ratio scaling logic centralized
- keep cursor mapping deterministic and side-effect free

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS for payload-format, scaling, and cursor-mapping tests

### Task 4: Add failing crosshair-bounds tests

**Files:**
- Modify: `src/screenshot.test.ts`
- Modify: `src/screenshot.ts`

- [ ] **Step 1: Add a failing test for clipped crosshair math**

Design a pure helper such as `getCrosshairPixels()` that returns the set of pixel coordinates to color.

Add a test where the cursor is near the top-left corner and assert:
- no pixel coordinate is negative
- no pixel coordinate exceeds image bounds
- center point is included

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL because crosshair helper is not implemented yet

- [ ] **Step 3: Implement the minimal crosshair helper**

Add the helper to `src/screenshot.ts`:
- produce horizontal and vertical lines
- include thickness
- clip safely to the image rectangle

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS for all pure-helper tests

## Chunk 2: Screenshot Capture And Fallback Path

### Task 5: Add failing platform and fallback-selection tests

**Files:**
- Modify: `src/screenshot.test.ts`
- Modify: `src/screenshot.ts`

- [ ] **Step 1: Add a failing non-macOS test**

Add a test for `getScreenshot()` with injected dependencies:

```ts
await getScreenshot({
  platform: "linux",
  ...stubs
})
```

Expected:
- helper throws an error mentioning macOS

- [ ] **Step 2: Add a failing fallback test**

Stub dependencies so:
- primary capture throws
- fallback capture returns a fake image object or fixture-backed image adapter

Expected:
- `getScreenshot()` uses the fallback path
- the result is still formatted correctly

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL because `getScreenshot()` orchestration is not implemented yet

- [ ] **Step 4: Implement the orchestration boundary**

In `src/screenshot.ts`, add `async function getScreenshot(...)` with dependency injection for:
- platform
- delay
- cursor reader
- primary capture
- fallback capture
- image encoder/compressor if needed for testability

The helper must:
- reject non-macOS platforms before capture
- wait briefly before capture
- prefer primary capture
- fall back only when primary capture fails

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS for platform and fallback tests

### Task 6: Implement real capture helpers

**Files:**
- Modify: `src/screenshot.ts`

- [ ] **Step 1: Implement real cursor-position capture**

Use `mouse.getPosition()` from `@nut-tree-fork/nut-js`.

- [ ] **Step 2: Implement primary image capture**

Use `screen.grab()` and convert the result into a mutable image object suitable for resizing and pixel edits.

- [ ] **Step 3: Implement macOS fallback capture**

Use:

```bash
screencapture -x <tmpfile>
```

Then:
- read the file
- load it into the mutable image workflow
- best-effort delete the temp file

- [ ] **Step 4: Implement clear capture error propagation**

If both capture paths fail, throw an error that makes it obvious screenshot capture failed rather than parse or formatting logic.

- [ ] **Step 5: Verify the helper builds**

Run: `npm run build`
Expected: PASS

## Chunk 3: Image Annotation, Encoding, And MCP Wiring

### Task 7: Add failing tests for final orchestration result

**Files:**
- Modify: `src/screenshot.test.ts`
- Modify: `src/screenshot.ts`

- [ ] **Step 1: Add a failing end-to-end helper test with stubs**

Stub:
- cursor position
- captured image size
- image resize behavior
- crosshair drawing sink
- PNG buffer generation
- PNG compression

Expect:
- returned content has exact two-item contract
- reported dimensions match final image size
- cursor overlay helper was invoked

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL because final screenshot orchestration is not complete yet

- [ ] **Step 3: Implement the remaining orchestration**

Finish `getScreenshot()` so it:
- computes API scaling
- maps cursor position into returned image space
- draws red crosshair pixels
- exports PNG
- compresses with `sharp`
- base64-encodes the final PNG
- returns the exact requested MCP payload

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS for all screenshot tests and the existing mouse-position tests

### Task 8: Register the MCP tool

**Files:**
- Modify: `src/index.ts`

- [ ] **Step 1: Write the integration expectation**

`src/index.ts` should:
- keep existing `echo`
- keep existing `get_mouse_position`
- add `get_screenshot`
- return helper success directly
- return `isError: true` with a clear message on failure

- [ ] **Step 2: Implement MCP registration**

Update `src/index.ts` to:
- import `getScreenshot` from `./screenshot.js`
- register `get_screenshot`
- delegate to the helper

- [ ] **Step 3: Verify build and tests**

Run: `npm test`
Expected: PASS

Run: `npm run build`
Expected: PASS

## Chunk 4: Manual Runtime Verification

### Task 9: Verify the screenshot helper directly

**Files:**
- Modify: none

- [ ] **Step 1: Run a direct helper check**

Run:

```bash
node -e "import('./build/screenshot.js').then(async (m) => console.log(JSON.stringify(await m.getScreenshot())))"
```

Expected:
- JSON output with exactly two `content` items
- first item contains `image_width` and `image_height`
- second item is an `image/png` payload

If sandboxing blocks macOS capture internals, rerun with escalated permissions to distinguish sandbox issues from real runtime issues.

### Task 10: Verify the server and Codex registration

**Files:**
- Modify: none

- [ ] **Step 1: Start the compiled server**

Run: `node build/index.js`
Expected: starts cleanly and waits for stdio input

- [ ] **Step 2: Ensure Codex MCP registration points to the built server**

Run:

```bash
codex mcp add keo-local-mouse -- node /Users/macbook/Personal/mcp/build/index.js
```

Expected: server entry added or updated

- [ ] **Step 3: Confirm Codex can see the server**

Run: `codex mcp list`
Expected: output includes `keo-local-mouse`

- [ ] **Step 4: Exercise the tool from Codex**

In Codex, run `/mcp`, then ask:

```text
Use keo-local-mouse to call get_screenshot
```

Expected:
- one JSON text item with `image_width` and `image_height`
- one PNG image item
- visible red crosshair in the returned image

## Self-Review Checklist

- [ ] The tool is macOS-only and fails clearly elsewhere
- [ ] The result shape exactly matches the approved two-item contract
- [ ] The image always contains a red cursor crosshair
- [ ] Primary capture uses `nut-js`
- [ ] Fallback capture uses `screencapture`
- [ ] The final PNG is compressed with `sharp`
- [ ] Tests remain deterministic and avoid real screen capture where possible
