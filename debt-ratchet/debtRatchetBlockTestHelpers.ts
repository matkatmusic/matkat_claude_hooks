// test-helpers
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { getTenDebtSource, setUpRepo, writeTranscript } from "./debtRatchetTestHelpers.ts";

export function setUpDebtTranscript(): string {
    const repo = setUpRepo("export function getNums() {\n  return [1, 2, 3];\n}\n");
    writeFileSync(`${repo}/subject.ts`, getTenDebtSource());
    const transcriptDir = mkdtempSync(`${tmpdir()}/debt-ratchet-transcript-`);
    return writeTranscript(transcriptDir, `${repo}/subject.ts`);
}

export function setUpRepoWithCommittedIgnoredFile(): string {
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

export function writeSubagentLogWithEditsAroundTurnStart(subagentsDir: string, repo: string): void {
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

export function writeTurnStartTranscript(transcript_path: string): void {
    const turnStart = "2024-01-01T00:00:01.000Z";
    writeFileSync(
        transcript_path,
        `${JSON.stringify({ type: "user", timestamp: turnStart, message: { content: "add a helper" } })}\n`,
    );
}
