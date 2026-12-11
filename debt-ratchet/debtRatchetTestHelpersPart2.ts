import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdtempSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { DebtLog, setUpRepo, getTenDebtSource, writeTranscript, executeHook } from "./debtRatchetTestHelpers.ts";
import type { StopHookInput } from "./debtRatchetTurnDebts.ts";

export function readDebtLog(output: string): { logPath: string; log: DebtLog } {
    const match = output.match(/^Debt log written: (.+)$/m);
    assert.ok(match, `no "Debt log written:" line in output: ${output}`);
    const logPath = match[1];
    assert.ok(existsSync(logPath));
    const log = JSON.parse(readFileSync(logPath, "utf8"));
    return { logPath, log };
}

// Runs the hook for a transcript that edits one file. `hasDebt` false leaves the file as committed.
export function executeHookAfterEdit(hook_event_name: string, transcriptKey: string, transcriptFolder: string, hasDebt: boolean): string {
    const repo = setUpRepo("export function getNums() {\n    return [1, 2, 3];\n}\n");
    if (hasDebt)
        writeFileSync(`${repo}/subject.ts`, getTenDebtSource());
    const folder = `${mkdtempSync(`${tmpdir()}/debt-ratchet-event-`)}/${transcriptFolder}`;
    mkdirSync(folder, { recursive: true });
    const path = writeTranscript(folder, `${repo}/subject.ts`);
    return executeHook({ hook_event_name, [transcriptKey]: path, agent_id: randomUUID(), session_id: randomUUID(), stop_hook_active: false });
}

export function createDispatcherDir(debtRatchet: Record<string, boolean>): string {
    const dir = mkdtempSync(`${tmpdir()}/debt-ratchet-dispatcher-`);
    writeFileSync(`${dir}/dispatch.json`, JSON.stringify({ enablements: { debtRatchet }, values: {}, hooks: [] }));
    return dir;
}

export function createStopInput(hook_event_name: string, agent_transcript_path?: string): StopHookInput {
    return { hook_event_name, agent_transcript_path, session_id: "session", transcript_path: "/unused" };
}

export function getNormalAgentPath(): string {
    return "/project/session/subagents/agent-1.jsonl";
}
