// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { getDebtSettings, executeHook, setUpRepo, writeTranscript, getTenDebtSource } from "./debtRatchetTestHelpers.ts";
import { isSkippedSubagent } from "./debtRatchet.ts";
import type { StopHookInput } from "./debtRatchetTurnDebts.ts";

// Runs the hook for a transcript that edits one file. `hasDebt` false leaves the file as committed.
function executeHookAfterEdit(hook_event_name: string, transcriptKey: string, transcriptFolder: string, hasDebt: boolean): string {
    const repo = setUpRepo("export function getNums() {\n    return [1, 2, 3];\n}\n");
    if (hasDebt)
        writeFileSync(`${repo}/subject.ts`, getTenDebtSource());
    const folder = `${mkdtempSync(`${tmpdir()}/debt-ratchet-event-`)}/${transcriptFolder}`;
    mkdirSync(folder, { recursive: true });
    const path = writeTranscript(folder, `${repo}/subject.ts`);
    return executeHook({ hook_event_name, [transcriptKey]: path, agent_id: randomUUID(), session_id: randomUUID(), stop_hook_active: false });
}

function createDispatcherDir(debtRatchet: Record<string, boolean>): string {
    const dir = mkdtempSync(`${tmpdir()}/debt-ratchet-dispatcher-`);
    writeFileSync(`${dir}/dispatch.json`, JSON.stringify({ enablements: { debtRatchet }, values: {}, hooks: [] }));
    return dir;
}

function createStopInput(hook_event_name: string, agent_transcript_path?: string): StopHookInput {
    return { hook_event_name, agent_transcript_path, session_id: "session", transcript_path: "/unused" };
}

function getNormalAgentPath(): string {
    return "/project/session/subagents/agent-1.jsonl";
}

function assertSkip(workflowAgentsOnly: boolean, input: StopHookInput, expected: boolean): void {
    assert.equal(isSkippedSubagent(input, createDispatcherDir({ WorkflowAgentsOnly: workflowAgentsOnly })), expected);
}
test("test_normal_subagent_is_skipped_when_only_workflow_agents_count", assertSkip.bind(null, true, createStopInput("SubagentStop", getNormalAgentPath()), true));
test("test_subagent_stop_without_agent_transcript_is_skipped", assertSkip.bind(null, true, createStopInput("SubagentStop"), true));
test("test_workflow_agent_is_not_skipped", assertSkip.bind(null, true, createStopInput("SubagentStop", "/project/session/subagents/workflows/wf_1/agent-1.jsonl"), false));
test("test_normal_subagent_is_not_skipped_when_all_agents_count", assertSkip.bind(null, false, createStopInput("SubagentStop", getNormalAgentPath()), false));
test("test_main_chat_stop_is_not_skipped", assertSkip.bind(null, true, createStopInput("Stop"), false));

function assertMissingWorkflowAgentsOnlyKeyThrows(): void {
    const dispatcherDir = createDispatcherDir({});
    assert.throws(isSkippedSubagent.bind(null, createStopInput("SubagentStop", getNormalAgentPath()), dispatcherDir), /WorkflowAgentsOnly/);
}
test("test_missing_workflow_agents_only_key_throws", assertMissingWorkflowAgentsOnlyKeyThrows);

function assertWorkflowAgentWithDebtIsBlocked(): void {
    assert.match(executeHookAfterEdit("SubagentStop", "agent_transcript_path", "session/subagents/workflows/wf_1", true), /"decision":"block"/);
}
test("test_workflow_agent_with_debt_is_blocked", assertWorkflowAgentWithDebtIsBlocked);

function assertWorkflowAgentWithoutDebtIsNotBlocked(): void {
    assert.doesNotMatch(executeHookAfterEdit("SubagentStop", "agent_transcript_path", "session/subagents/workflows/wf_1", false), /"decision":"block"/);
}
test("test_workflow_agent_without_debt_is_not_blocked", assertWorkflowAgentWithoutDebtIsNotBlocked);

function assertMainChatStopWithDebtIsStillBlocked(): void {
    assert.match(executeHookAfterEdit("Stop", "transcript_path", "session", true), /"decision":"block"/);
}
test("test_main_chat_stop_with_debt_is_still_blocked", assertMainChatStopWithDebtIsStillBlocked);

function assertCleanTranscriptDoesNotBlock(): void {
    const ledgerDir = mkdtempSync(`${tmpdir()}/debt-ratchet-e2e-ledger-`);
    const transcriptDir = mkdtempSync(`${tmpdir()}/debt-ratchet-e2e-transcript-`);
    const transcript_path = `${transcriptDir}/transcript.jsonl`;
    writeFileSync(transcript_path, `${JSON.stringify({ type: "user", message: { content: "hello" } })}\n`);
    const settings = { ...getDebtSettings(), CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR: ledgerDir };
    const output = executeHook({ settings, transcript_path, session_id: "e2e-clean", stop_hook_active: false });
    assert.equal(output, "");
    rmSync(ledgerDir, { recursive: true, force: true });
    rmSync(transcriptDir, { recursive: true, force: true });
}
test("a transcript with no edited ts files this turn does not block", assertCleanTranscriptDoesNotBlock);

function assertMissingLedgerDirFailsHook(): void {
    const settings = { ...getDebtSettings() } as Record<string, string>;
    delete settings.CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR;
    const run = spawnSync("bun", [`${import.meta.dirname}/debtRatchet.ts`], {
        input: JSON.stringify({ settings, transcript_path: "/unused", session_id: "e2e-missing", stop_hook_active: false }),
        encoding: "utf8",
    });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR/);
}
test("a missing ledger dir setting fails the hook and names the key", assertMissingLedgerDirFailsHook);
