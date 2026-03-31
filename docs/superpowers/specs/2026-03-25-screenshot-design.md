# Screenshot MCP Tool Design

**Date:** 2026-03-25

**Goal**

Add a macOS-only MCP tool named `get_screenshot` that captures the current screen, draws a red crosshair at the current cursor position, optionally scales the image down to fit API limits, and returns exactly two MCP content items:

1. one text item containing JSON with `image_width` and `image_height`
2. one PNG image item with base64-encoded image data

## Scope

This design adds one screenshot tool to the existing local `stdio` MCP server.

Included:
- register a `get_screenshot` tool
- capture the full current screen on macOS
- get the current cursor position
- draw a red cursor crosshair onto the returned image
- resize the image if needed for API-friendly dimensions
- return exactly the requested MCP content shape
- use `@nut-tree-fork/nut-js` first and fall back to `screencapture` on macOS when needed
- compress and encode the final PNG for MCP transport
- add automated tests for output formatting and logic that can be tested without real screen capture

Excluded:
- non-macOS support
- screenshot region selection
- optional plain screenshot mode
- multiple image outputs
- multiple cursor markers
- changing the JSON payload shape beyond `image_width` and `image_height`

## Existing Context

The current project already has:

- a local `stdio` MCP server in `src/index.ts`
- a working `get_mouse_position` tool
- `@nut-tree-fork/nut-js` in `package.json`
- `sharp` in `package.json`

The repo does not yet contain:

- screenshot helper code
- image annotation code
- tests for screenshot behavior

## Recommended Approach

Implement a dedicated screenshot helper module that:

1. reads cursor position with `nut-js`
2. attempts a screen grab with `nut-js`
3. falls back to the macOS `screencapture` CLI when the `nut-js` grab path fails
4. scales the image down if needed
5. converts cursor coordinates into image coordinates
6. draws a red crosshair directly into the image
7. converts the image to PNG
8. compresses the PNG with `sharp`
9. returns a tool-ready result with the exact two content items requested

This keeps MCP wiring thin and isolates image processing from tool registration.

## Tool Contract

### Tool name

`get_screenshot`

### Input

No required arguments.

### Success result

Return exactly:

```ts
return {
  content: [
    {
      type: "text",
      text: JSON.stringify({
        image_width: imageWidth,
        image_height: imageHeight,
      }),
    },
    {
      type: "image",
      data: base64Data,
      mimeType: "image/png",
    },
  ],
};
```

Constraints:
- `image_width` and `image_height` must reflect the returned image dimensions after any resizing
- the image must include a red crosshair at the cursor position
- the image format must be PNG

### Error result

Return:
- `isError: true`
- one text content item with a human-readable message

Error cases:
- non-macOS platform
- cursor position cannot be read
- screen capture fails through both `nut-js` and `screencapture`
- image processing fails
- PNG encoding or compression fails

## Architecture

Split responsibilities into focused files:

1. `src/index.ts`
   Register `get_screenshot` and convert helper success/failure into MCP result format.

2. `src/screenshot.ts`
   Hold macOS validation, capture orchestration, scaling, cursor-to-image coordinate mapping, crosshair drawing, PNG encoding, and the final tool payload builder.

3. `src/screenshot.test.ts`
   Cover pure logic and tool-facing result formatting.

## Data Flow

1. Codex calls `get_screenshot`
2. MCP tool handler delegates to `getScreenshot()`
3. Helper checks platform
4. Helper waits briefly to allow the UI to settle
5. Helper gets logical cursor coordinates
6. Helper captures the screen image
7. Helper calculates whether image resizing is needed
8. Helper maps cursor coordinates into returned image coordinates
9. Helper draws the red crosshair
10. Helper encodes the image as PNG
11. Helper compresses the PNG with `sharp`
12. Helper base64-encodes the result and returns the exact two content items

## Capture Strategy

Primary path:
- use `screen.grab()` from `@nut-tree-fork/nut-js`
- convert the capture into a mutable image object

Fallback path:
- use the built-in macOS `screencapture -x <tmpfile>`
- read the PNG from disk
- load it into the same mutable image workflow
- always attempt temp-file cleanup

The fallback must be used only when the primary capture path throws.

## Image Processing Strategy

The helper must support these operations:

- read image width and height
- resize the image if it exceeds target API dimensions
- set pixel colors for crosshair drawing
- export the image as PNG

The implementation may use the image object returned by `imageToJimp`, or another compatible mutable image representation, as long as the output contract remains the same.

## Cursor Overlay Rules

The returned screenshot must always include a red crosshair at the cursor location.

Crosshair requirements:
- centered on the mapped cursor position
- horizontal and vertical lines
- visible red color with full opacity
- slightly thickened so it remains visible after image scaling
- clipped safely to image bounds

The helper must handle the case where resizing changes the relation between logical cursor coordinates and final image coordinates.

## Scaling Rules

If the captured image is too large for intended API use, resize it proportionally before returning it.

Rules:
- preserve aspect ratio
- apply the same coordinate transform to the cursor position
- report the resized dimensions in `image_width` and `image_height`

The scaling heuristic should be centralized in a helper so it is testable independently.

## Testing Strategy

Follow TDD for implementation.

Automated tests should focus on deterministic units:

- scaling-factor logic
- cursor coordinate mapping logic
- crosshair bounds logic
- final tool payload formatting
- error handling for non-macOS platforms
- fallback selection behavior using stubbed capture dependencies

Tests do not need to perform a real screen capture. Real capture verification can remain manual.

## Operational Notes

- log server startup messages to `stderr`, not `stdout`
- avoid emitting any protocol-breaking `stdout`
- keep temporary-file cleanup best-effort in fallback capture
- treat image-processing failures as tool errors, not process crashes

## Risks

1. `nut-js` screen capture may fail in some environments
   Mitigation: use `screencapture` fallback.

2. macOS permissions may block cursor or screen access
   Mitigation: return explicit permission-oriented error messages.

3. Retina scaling may cause cursor/image coordinate mismatch
   Mitigation: centralize scale computation and test the mapping logic.

4. Image size may exceed useful transport limits
   Mitigation: resize before encoding and report final dimensions.

## Success Criteria

The design is successful when:

- Codex can discover `get_screenshot`
- the tool returns exactly one JSON text block and one PNG image block
- the returned image includes a red cursor crosshair
- the JSON block reports the dimensions of the returned image
- the tool falls back to `screencapture` when the primary capture path fails
- deterministic logic is covered by automated tests
