// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { executeHooks } from "./executeHooks.ts";
import { writeJsonOutputScript, createHooks, createSettings } from "./collectHookOutputTestHelpers.ts";
import { writeObserveScript } from "./executeHooksTestHelpers.ts";

test("PreToolUse updatedInput chains to the next child and reaches the final output", () => {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    const seenPath = `${dir}/seen.json`;
    writeJsonOutputScript(`${dir}/rewrite.mjs`, { hookSpecificOutput: { hookEventName: "PreToolUse", updatedInput: { command: "ls -la" } } });
    writeObserveScript(`${dir}/observe.mjs`, seenPath);
    const hooks = createHooks("PreToolUse", dir, ["rewrite", "observe"]);
    const settings = createSettings("PreToolUse", dir, ["rewrite", "observe"]);
    const input = { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "ls" }, cwd: dir };
    const result = executeHooks(input, hooks, settings);
    assert.deepEqual(JSON.parse(readFileSync(seenPath, "utf8")), { command: "ls -la" });
    assert.deepEqual(JSON.parse(result), {
        hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow", updatedInput: { command: "ls -la" } },
    });
});
