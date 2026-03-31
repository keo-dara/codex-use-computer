# Mouse Position MCP Tool Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a macOS-only `get_mouse_position` MCP tool that returns the current cursor coordinates and primary screen size from the local Codex MCP server.

**Architecture:** Keep MCP wiring in `src/index.ts` and move all platform-specific logic into a focused helper module. Use built-in macOS command execution plus a strict parser so the tool is testable without moving the real mouse during automated tests.

**Tech Stack:** TypeScript, `@modelcontextprotocol/sdk`, Node.js built-in test runner, built-in macOS command execution via `node:child_process`

---

**Implementation note:** `/Users/macbook/Personal/mcp` is not a git repository. Do not include commit steps while executing this plan unless the project is moved into a git repo first.

## File Structure

- Modify: `package.json`
  Add explicit build and test scripts needed for repeatable local verification.

- Modify: `src/index.ts`
  Remove the incomplete placeholder mouse tool and register the final `get_mouse_position` tool using the helper module.

- Create: `src/mouse-position.ts`
  Implement the macOS command runner, parser, validation, and tool-facing result helper.

- Create: `src/mouse-position.test.ts`
  Add test-first coverage for parsing, validation, and non-macOS behavior.

## Chunk 1: Test Harness And Helper Contract

### Task 1: Add repeatable build and test scripts

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Write the failing expectation into the plan**

The project should expose:

```json
{
  "scripts": {
    "build": "tsc",
    "test": "npm run build && node --test build/mouse-position.test.js"
  }
}
```

- [ ] **Step 2: Add the scripts**

Update `package.json` so the project can be built and the single compiled test file can be executed deterministically.

- [ ] **Step 3: Verify the scripts are visible**

Run: `npm run`
Expected: output includes `build` and `test`

### Task 2: Write the first failing parser tests

**Files:**
- Create: `src/mouse-position.test.ts`
- Create: `src/mouse-position.ts`

- [ ] **Step 1: Write a failing test for valid parsing**

Add a test that expects a helper such as `parseMousePositionOutput()` to accept a stable raw string and return:

```ts
{
  x: 120,
  y: 340,
  screenWidth: 1440,
  screenHeight: 900,
}
```

Suggested raw fixture:

```ts
const raw = "x=120 y=340 screenWidth=1440 screenHeight=900";
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm test`
Expected: FAIL because `src/mouse-position.ts` and/or the exported parser function do not exist yet

- [ ] **Step 3: Write the minimal parser implementation**

Create `src/mouse-position.ts` with:
- a `MousePosition` type
- a `parseMousePositionOutput(raw: string): MousePosition` function

Implementation requirements:
- parse exactly four keys: `x`, `y`, `screenWidth`, `screenHeight`
- coerce them to integers
- throw on missing or invalid values

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm test`
Expected: PASS for the valid parsing test

### Task 3: Add failing validation tests

**Files:**
- Modify: `src/mouse-position.test.ts`
- Modify: `src/mouse-position.ts`

- [ ] **Step 1: Add failing tests for malformed output**

Add separate tests for:
- missing `screenHeight`
- non-numeric `x`
- zero or negative `screenWidth`

Example expectations:

```ts
assert.throws(() => parseMousePositionOutput("x=1 y=2 screenWidth=0 screenHeight=900"));
assert.throws(() => parseMousePositionOutput("x=nope y=2 screenWidth=1440 screenHeight=900"));
assert.throws(() => parseMousePositionOutput("x=1 y=2 screenWidth=1440"));
```

- [ ] **Step 2: Run the tests to verify they fail for the right reason**

Run: `npm test`
Expected: FAIL because the parser is still too permissive or does not validate all constraints

- [ ] **Step 3: Tighten validation**

Update `parseMousePositionOutput()` so it:
- rejects missing fields
- rejects non-finite or non-integer values
- requires positive `screenWidth` and `screenHeight`

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS for all parser tests

## Chunk 2: macOS Command Runner And MCP Integration

### Task 4: Add failing platform and command-runner tests

**Files:**
- Modify: `src/mouse-position.test.ts`
- Modify: `src/mouse-position.ts`

- [ ] **Step 1: Add a failing non-macOS behavior test**

Design the helper so platform checks are testable, for example:

```ts
await getMousePosition({ platform: "linux", runCommand: async () => "" })
```

Expected result:
- returned object contains an error state, or
- thrown error mentions macOS explicitly

Choose one pattern and use it consistently with the MCP integration plan below. The recommended pattern is to throw in the helper and convert to `isError: true` in `src/index.ts`.

- [ ] **Step 2: Add a failing command-output integration test**

Stub the command runner to return:

```ts
"x=400 y=500 screenWidth=1728 screenHeight=1117"
```

Expect `getMousePosition()` to return the parsed object.

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL because `getMousePosition()` is not implemented yet

- [ ] **Step 4: Implement the helper boundary**

In `src/mouse-position.ts`, add:
- `async function getMousePosition(...)`
- dependency injection for `platform` and command execution to keep tests deterministic
- a default command runner using `execFile` or `exec` from `node:child_process`

The default implementation must:
- reject non-macOS platforms before executing any command
- execute one built-in macOS command path
- parse stdout with `parseMousePositionOutput()`

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS for parser and helper tests

### Task 5: Implement the macOS command

**Files:**
- Modify: `src/mouse-position.ts`

- [ ] **Step 1: Write down the required command output contract**

The command must emit exactly one line in this form:

```text
x=<int> y=<int> screenWidth=<int> screenHeight=<int>
```

- [ ] **Step 2: Implement the built-in macOS command execution**

Use a built-in macOS command chain, such as `osascript`, and format stdout into the contract above.

Implementation requirements:
- no `@nut-tree-fork/nut-js`
- no `sharp`
- no extra stdout text
- stderr and exit-code failures become thrown errors with context

- [ ] **Step 3: Verify the helper manually**

Run: `npm run build`
Expected: TypeScript build succeeds

Run: `node -e "import('./build/mouse-position.js').then(async (m) => console.log(await m.getMousePosition()))"`
Expected on macOS: logged object with `x`, `y`, `screenWidth`, `screenHeight`

If macOS permissions block the call:
- expected failure mentions permission, automation, or accessibility rather than a generic parse error

### Task 6: Wire the MCP tool into the server

**Files:**
- Modify: `src/index.ts`

- [ ] **Step 1: Write the failing integration expectation**

`src/index.ts` should:
- keep the existing `echo` tool unless intentionally removed
- replace the incomplete `mouse` placeholder tool
- register `get_mouse_position`
- return a single text content item containing serialized JSON
- set `isError: true` on helper failure

- [ ] **Step 2: Implement the MCP tool wiring**

Update `src/index.ts` to:
- import `getMousePosition` from `./mouse-position.js`
- register `get_mouse_position`
- on success, return:

```ts
{
  content: [{ type: "text", text: JSON.stringify(result) }]
}
```

- [ ] **Step 3: Implement explicit error mapping**

On helper failure, return:

```ts
{
  content: [{ type: "text", text: "<clear message>" }],
  isError: true
}
```

- [ ] **Step 4: Verify the build and tests**

Run: `npm test`
Expected: PASS

Run: `npm run build`
Expected: PASS with no TypeScript errors

## Chunk 3: Local MCP Verification

### Task 7: Verify the built server process

**Files:**
- Modify: none

- [ ] **Step 1: Start the compiled server directly**

Run: `node build/index.js`
Expected: process starts and waits for stdio input without printing protocol-breaking stdout output

- [ ] **Step 2: Stop the process after smoke verification**

Expected: clean termination with no uncaught exception

### Task 8: Verify through Codex MCP registration

**Files:**
- Modify: none

- [ ] **Step 1: Register the local compiled server with Codex**

Run:

```bash
codex mcp add keo-local-mouse -- node /Users/macbook/Personal/mcp/build/index.js
```

Expected: Codex reports the server was added or updated

- [ ] **Step 2: Confirm Codex can see the server**

Run: `codex mcp list`
Expected: output includes `keo-local-mouse`

- [ ] **Step 3: Exercise the tool from Codex**

In Codex, run `/mcp`, then ask:

```text
Use keo-local-mouse to call get_mouse_position
```

Expected: Codex returns JSON text with `x`, `y`, `screenWidth`, and `screenHeight`, or a clear permission-related error if macOS blocks access

## Self-Review Checklist

- [ ] The plan keeps the approved macOS-only scope
- [ ] The implementation does not depend on `@nut-tree-fork/nut-js` or `sharp`
- [ ] Tests are written before each production behavior
- [ ] All commands are concrete and executable from `/Users/macbook/Personal/mcp`
- [ ] Error handling is explicit for non-macOS, command failure, and parse failure
