// test-helpers
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { strict as assert } from "node:assert";
import { getDebtSettings, executeHook, setUpRepo, writeTranscript, getTenDebtSource } from "./debtRatchetTestHelpers.ts";

// One agent that edited a file with 10 debt, in its own repo. All agents share one session.
export function createStopInput(ledgerDir: string, hook_event_name: string, agent_id: string | undefined): Record<string, unknown> {
    const repo = setUpRepo("export function getNums() {\n    return [1, 2, 3];\n}\n");
    writeFileSync(`${repo}/subject.ts`, getTenDebtSource());
    const folder = `${mkdtempSync(`${tmpdir()}/debt-ratchet-agent-`)}/session/subagents/workflows/wf_1`;
    mkdirSync(folder, { recursive: true });
    const path = writeTranscript(folder, `${repo}/subject.ts`);
    const settings = { ...getDebtSettings(), CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR: ledgerDir };
    return { settings, hook_event_name, agent_id, agent_transcript_path: path, transcript_path: path, session_id: "shared-session", stop_hook_active: false };
}

export function createLedgerDir(): string {
    return mkdtempSync(`${tmpdir()}/debt-ratchet-agents-ledger-`);
}

// The first stop is fresh, the next two carry stop_hook_active.
export function blockThreeTimes(input: Record<string, unknown>): void {
    assert.match(executeHook(input), /"decision":"block"/);
    assert.match(executeHook({ ...input, stop_hook_active: true }), /"decision":"block"/);
    assert.match(executeHook({ ...input, stop_hook_active: true }), /"decision":"block"/);
}
