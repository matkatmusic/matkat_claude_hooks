import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import { getArrayDebtDir, getTenDebtSource, setUpRepo, writeTranscript, executeHook } from "./debtRatchetTestHelpers.ts";
import { setUpDebtTranscript, setUpRepoWithCommittedIgnoredFile, writeSubagentLogWithEditsAroundTurnStart, writeTurnStartTranscript } from "./debtRatchetBlockTestHelpers.ts";

test("first sighting with debt: blocked, ledger written with the total", () => {
    const sessionId = randomUUID();
    const ledgerPath = `${getArrayDebtDir()}/${sessionId}.json`;
    const repo = setUpRepo("export function getNums() {\n  return [1, 2, 3];\n}\n");
    writeFileSync(`${repo}/subject.ts`, getTenDebtSource());
    const transcriptDir = mkdtempSync(`${tmpdir()}/debt-ratchet-transcript-`);
    const transcript_path = writeTranscript(transcriptDir, `${repo}/subject.ts`);
    const output = executeHook({ transcript_path, session_id: sessionId, stop_hook_active: false });
    assert.match(output, /"decision":"block"/);
    assert.match(output, /Style debt is 10 and must drop to 0 or fewer/);
    assert.equal(JSON.parse(readFileSync(ledgerPath, "utf8")).total, 10);
});

test("reentrant stop with the same debt: blocked again", () => {
    const sessionId = randomUUID();
    const transcript_path = setUpDebtTranscript();
    const first = executeHook({ transcript_path, session_id: sessionId, stop_hook_active: false });
    assert.match(first, /"decision":"block"/);
    const second = executeHook({ transcript_path, session_id: sessionId, stop_hook_active: true });
    assert.match(second, /"decision":"block"/);
});

test("reentrant stops stop blocking after the chain limit", () => {
    const sessionId = randomUUID();
    const transcript_path = setUpDebtTranscript();
    executeHook({ transcript_path, session_id: sessionId, stop_hook_active: false });
    let output = "";
    for (let i = 0; i < 5; i++)
        output = executeHook({ transcript_path, session_id: sessionId, stop_hook_active: true });
    assert.equal(output, "");
});

test("a new chain starts again after the limit", () => {
    const sessionId = randomUUID();
    const transcript_path = setUpDebtTranscript();
    executeHook({ transcript_path, session_id: sessionId, stop_hook_active: false });
    for (let i = 0; i < 5; i++)
        executeHook({ transcript_path, session_id: sessionId, stop_hook_active: true });
    const output = executeHook({ transcript_path, session_id: sessionId, stop_hook_active: false });
    assert.match(output, /"decision":"block"/);
});

test("subagent edits are collected: only the edit at/after turn start is evaluated", () => {
    const repo = setUpRepoWithCommittedIgnoredFile();
    const transcriptDir = mkdtempSync(`${tmpdir()}/debt-ratchet-transcript-`);
    const sessionId = "session1";
    const transcript_path = `${transcriptDir}/${sessionId}.jsonl`;
    writeTurnStartTranscript(transcript_path);
    writeSubagentLogWithEditsAroundTurnStart(`${transcriptDir}/${sessionId}/subagents`, repo);
    const output = executeHook({ transcript_path, session_id: randomUUID(), stop_hook_active: false });
    assert.match(output, /"decision":"block"/);
    assert.match(output, /Style debt is 10 and must drop to 0 or fewer/);
    assert.match(output, /subject\.ts/);
    assert.doesNotMatch(output, /ignored\.ts/);
});

test("SubagentStop: a fake agent transcript with one Edit tool_use yields that file path", () => {
    const repo = setUpRepo("export function getNums() {\n  return [1, 2, 3];\n}\n");
    writeFileSync(`${repo}/subject.ts`, getTenDebtSource());
    const transcriptDir = mkdtempSync(`${tmpdir()}/debt-ratchet-agent-transcript-`);
    const agent_transcript_path = writeTranscript(transcriptDir, `${repo}/subject.ts`);
    const output = executeHook({ agent_transcript_path, session_id: randomUUID(), stop_hook_active: false });
    assert.match(output, /"decision":"block"/);
    assert.match(output, /subject\.ts/);
});
