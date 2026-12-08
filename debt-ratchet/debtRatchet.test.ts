// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { getDebtSettings, executeHook } from "./debtRatchetTestHelpers.ts";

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
