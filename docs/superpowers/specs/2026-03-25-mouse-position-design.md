# Mouse Position MCP Tool Design

**Date:** 2026-03-25

**Goal**

Add a macOS-only MCP tool named `get_mouse_position` to the local Codex MCP server so Codex can retrieve the current mouse coordinates and the current primary screen size in a single call.

## Scope

This design covers one new MCP tool in the existing local `stdio` server.

Included:
- Register a `get_mouse_position` MCP tool
- Collect the current mouse `x` and `y` position on macOS
- Collect the primary screen `screenWidth` and `screenHeight` on macOS
- Return the data in a Codex-friendly text payload
- Surface explicit errors for unsupported platforms, permission failures, and malformed command output
- Add automated tests for parsing and tool-facing result formatting

Excluded:
- Cross-platform support
- Continuous cursor tracking
- Event streaming
- Multiple monitor metadata beyond the primary screen size
- Additional MCP tools

## Existing Context

The current project is a minimal TypeScript MCP server:

- `src/index.ts` creates a local `stdio` MCP server
- `package.json` depends on `@modelcontextprotocol/sdk`
- There is no test runner or test directory yet
- This directory is not a git repository, so the design and any follow-up work can be saved locally but not committed here

## Recommended Approach

Implement one tool in the existing server and use a macOS shell command under the hood. Keep the server local and dependency-light. Use a small parser/helper in TypeScript so the command output can be unit-tested without depending on live cursor motion during test execution.

This is the smallest design that matches the requested behavior and fits the current codebase.

## Tool Contract

### Tool name

`get_mouse_position`

### Input

No required arguments.

### Success result

Return a single text content item that contains a JSON string with this shape:

```json
{
  "x": 123,
  "y": 456,
  "screenWidth": 1440,
  "screenHeight": 900
}
```

Notes:
- Values are integers
- `x` and `y` represent the current cursor position at the time of the tool call
- `screenWidth` and `screenHeight` represent the primary screen size

### Error result

Return:
- `isError: true`
- one text content item with a human-readable message

Error cases:
- server is run on a non-macOS platform
- macOS automation or accessibility access is unavailable
- the shell command fails
- the shell command returns output that cannot be parsed into the required numeric fields

## Architecture

Keep the implementation small and explicit:

1. `src/index.ts`
   Register the tool and connect the MCP server over `stdio`.

2. `src/mouse-position.ts`
   Hold the macOS-specific command execution and parsing logic.

3. `src/mouse-position.test.ts`
   Test parsing and error behavior.

This split keeps MCP wiring separate from platform-specific logic.

## Data Flow

1. Codex calls `get_mouse_position`
2. The MCP handler delegates to a local helper
3. The helper checks `process.platform`
4. On macOS, the helper executes the command that fetches cursor coordinates and primary screen size
5. The helper parses and validates the output
6. The handler returns either:
   - success text content with serialized JSON
   - or an MCP error result with `isError: true`

## macOS Command Strategy

The implementation may use AppleScript and/or other built-in macOS utilities, but it must satisfy these constraints:

- use only built-in macOS tools
- produce both cursor position and primary screen size in one tool call
- fail clearly when permissions are missing
- keep stdout stable enough to parse deterministically

The parser must not assume extra text, localization noise, or partial output is valid.

## Validation Rules

The helper must validate that:

- all four fields are present
- all four fields parse as finite integers
- screen width and height are positive
- cursor coordinates are numeric

If validation fails, return a descriptive error rather than partial data.

## Testing Strategy

Follow TDD for the implementation work.

Test the smallest stable unit first: the parser and the result formatting helper.

Required tests:
- parses valid command output into `{ x, y, screenWidth, screenHeight }`
- rejects malformed output
- rejects missing fields
- rejects non-numeric values
- returns a platform error on non-macOS systems

If the command runner is isolated behind a small function boundary, tests may stub the command result rather than moving the real cursor.

## Operational Notes

- Log operational startup messages to `stderr`, not `stdout`
- Do not print anything extra to `stdout` outside the MCP protocol
- Keep the tool synchronous from the caller’s point of view, even though the implementation will use async process execution

## Risks

1. macOS permissions may block cursor access
   Mitigation: return a clear error message that points to permissions as the likely cause.

2. Command output may differ from expectations
   Mitigation: centralize parsing and validate strictly.

3. No existing test harness is present
   Mitigation: add a minimal test setup as part of implementation planning.

## Success Criteria

The design is successful when:

- Codex can discover the `get_mouse_position` tool from this server
- invoking the tool returns current cursor position plus screen size on macOS
- failures are explicit and machine-readable through MCP error semantics
- parsing behavior is covered by automated tests
