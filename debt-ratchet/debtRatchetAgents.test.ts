// Workflow agents of one chat share session_id: each agent needs its own block count and debt total.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { getDebtSettings, executeHook, setUpRepo, writeTranscript, getTenDebtSource } from "./debtRatchetTestHelpers.ts";

// One agent that edited a file with 10 debt, in its own repo. All agents share one session.
function createStopInput(ledgerDir: string, hook_event_name: string, agent_id: string | undefined): Record<string, unknown> {
    const repo = setUpRepo("export function getNums() {\n    return [1, 2, 3];\n}\n");
    writeFileSync(`${repo}/subject.ts`, getTenDebtSource());
    const folder = `${mkdtempSync(`${tmpdir()}/debt-ratchet-agent-`)}/session/subagents/workflows/wf_1`;
    mkdirSync(folder, { recursive: true });
    const path = writeTranscript(folder, `${repo}/subject.ts`);
    const settings = { ...getDebtSettings(), CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR: ledgerDir };
    return { settings, hook_event_name, agent_id, agent_transcript_path: path, transcript_path: path, session_id: "shared-session", stop_hook_active: false };
}

function createLedgerDir(): string {
    return mkdtempSync(`${tmpdir()}/debt-ratchet-agents-ledger-`);
}

// The first stop is fresh, the next two carry stop_hook_active.
function blockThreeTimes(input: Record<string, unknown>): void {
    assert.match(executeHook(input), /"decision":"block"/);
    assert.match(executeHook({ ...input, stop_hook_active: true }), /"decision":"block"/);
    assert.match(executeHook({ ...input, stop_hook_active: true }), /"decision":"block"/);
}

function test_assert_same_agent_is_released_after_three_blocks(): void {
    const input = createStopInput(createLedgerDir(), "SubagentStop", "agent-a");
    blockThreeTimes(input);
    assert.equal(executeHook({ ...input, stop_hook_active: true }), "");
}

function test_assert_blocks_of_one_agent_do_not_count_for_another(): void {
    const ledgerDir = createLedgerDir();
    blockThreeTimes(createStopInput(ledgerDir, "SubagentStop", "agent-a"));
    const secondAgent = createStopInput(ledgerDir, "SubagentStop", "agent-b");
    assert.match(executeHook({ ...secondAgent, stop_hook_active: true }), /"decision":"block"/);
}

function test_assert_debt_total_of_one_agent_is_not_used_for_another(): void {
    const ledgerDir = createLedgerDir();
    executeHook(createStopInput(ledgerDir, "SubagentStop", "agent-a"));
    assert.match(executeHook(createStopInput(ledgerDir, "SubagentStop", "agent-b")), /Style debt is 10 and must drop to 0 or fewer/);
}

function test_assert_main_chat_stop_keeps_the_session_file_names(): void {
    const ledgerDir = createLedgerDir();
    executeHook(createStopInput(ledgerDir, "Stop", undefined));
    assert.equal(existsSync(`${ledgerDir}/shared-session.json`), true);
    assert.equal(existsSync(`${ledgerDir}/shared-session.blocks`), true);
}

function test_assert_subagent_stop_without_agent_id_fails(): void {
    const input = createStopInput(createLedgerDir(), "SubagentStop", undefined);
    const run = spawnSync("bun", [`${import.meta.dirname}/debtRatchet.ts`], { input: JSON.stringify(input), encoding: "utf8" });
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /agent_id/);
}

function main(): void {
    test("the same agent is released after three blocks", test_assert_same_agent_is_released_after_three_blocks);
    test("blocks of one agent do not count for another", test_assert_blocks_of_one_agent_do_not_count_for_another);
    test("the debt total of one agent is not used for another", test_assert_debt_total_of_one_agent_is_not_used_for_another);
    test("a main chat stop keeps the session file names", test_assert_main_chat_stop_keeps_the_session_file_names);
    test("a SubagentStop without agent_id fails", test_assert_subagent_stop_without_agent_id_fails);
}

if (import.meta.main)
    main();
