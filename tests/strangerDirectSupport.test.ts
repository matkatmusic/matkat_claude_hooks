import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { buildHookEnv, buildHookSettings, countOccurrences, createContext, executeHook, formatFlag } from "./strangerDirectSupport.ts";

function test_buildHookEnvDropsShellClaudeCodeValuesAndKeepsExtraOnes(): void {
    process.env.CLAUDE_CODE_SHOULD_DROP = "/should/be/dropped";
    const bed = mkdtempSync(path.join(tmpdir(), "direct-support-"));
    const context = createContext(bed, path.join(bed, "config"));
    const env = buildHookEnv(context, { CLAUDE_CODE_TASK_LIST_ID: "abc" });
    assert.equal(env.CLAUDE_CODE_SHOULD_DROP, undefined);
    assert.equal(env.CLAUDE_CODE_TASK_LIST_ID, "abc");
}

function test_buildHookSettingsPointsStateAtDirectFolderAndKeepsDefaults(): void {
    const bed = mkdtempSync(path.join(tmpdir(), "direct-support-"));
    const repo = path.resolve(import.meta.dirname, "..");
    const context = { ...createContext(bed, bed), clone: repo };
    const settings = buildHookSettings(context, "typecheck-on-stop/typecheckOnStop.ts");
    assert.equal(settings.CLAUDE_HOOKS_SESSION_STATE_DIR, path.join(bed, "direct", "state"));
    assert.equal(settings.CLAUDE_HOOKS_TYPECHECK_MAX_ERROR_LINES, "20");
}

function test_executeHookFeedsStdinToCloneScriptAndReturnsOutput(): void {
    const bed = mkdtempSync(path.join(tmpdir(), "direct-support-"));
    const repo = path.resolve(import.meta.dirname, "..");
    const context = { ...createContext(bed, bed), clone: repo };
    const input = { tool_name: "Bash", tool_input: { command: "make 2> err.log" } };
    const run = executeHook(context, "block-bash-edits/blockBashEdits.ts", input, bed);
    assert.equal(run.status, 0);
    assert.ok(run.stdout.includes('"permissionDecision":"deny"'));
}

function test_countOccurrencesAndFormatFlag(): void {
    assert.equal(countOccurrences("a-b-a-c-a", "a"), 3);
    assert.equal(formatFlag(true), "yes");
    assert.equal(formatFlag(false), "no");
}

test("buildHookEnv drops shell CLAUDE_CODE values and keeps the extra ones", test_buildHookEnvDropsShellClaudeCodeValuesAndKeepsExtraOnes);
test("buildHookSettings points state at the direct folder and keeps dispatch.json defaults", test_buildHookSettingsPointsStateAtDirectFolderAndKeepsDefaults);
test("executeHook feeds stdin to a clone script and returns its output", test_executeHookFeedsStdinToCloneScriptAndReturnsOutput);
test("countOccurrences and formatFlag", test_countOccurrencesAndFormatFlag);
