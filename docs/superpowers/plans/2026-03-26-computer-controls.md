# Computer Controls MCP Tool Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a combined `computer` MCP tool that supports `key`, `type`, `mouse_move`, and `scroll` while preserving the existing standalone screenshot tools.

**Architecture:** Keep MCP registration in `src/index.ts`, move action routing and desktop-control behavior into `src/computer-controls.ts`, and reuse the screenshot sizing model so API image coordinates map back into logical screen coordinates consistently. Use dependency injection for testable orchestration and `nut-js` for runtime interaction.

**Tech Stack:** TypeScript, `@modelcontextprotocol/sdk`, `@nut-tree-fork/nut-js`, Node.js built-in test runner, existing screenshot scale rules from `src/screenshot.ts`

---

**Implementation note:** `/Users/macbook/Personal/mcp` is not a git repository. Do not include commit steps while executing this plan unless the project is moved into a git repo first.

## File Structure

- Modify: `package.json`
  Extend the test command so the new computer-controls test file runs with the existing suites.

- Modify: `src/index.ts`
  Register the `computer` tool and map helper failures to MCP errors.

- Create: `src/computer-controls.ts`
  Implement action validation, scroll parsing, coordinate scaling, bounds checks, and runtime action execution.

- Create: `src/computer-controls.test.ts`
  Add deterministic tests for parsing, scaling, validation, and action routing.

## Chunk 1: Test Harness And Pure Action Logic

### Task 1: Extend the test command

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Define the intended test command**

The `test` script should run all compiled test files:

```json
{
  "scripts": {
    "test": "npm run build && node --test build/mouse-position.test.js build/screenshot.test.js build/computer-controls.test.js"
  }
}
```

- [ ] **Step 2: Update the script**

Modify `package.json` so the new computer-controls tests are part of the standard suite.

- [ ] **Step 3: Verify the script**

Run: `npm run`
Expected: `test` includes `build/computer-controls.test.js`

### Task 2: Write the first failing action-validation tests

**Files:**
- Create: `src/computer-controls.test.ts`
- Create: `src/computer-controls.ts`

- [ ] **Step 1: Write failing tests for required field validation**

Add tests covering:
- `mouse_move` without `coordinate` throws
- `key` without `text` throws
- `type` without `text` throws
- `scroll` without `text` throws

Use a helper such as `validateComputerAction()` or test `runComputerAction()` with injected stubs, but keep the first red tests focused on input validation only.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL because `src/computer-controls.ts` and its exports do not exist yet

- [ ] **Step 3: Implement the minimal validation layer**

Create `src/computer-controls.ts` with:
- the allowed action union
- input validation for required fields

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS for the validation tests

### Task 3: Add failing scroll parser tests

**Files:**
- Modify: `src/computer-controls.test.ts`
- Modify: `src/computer-controls.ts`

- [ ] **Step 1: Add failing tests for `scroll` parsing**

Test a helper such as `parseScrollInstruction(text)`:

Examples:
- `"down"` -> `{ direction: "down", amount: DEFAULT_SCROLL_AMOUNT }`
- `"up:500"` -> `{ direction: "up", amount: 500 }`
- `"bad"` throws
- `"left:abc"` throws
- `"right:0"` throws

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL because the parser is not implemented yet

- [ ] **Step 3: Implement the scroll parser**

Requirements:
- support `up`, `down`, `left`, `right`
- allow optional positive integer amount
- provide a stable default amount

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS for parser and validation tests

### Task 4: Add failing coordinate-scaling tests

**Files:**
- Modify: `src/computer-controls.test.ts`
- Modify: `src/computer-controls.ts`

- [ ] **Step 1: Add failing tests for API-to-logical scaling**

Use known screen-size fixtures and the screenshot sizing model to assert:
- an API-space coordinate maps back to the expected logical coordinate
- out-of-bounds logical coordinates are rejected

Suggested helper shape:

```ts
scaleCoordinateFromApiToLogical({
  coordinate: [100, 50],
  logicalWidth: 2500,
  logicalHeight: 1500,
})
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL because scaling helper does not exist yet

- [ ] **Step 3: Implement scaling and bounds helpers**

Requirements:
- use the same sizing model as `src/screenshot.ts`
- round final logical coordinates
- reject coordinates outside display bounds

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS for validation, parser, and coordinate tests

## Chunk 2: Action Orchestration

### Task 5: Add failing orchestration tests for each action

**Files:**
- Modify: `src/computer-controls.test.ts`
- Modify: `src/computer-controls.ts`

- [ ] **Step 1: Add failing `mouse_move` orchestration test**

Inject stubs for:
- screen size
- mouse movement sink

Expect:
- the helper scales the coordinate correctly
- the mouse sink is called with logical coordinates
- the result is `{ ok: true }`

- [ ] **Step 2: Add failing `scroll` orchestration test**

Inject stubs for:
- optional mouse movement sink when coordinate is provided
- scroll sink

Expect:
- scroll instruction is parsed
- coordinate is scaled if present
- scroll sink is called with parsed direction/amount

- [ ] **Step 3: Add failing `key` and `type` orchestration tests**

Inject keyboard stubs and expect:
- `key` calls a press/release style path
- `type` calls a typing path

- [ ] **Step 4: Run the tests to verify they fail**

Run: `npm test`
Expected: FAIL because orchestration is not implemented yet

- [ ] **Step 5: Implement `runComputerAction()`**

Use dependency injection for:
- platform
- screen size reader
- mouse mover
- scroll executor
- key executor
- type executor

Return:

```ts
{ ok: true }
```

for successful actions.

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS for all deterministic computer-controls tests

### Task 6: Implement runtime `nut-js` bindings

**Files:**
- Modify: `src/computer-controls.ts`

- [ ] **Step 1: Implement real mouse movement**

Use `mouse.setPosition(...)` with logical screen coordinates.

- [ ] **Step 2: Implement real keyboard actions**

For `type`, use `keyboard.type(...)`.

For `key`, use a simple key parsing approach that is consistent with the current environment. If you already have a local key-mapping helper worth reusing, use it; otherwise keep the first version intentionally narrow and explicit.

- [ ] **Step 3: Implement real scroll behavior**

Use `nut-js` mouse wheel behavior in a way that supports the parsed direction and amount.

- [ ] **Step 4: Implement non-macOS rejection where appropriate**

If the runtime platform should be constrained for safety or consistency, reject early with a clear message.

- [ ] **Step 5: Verify the module builds**

Run: `npm run build`
Expected: PASS

## Chunk 3: MCP Wiring And Verification

### Task 7: Register the MCP tool

**Files:**
- Modify: `src/index.ts`

- [ ] **Step 1: Define the integration expectation**

`src/index.ts` should:
- keep `echo`
- keep `get_mouse_position`
- keep `get_screenshot`
- add `computer`
- return `{ "ok": true }` as a text payload on success
- return `isError: true` with a clear message on failure

- [ ] **Step 2: Implement tool registration**

Register `computer` with input shape:

```ts
{
  action: "key" | "type" | "mouse_move" | "scroll";
  coordinate?: [number, number];
  text?: string;
}
```

Delegate to `runComputerAction()`.

- [ ] **Step 3: Run the automated verification**

Run: `npm test`
Expected: PASS

Run: `npm run build`
Expected: PASS

### Task 8: Perform direct runtime checks

**Files:**
- Modify: none

- [ ] **Step 1: Verify a non-destructive action directly**

Run a safe direct check such as:

```bash
node -e "import('./build/computer-controls.js').then(async (m) => console.log(await m.runComputerAction({ action: 'scroll', text: 'down:1' })))"
```

If that is too invasive for the current desktop state, prefer a keyboard `type` check only if safe, or a `mouse_move` check with a small known coordinate. Choose the least disruptive runtime check.

Expected: `{ ok: true }` or a clear macOS permission-related error

- [ ] **Step 2: Refresh the Codex MCP registration**

Run:

```bash
codex mcp add keo-local-mouse -- node /Users/macbook/Personal/mcp/build/index.js
```

Expected: entry added or updated

- [ ] **Step 3: Confirm Codex sees the server**

Run: `codex mcp list`
Expected: output includes `keo-local-mouse`

- [ ] **Step 4: Exercise the tool from Codex**

In Codex, run `/mcp`, then ask for a safe action such as:

```text
Use keo-local-mouse to call computer with action "mouse_move" and a small coordinate
```

Expected: the tool is discoverable and returns a success or clear runtime error

## Self-Review Checklist

- [ ] The combined tool only supports the approved actions
- [ ] Screenshot and cursor-position actions remain standalone
- [ ] `mouse_move` uses screenshot/API image coordinates
- [ ] Scroll parsing rejects malformed inputs
- [ ] Existing screenshot scaling rules are reused or matched exactly
- [ ] Tests stay deterministic and do not require real desktop control
