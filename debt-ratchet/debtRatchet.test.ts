import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { getDebtSettings, executeHook } from "./debtRatchetTestHelpers.ts";
import { executeHookAfterEdit, createDispatcherDir, createStopInput, getNormalAgentPath } from "./debtRatchetTestHelpersPart2.ts";
import { isSkippedSubagent } from "./debtRatchet.ts";

test("test_normal_subagent_is_skipped_when_only_workflow_agents_count", () => {
    const input = createStopInput("SubagentStop", getNormalAgentPath());
    assert.equal(isSkippedSubagent(input, createDispatcherDir({ WorkflowAgentsOnly: true })), true);
});

test("test_subagent_stop_without_agent_transcript_is_skipped", () => {
    const input = createStopInput("SubagentStop");
    assert.equal(isSkippedSubagent(input, createDispatcherDir({ WorkflowAgentsOnly: true })), true);
});

test("test_workflow_agent_is_not_skipped", () => {
    const input = createStopInput("SubagentStop", "/project/session/subagents/workflows/wf_1/agent-1.jsonl");
    assert.equal(isSkippedSubagent(input, createDispatcherDir({ WorkflowAgentsOnly: true })), false);
});

test("test_normal_subagent_is_not_skipped_when_all_agents_count", () => {
    const input = createStopInput("SubagentStop", getNormalAgentPath());
    assert.equal(isSkippedSubagent(input, createDispatcherDir({ WorkflowAgentsOnly: false })), false);
});

test("test_main_chat_stop_is_not_skipped", () => {
    const input = createStopInput("Stop");
    assert.equal(isSkippedSubagent(input, createDispatcherDir({ WorkflowAgentsOnly: true })), false);
});

test("test_missing_workflow_agents_only_key_throws", () => {
    const dispatcherDir = createDispatcherDir({});
    assert.throws(isSkippedSubagent.bind(null, createStopInput("SubagentStop", getNormalAgentPath()), dispatcherDir), /WorkflowAgentsOnly/);
});

test("test_workflow_agent_with_debt_is_blocked", () => {
    assert.match(executeHookAfterEdit("SubagentStop", "agent_transcript_path", "session/subagents/workflows/wf_1", true), /"decision":"block"/);
});

test("test_workflow_agent_without_debt_is_not_blocked", () => {
    assert.doesNotMatch(executeHookAfterEdit("SubagentStop", "agent_transcript_path", "session/subagents/workflows/wf_1", false), /"decision":"block"/);
});

test("test_main_chat_stop_with_debt_is_still_blocked", () => {
    assert.match(executeHookAfterEdit("Stop", "transcript_path", "session", true), /"decision":"block"/);
});

test("a transcript with no edited ts files this turn does not block", () => {
    const ledgerDir = mkdtempSync(`${tmpdir()}/debt-ratchet-e2e-ledger-`);
    const transcriptDir = mkdtempSync(`${tmpdir()}/debt-ratchet-e2e-transcript-`);
    const transcript_path = `${transcriptDir}/transcript.jsonl`;
    writeFileSync(transcript_path, `${JSON.stringify({ type: "user", message: { content: "hello" } })}\n`);
    const settings = { ...getDebtSettings(), CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR: ledgerDir };
    const output = executeHook({ settings, transcript_path, session_id: "e2e-clean", stop_hook_active: false });
    assert.equal(output, "");
    rmSync(ledgerDir, { recursive: true, force: true });
    rmSync(transcriptDir, { recursive: true, force: true });
});

test("a missing ledger dir setting fails the hook and names the key", () => {
    const settings = { ...getDebtSettings() } as Record<string, string>;
    delete settings.CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR;
    const run = spawnSync("bun", [`${import.meta.dirname}/debtRatchet.ts`], {
        input: JSON.stringify({ settings, transcript_path: "/unused", session_id: "e2e-missing", stop_hook_active: false }),
        encoding: "utf8",
    });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR/);
});
