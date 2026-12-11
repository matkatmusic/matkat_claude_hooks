// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { executeHooks } from "./executeHooks.ts";
import { writeJsonOutputScript, createHooks, createSettings } from "./collectHookOutputTestHelpers.ts";

test("two Stop children both block: reasons join into one decision", () => {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    writeJsonOutputScript(`${dir}/a.mjs`, { decision: "block", reason: "A blocks" });
    writeJsonOutputScript(`${dir}/b.mjs`, { decision: "block", reason: "B blocks" });
    const hooks = createHooks("Stop", dir, ["a", "b"]);
    const settings = createSettings("Stop", dir, ["a", "b"]);
    const result = executeHooks({ hook_event_name: "Stop", cwd: dir }, hooks, settings);
    assert.deepEqual(JSON.parse(result), { decision: "block", reason: "A blocks\n\nB blocks" });
});

test("PreToolUse deny beats allow", () => {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    writeJsonOutputScript(`${dir}/allow.mjs`, { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "allow" } });
    writeJsonOutputScript(`${dir}/deny.mjs`, { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: "denied because X" } });
    const hooks = createHooks("PreToolUse", dir, ["allow", "deny"]);
    const settings = createSettings("PreToolUse", dir, ["allow", "deny"]);
    const input = { hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command: "ls" }, cwd: dir };
    const result = executeHooks(input, hooks, settings);
    assert.deepEqual(JSON.parse(result), {
        hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: "denied because X" },
    });
});

test("two additionalContext outputs merge", () => {
    const dir = mkdtempSync(`${tmpdir()}/dispatch-`);
    writeJsonOutputScript(`${dir}/a.mjs`, { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "context A" } });
    writeJsonOutputScript(`${dir}/b.mjs`, { hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "context B" } });
    const hooks = createHooks("SessionStart", dir, ["a", "b"]);
    const settings = createSettings("SessionStart", dir, ["a", "b"]);
    const result = executeHooks({ hook_event_name: "SessionStart", cwd: dir }, hooks, settings);
    assert.deepEqual(JSON.parse(result), {
        hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: "context A\n\ncontext B" },
    });
});
