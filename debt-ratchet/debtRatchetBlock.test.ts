// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { getArrayDebtDir, getTenDebtSource, setUpRepo, writeTranscript, executeHook } from "./debtRatchetTestHelpers.ts";

function assertFirstSightingWithDebtBlocksAndWritesLedger(): void {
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
}
test("first sighting with debt: blocked, ledger written with the total", assertFirstSightingWithDebtBlocksAndWritesLedger);

function setUpDebtTranscript(): string {
    const repo = setUpRepo("export function getNums() {\n  return [1, 2, 3];\n}\n");
    writeFileSync(`${repo}/subject.ts`, getTenDebtSource());
    const transcriptDir = mkdtempSync(`${tmpdir()}/debt-ratchet-transcript-`);
    return writeTranscript(transcriptDir, `${repo}/subject.ts`);
}

function assertReentrantStopWithSameDebtBlocksAgain(): void {
    const sessionId = randomUUID();
    const transcript_path = setUpDebtTranscript();
    const first = executeHook({ transcript_path, session_id: sessionId, stop_hook_active: false });
    assert.match(first, /"decision":"block"/);
    const second = executeHook({ transcript_path, session_id: sessionId, stop_hook_active: true });
    assert.match(second, /"decision":"block"/);
}
test("reentrant stop with the same debt: blocked again", assertReentrantStopWithSameDebtBlocksAgain);

function assertReentrantStopsStopBlockingAfterChainLimit(): void {
    const sessionId = randomUUID();
    const transcript_path = setUpDebtTranscript();
    executeHook({ transcript_path, session_id: sessionId, stop_hook_active: false });
    let output = "";
    for (let i = 0; i < 5; i++)
        output = executeHook({ transcript_path, session_id: sessionId, stop_hook_active: true });
    assert.equal(output, "");
}
test("reentrant stops stop blocking after the chain limit", assertReentrantStopsStopBlockingAfterChainLimit);

function assertNewChainStartsAgainAfterLimit(): void {
    const sessionId = randomUUID();
    const transcript_path = setUpDebtTranscript();
    executeHook({ transcript_path, session_id: sessionId, stop_hook_active: false });
    for (let i = 0; i < 5; i++)
        executeHook({ transcript_path, session_id: sessionId, stop_hook_active: true });
    const output = executeHook({ transcript_path, session_id: sessionId, stop_hook_active: false });
    assert.match(output, /"decision":"block"/);
}
test("a new chain starts again after the limit", assertNewChainStartsAgainAfterLimit);

function setUpRepoWithCommittedIgnoredFile(): string {
    const repo = setUpRepo("export function getNums() {\n  return [1, 2, 3];\n}\n");
    writeFileSync(`${repo}/ignored.ts`, "export function getOtherNums() {\n  return [4, 5, 6];\n}\n");
    spawnSync("git", ["add", "-A"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add ignored file"], { cwd: repo });
    writeFileSync(`${repo}/subject.ts`, getTenDebtSource());
    writeFileSync(
        `${repo}/ignored.ts`,
        "function addOne(n: number): number {\n  return n + 1;\n}\nexport function getOtherNums() {\n  return [4, 5, 6].map(addOne);\n}\n",
    );
    return repo;
}

function writeSubagentLogWithEditsAroundTurnStart(subagentsDir: string, repo: string): void {
    const beforeTurnStart = JSON.stringify({
        type: "assistant",
        timestamp: "2024-01-01T00:00:00.000Z",
        message: { content: [{ type: "tool_use", name: "Edit", input: { file_path: `${repo}/ignored.ts` } }] },
    });
    const afterTurnStart = JSON.stringify({
        type: "assistant",
        timestamp: "2024-01-01T00:00:02.000Z",
        message: { content: [{ type: "tool_use", name: "Edit", input: { file_path: `${repo}/subject.ts` } }] },
    });
    mkdirSync(subagentsDir, { recursive: true });
    writeFileSync(`${subagentsDir}/agent-x.jsonl`, `${beforeTurnStart}\n${afterTurnStart}\n`);
}

function writeTurnStartTranscript(transcript_path: string): void {
    const turnStart = "2024-01-01T00:00:01.000Z";
    writeFileSync(
        transcript_path,
        `${JSON.stringify({ type: "user", timestamp: turnStart, message: { content: "add a helper" } })}\n`,
    );
}

function assertSubagentEditsAreCollectedAfterTurnStart(): void {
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
}
test("subagent edits are collected: only the edit at/after turn start is evaluated", assertSubagentEditsAreCollectedAfterTurnStart);

function assertSubagentStopFakeTranscriptYieldsEditedFilePath(): void {
    const repo = setUpRepo("export function getNums() {\n  return [1, 2, 3];\n}\n");
    writeFileSync(`${repo}/subject.ts`, getTenDebtSource());
    const transcriptDir = mkdtempSync(`${tmpdir()}/debt-ratchet-agent-transcript-`);
    const agent_transcript_path = writeTranscript(transcriptDir, `${repo}/subject.ts`);
    const output = executeHook({ agent_transcript_path, session_id: randomUUID(), stop_hook_active: false });
    assert.match(output, /"decision":"block"/);
    assert.match(output, /subject\.ts/);
}
test("SubagentStop: a fake agent transcript with one Edit tool_use yields that file path", assertSubagentStopFakeTranscriptYieldsEditedFilePath);
