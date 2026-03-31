# codex-use-computer-mcp

`codex-use-computer-mcp` is a local MCP server for macOS desktop automation. It exposes tools for echoing text, reading the mouse position, capturing a screenshot with a cursor marker, and sending basic keyboard or mouse actions through Codex.

## Requirements

- macOS
- Node.js with `npm`
- System permissions for the host process:
  - Accessibility, for keyboard and mouse control
  - Screen Recording, for screenshots

All automation tools in this server reject non-macOS platforms.

## Install

```bash
npm install
```

## Build

```bash
npm run build
```

Compiled output is written to `build/`.

## Test

```bash
npm test
```

## Run Directly

```bash
node build/index.js
```

The server uses stdio transport, so it is intended to be launched by an MCP client.

## Register With Codex

```bash
codex mcp add my-local-mcp -- node /Users/macbook/Personal/mcp/build/index.js
```

Then confirm the registration:

```bash
codex mcp list
```

## Tools

### `echo`

Echoes a string back to the client.

Input:

```json
{ "text": "hello" }
```

### `get_mouse_position`

Returns the current mouse coordinates and primary screen size as JSON text.

Example result shape:

```json
{
  "x": 742,
  "y": 418,
  "screenWidth": 1728,
  "screenHeight": 1117
}
```

### `get_screenshot`

Captures the primary display on macOS, draws a red crosshair over the current cursor position, and returns:

- a text payload containing `image_width` and `image_height`
- a PNG image payload encoded for MCP transport

Notes:

- The tool waits about 1 second before capture.
- Large screenshots are resized down to fit within `2048x2048`.

### `computer`

Runs one of these desktop control actions:

- `key`
- `type`
- `mouse_move`
- `scroll`

Input shape:

```json
{
  "action": "mouse_move",
  "coordinate": [640, 360],
  "text": "optional"
}
```

Behavior:

- `mouse_move` requires `coordinate`
- `key` requires `text`, using `+`-separated key names such as `cmd+c`
- `type` requires `text`
- `scroll` requires `text` in the form `direction[:amount]`, for example `down:300`

For `mouse_move` and optional `scroll` coordinates, the server expects screenshot/API coordinates and scales them back to the logical macOS display size.

## Troubleshooting

- If screenshots fail, verify Screen Recording permission for the terminal or app hosting Codex.
- If keyboard or mouse actions fail, verify Accessibility permission.
- If `codex mcp add` succeeds but the tools do not appear, rebuild first with `npm run build` and confirm the path points to `build/index.js`.
