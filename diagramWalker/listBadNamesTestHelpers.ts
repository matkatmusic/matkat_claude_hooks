// test-helpers Builds a small git repository with one file, and runs the listBadNames program on it.
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DebtLog } from "../skills/clear-debt-ratchet/orderDebtFixes.ts";

export function createDebtRepo(fileName: string, fileText: string): string {
    const repo = mkdtempSync(join(tmpdir(), "bad-names-repo-"));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    writeFileSync(join(repo, fileName), fileText);
    spawnSync("git", ["add", fileName], { cwd: repo });
    return repo;
}

export function buildBadNameLog(path: string, messages: { line: number; column: number; message: string }[]): DebtLog {
    const details = { [path]: { eslintLines: [], eslintMessages: messages, longCommentLines: [], lineCount: 10, missingTest: false } };
    return { files: { [path]: messages.length }, total: messages.length, details };
}

export function executeListBadNamesProgram(repo: string): { status: number | null; stdout: string; stderr: string } {
    const run = spawnSync("bun", [join(import.meta.dirname, "listBadNames.ts"), repo], { encoding: "utf8" });
    return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}
