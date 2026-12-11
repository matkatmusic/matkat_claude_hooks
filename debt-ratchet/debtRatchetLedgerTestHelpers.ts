// test-helpers
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { setUpRepo, writeTranscript, executeHook } from "./debtRatchetTestHelpers.ts";

export function setUpRepoWithOneDebtFile(): string {
    const repo = setUpRepo("export function getNums() {\n    return [1, 2, 3];\n}\n");
    writeFileSync(
        `${repo}/subject.ts`,
        "function addOne(n: number): number {\n    return n + 1;\n}\nexport function getNums() {\n    return [1, 2, 3].map(addOne);\n}\n",
    );
    return repo;
}

export function setUpRepoWithTwoCommittedDebtFiles(): string {
    const repo = setUpRepo("export function getNums() {\n    return [1, 2, 3];\n}\n");
    writeFileSync(`${repo}/fileA.ts`, "function getSame(n: number): number {\n    return n;\n}\nexport function getA() {\n    return [1].map(getSame);\n}\n");
    writeFileSync(
        `${repo}/fileB.ts`,
        `function getSame(n: number): number {\n    return n;\n}\nexport function getB() {\n${"    [1, 2].map(getSame).filter(getSame);\n".repeat(5)}}\n`,
    );
    writeFileSync(`${repo}/fileA.test.ts`, "export const check = 1;\n");
    writeFileSync(`${repo}/fileB.test.ts`, "export const check = 1;\n");
    spawnSync("git", ["add", "-A"], { cwd: repo });
    spawnSync("git", ["commit", "-m", "add files"], { cwd: repo });
    return repo;
}

export function executeHookForEditedFile(editedFilePath: string, sessionId: string): string {
    const transcriptDir = mkdtempSync(`${tmpdir()}/debt-ratchet-transcript-`);
    const transcript_path = writeTranscript(transcriptDir, editedFilePath);
    return executeHook({ transcript_path, session_id: sessionId, stop_hook_active: false });
}
