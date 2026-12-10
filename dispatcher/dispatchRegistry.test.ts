// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { readSettings, getHooks, getDispatcherDirectory } from "../shared/settings.ts";

function findBlockNpmTestMatcher(): string | undefined {
    let blockNpmTestMatcher: string | undefined = undefined;
    for (const entry of getHooks(readSettings(getDispatcherDirectory()))) {
        const isPreToolUse = entry.event === "PreToolUse";
        const isBlockNpmTest = entry.command[entry.command.length - 1].endsWith("blockNpmTest.ts");
        if (isPreToolUse) {
            if (isBlockNpmTest)
                blockNpmTestMatcher = entry.matcher;
        }
    }
    return blockNpmTestMatcher;
}

function assertBlockNpmTestEntryRunsForCtxExecuteToolName(): void {
    // Find the blockNpmTest entry that dispatch.json registers for PreToolUse.
    const blockNpmTestMatcher = findBlockNpmTestMatcher();
    assert.notEqual(blockNpmTestMatcher, undefined);
    // The dispatcher compares the matcher with the tool name as a regular expression.
    const matcherRegex = new RegExp(blockNpmTestMatcher as string);
    assert.equal(matcherRegex.test("mcp__plugin_context-mode_context-mode__ctx_execute"), true);
    assert.equal(matcherRegex.test("Bash"), true);
    assert.equal(matcherRegex.test("Edit"), false);
}
test("test_block_npm_test_entry_runs_for_ctx_execute_tool_name", assertBlockNpmTestEntryRunsForCtxExecuteToolName);

function assertDispatcherStartsNoPreToolUseHookForReadTool(): void {
    // Every PreToolUse entry in dispatch.json has a matcher, and no matcher matches Read.
    const entriesThatRunForRead: string[] = [];
    for (const entry of getHooks(readSettings(getDispatcherDirectory()))) {
        const isPreToolUse = entry.event === "PreToolUse";
        if (isPreToolUse) {
            const hasMatcher = entry.matcher !== undefined;
            let runsForRead = true;
            if (hasMatcher)
                runsForRead = new RegExp(entry.matcher as string).test("Read");
            if (runsForRead)
                entriesThatRunForRead.push(entry.command[entry.command.length - 1]);
        }
    }
    assert.deepEqual(entriesThatRunForRead, []);
}
test("test_dispatcher_starts_no_pre_tool_use_hook_for_read_tool", assertDispatcherStartsNoPreToolUseHookForReadTool);

function assertEveryHookPointsAtAScriptThatExists(): void {
    const missingScripts: string[] = [];
    for (const entry of getHooks(readSettings(getDispatcherDirectory()))) {
        const scriptPath = entry.command[1];
        const scriptExists = existsSync(scriptPath);
        const isMissing = !scriptExists;
        if (isMissing) {
            missingScripts.push(scriptPath);
        }
    }
    assert.deepEqual(missingScripts, []);
}
test("every hook points at a script that exists", assertEveryHookPointsAtAScriptThatExists);

function findDiagramCheckMatcher(): string | undefined {
    let diagramCheckMatcher: string | undefined = undefined;
    for (const entry of getHooks(readSettings(getDispatcherDirectory()))) {
        const isDiagramCheck = entry.command[entry.command.length - 1].endsWith("checkDiagramFile.ts");
        if (isDiagramCheck)
            diagramCheckMatcher = entry.matcher;
    }
    return diagramCheckMatcher;
}

function assertNotebookEditDoesNotStartTheDiagramCheck(): void {
    // Find the checkDiagramFile entry that dispatch.json registers.
    const diagramCheckMatcher = findDiagramCheckMatcher();
    assert.notEqual(diagramCheckMatcher, undefined);
    // Each tool name holds "Write" or "Edit", but is none of the three file tools.
    const matcherRegex = new RegExp(diagramCheckMatcher as string);
    assert.equal(matcherRegex.test("NotebookEdit"), false);
    assert.equal(matcherRegex.test("TodoWrite"), false);
    assert.equal(matcherRegex.test("mcp__x__Edit"), false);
}
test("test_notebook_edit_does_not_start_the_diagram_check", assertNotebookEditDoesNotStartTheDiagramCheck);

function assertFileToolsStartTheDiagramCheck(): void {
    // The three file tools still run the check.
    const matcherRegex = new RegExp(findDiagramCheckMatcher() as string);
    assert.equal(matcherRegex.test("Write"), true);
    assert.equal(matcherRegex.test("Edit"), true);
    assert.equal(matcherRegex.test("MultiEdit"), true);
}
test("test_write_edit_and_multi_edit_start_the_diagram_check", assertFileToolsStartTheDiagramCheck);
