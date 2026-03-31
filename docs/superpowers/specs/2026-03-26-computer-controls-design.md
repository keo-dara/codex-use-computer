# Computer Controls MCP Tool Design

**Date:** 2026-03-26

**Goal**

Add one combined MCP tool named `computer` that supports a narrow set of desktop-control actions:

- `mouse_move`
- `scroll`
- keyboard actions

The tool should follow the action-pattern style of [computer.ts](/Users/macbook/Personal/mcp/computer.ts), but it should not absorb screenshot or cursor-position behavior because those already exist as standalone tools in the current MCP.

## Scope

This design adds one combined action tool to the existing local `stdio` MCP server.

Included:
- register a `computer` tool
- support `mouse_move` using screenshot/API image coordinates
- support `scroll`
- support keyboard actions
- scale API image coordinates back into logical screen coordinates for mouse-related actions
- validate coordinates against current display bounds
- return simple JSON success payloads
- return explicit MCP errors for invalid inputs and runtime failures
- add automated tests for action routing, scaling, and validation

Excluded:
- screenshot capture
- cursor-position reporting
- click and drag actions
- replacing existing `get_screenshot` or `get_mouse_position`
- full parity with the reference `computer.ts`

## Existing Context

The current project already has:

- `get_mouse_position`
- `get_screenshot`
- screenshot scaling logic in `src/screenshot.ts`
- `nut-js` available in `package.json`

The reference implementation in [computer.ts](/Users/macbook/Personal/mcp/computer.ts) uses an action enum and scales coordinates from screenshot/API space back into logical screen coordinates. This new tool should reuse that pattern where relevant, but keep the action set intentionally smaller.

## Recommended Approach

Implement one `computer` tool with an `action` field plus action-specific optional inputs.

Recommended supported actions:

- `mouse_move`
  Requires `coordinate: [x, y]` in screenshot/API image space

- `scroll`
  Requires `text` for direction and amount, matching the reference style such as:
  - `"up"`
  - `"down"`
  - `"left"`
  - `"right"`
  - `"down:500"`

- keyboard actions
  Support two explicit action values:
  - `key` for key or key-combination presses
  - `type` for typing text

This keeps the input contract explicit and close to the proven reference pattern.

## Tool Contract

### Tool name

`computer`

### Input

One object with this shape:

```ts
{
  action: "key" | "type" | "mouse_move" | "scroll";
  coordinate?: [x, y];
  text?: string;
}
```

Action-specific rules:

- `mouse_move`
  - requires `coordinate`
  - coordinate values are in screenshot/API image space

- `scroll`
  - requires `text`
  - `text` must contain a direction, optionally with pixel amount
  - `coordinate` is optional; if provided, move there before scrolling

- `key`
  - requires `text`
  - `text` encodes a key or key combination

- `type`
  - requires `text`
  - `text` is the literal string to type

### Success result

Return one text content item containing:

```json
{ "ok": true }
```

### Error result

Return:
- `isError: true`
- one text content item with a human-readable message

Error cases:
- missing required `coordinate` or `text` for the selected action
- malformed action input
- non-macOS runtime when platform-specific operations are attempted
- scaled coordinate outside current display bounds
- keyboard, mouse, or scroll execution failure

## Architecture

Split responsibilities into focused files:

1. `src/index.ts`
   Register the `computer` tool and convert helper errors into MCP error results.

2. `src/computer-controls.ts`
   Implement action routing, coordinate scaling, bounds validation, and `nut-js` interaction.

3. `src/computer-controls.test.ts`
   Cover deterministic scale logic, action validation, and orchestration with injected dependencies.

## Data Flow

1. Codex calls `computer`
2. MCP handler delegates to `runComputerAction()`
3. Helper validates the selected action and required fields
4. For mouse-related actions, helper calculates API-to-logical coordinate scale using screenshot sizing rules
5. Helper validates the logical target against display bounds
6. Helper dispatches to the correct keyboard/mouse/scroll implementation
7. Handler returns `{ "ok": true }`

## Coordinate Rules

`mouse_move` and optional scroll coordinates must stay consistent with screenshot output. That means:

- treat incoming coordinates as screenshot/API image coordinates
- use the same screenshot sizing rules already used by `get_screenshot`
- map back into logical display pixels before calling `nut-js`

This ensures that coordinates inferred from the returned screenshot image are usable directly by the `computer` tool.

## Scroll Rules

The `scroll` action should accept a compact string format via `text`:

- direction only:
  - `up`
  - `down`
  - `left`
  - `right`

- direction plus amount:
  - `up:300`
  - `down:500`

If no amount is provided, use a reasonable default. The parser should reject malformed values with a descriptive error.

## Keyboard Rules

Support:

- `key`
  - press and release a key or key combination

- `type`
  - type literal text

Implementation should stay minimal and consistent with the existing local environment. If platform-specific typing quirks are encountered later, they can be handled as follow-up work rather than expanding this first version prematurely.

## Validation Rules

The helper must validate:

- `action` is one of the allowed values
- required fields exist for the chosen action
- coordinate arrays contain exactly two finite numbers
- scaled logical coordinates fall within current display bounds
- scroll direction strings are valid
- scroll amounts, when provided, are positive integers

If validation fails, return a descriptive error and do not perform the action.

## Testing Strategy

Follow TDD for implementation.

Automated tests should cover:

- action validation
- API-to-logical coordinate scaling
- out-of-bounds rejection
- scroll-string parsing
- non-macOS rejection where applicable
- success-path orchestration for `mouse_move`, `scroll`, `key`, and `type` using injected dependencies

Tests do not need to move the real cursor or type real keys.

## Operational Notes

- keep startup logs on `stderr`
- keep MCP outputs protocol-safe
- use dependency injection where useful so orchestration can be tested without real desktop interaction
- do not change the contracts of existing standalone screenshot tools

## Risks

1. If screenshot scaling and movement scaling diverge, mouse actions will target the wrong position
   Mitigation: centralize or reuse the screenshot scaling logic.

2. macOS accessibility permissions may block keyboard or mouse control
   Mitigation: return explicit runtime failure messages.

3. A combined tool can become bloated if too many actions are added casually
   Mitigation: keep this action set intentionally narrow.

## Success Criteria

The design is successful when:

- Codex can discover `computer`
- `computer` supports `key`, `type`, `mouse_move`, and `scroll`
- `mouse_move` accepts screenshot/API image coordinates and maps them correctly
- invalid actions or malformed inputs fail safely
- valid actions return `{ "ok": true }`
- existing `get_screenshot` and `get_mouse_position` tools remain intact
