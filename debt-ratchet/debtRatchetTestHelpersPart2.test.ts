import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { readDebtLog, executeHookAfterEdit, createDispatcherDir, createStopInput, getNormalAgentPath } from "./debtRatchetTestHelpersPart2.ts";

test("test_readDebtLog_returns_the_path_named_in_the_output", () => {
    // Write a debt log file in a new folder.
    const logPath = `${mkdtempSync(`${tmpdir()}/debt-log-test-`)}/log.json`;
    writeFileSync(logPath, JSON.stringify({ files: {}, details: {}, total: 0, exportedFunctionsToRename: [] }));
    // Read the log through an output that names the file.
    const result = readDebtLog(`some line\nDebt log written: ${logPath}\nlast line`);
    // The returned path is the path from the output.
    assert.equal(result.logPath, logPath);
});

test("test_readDebtLog_returns_the_parsed_log_content", () => {
    // Write a debt log file with a total of 7.
    const logPath = `${mkdtempSync(`${tmpdir()}/debt-log-test-`)}/log.json`;
    writeFileSync(logPath, JSON.stringify({ files: { "a.ts": 7 }, details: {}, total: 7, exportedFunctionsToRename: [] }));
    // Read the log through an output that names the file.
    const result = readDebtLog(`Debt log written: ${logPath}`);
    // The returned log is the parsed file content.
    assert.equal(result.log.total, 7);
    assert.deepEqual(result.log.files, { "a.ts": 7 });
});

test("test_readDebtLog_throws_when_the_output_has_no_debt_log_line", () => {
    // Read the log through an output that has no debt log line.  The helper throws.
    assert.throws(readDebtLog.bind(null, "nothing here"), /no "Debt log written:" line/);
});

test("test_readDebtLog_throws_when_the_named_file_does_not_exist", () => {
    // Name a file that does not exist.
    const missingPath = `${mkdtempSync(`${tmpdir()}/debt-log-test-`)}/missing.json`;
    // The helper throws.
    assert.throws(readDebtLog.bind(null, `Debt log written: ${missingPath}`), assert.AssertionError);
});

test("test_executeHookAfterEdit_blocks_when_the_edited_file_has_debt", () => {
    // Run the hook for a transcript that edited a file with debt.
    const output = executeHookAfterEdit("Stop", "transcript_path", "session", true);
    // The hook output holds a block decision.
    assert.match(output, /"decision":"block"/);
});

test("test_executeHookAfterEdit_does_not_block_when_the_edited_file_has_no_debt", () => {
    // Run the hook for a transcript that edited a file as committed.
    const output = executeHookAfterEdit("Stop", "transcript_path", "session", false);
    // The hook output holds no block decision.
    assert.doesNotMatch(output, /"decision":"block"/);
});

test("test_createDispatcherDir_writes_the_enablement_in_dispatch_json", () => {
    // Create a dispatcher folder with WorkflowAgentsOnly on.
    const dispatcherDir = createDispatcherDir({ WorkflowAgentsOnly: true });
    // Read the dispatch file back.
    const dispatch = JSON.parse(readFileSync(`${dispatcherDir}/dispatch.json`, "utf8"));
    // The enablement is in the file.
    assert.deepEqual(dispatch.enablements, { debtRatchet: { WorkflowAgentsOnly: true } });
});

test("test_createDispatcherDir_writes_empty_values_and_hooks", () => {
    // Create a dispatcher folder with no enablement.
    const dispatcherDir = createDispatcherDir({});
    // Read the dispatch file back.
    const dispatch = JSON.parse(readFileSync(`${dispatcherDir}/dispatch.json`, "utf8"));
    // Values and hooks are empty.
    assert.deepEqual(dispatch, { enablements: { debtRatchet: {} }, values: {}, hooks: [] });
});

test("test_createDispatcherDir_returns_a_new_folder_each_call", () => {
    // Create two dispatcher folders.
    const firstDir = createDispatcherDir({});
    const secondDir = createDispatcherDir({});
    // The two paths differ.
    assert.notEqual(firstDir, secondDir);
});

test("test_createStopInput_keeps_the_event_name", () => {
    // Create a stop input for a SubagentStop event.
    const input = createStopInput("SubagentStop", "/some/agent.jsonl");
    // The event name is kept.
    assert.equal(input.hook_event_name, "SubagentStop");
});

test("test_createStopInput_keeps_the_agent_transcript_path", () => {
    // Create a stop input with an agent transcript path.
    const input = createStopInput("SubagentStop", "/some/agent.jsonl");
    // The path is kept.
    assert.equal(input.agent_transcript_path, "/some/agent.jsonl");
});

test("test_createStopInput_leaves_the_agent_transcript_path_unset_when_missing", () => {
    // Create a stop input with no agent transcript path.
    const input = createStopInput("Stop");
    // The path is not set.
    assert.equal(input.agent_transcript_path, undefined);
});

test("test_getNormalAgentPath_is_not_inside_a_workflow_folder", () => {
    // Get the normal agent path.
    const agentPath = getNormalAgentPath();
    // The path has no workflows folder.
    assert.equal(agentPath.includes("/workflows/"), false);
});

test("test_getNormalAgentPath_is_an_agent_file_in_the_subagents_folder", () => {
    // Get the normal agent path.
    const agentPath = getNormalAgentPath();
    // The path names one agent file in a subagents folder.
    assert.match(agentPath, /\/subagents\/agent-[^/]+\.jsonl$/);
});
