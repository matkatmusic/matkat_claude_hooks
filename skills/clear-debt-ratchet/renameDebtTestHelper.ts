// Shared by the test files of the rename script.
import { strict as assert } from "node:assert";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import { readDebtPaths } from "./orderDebtFixes.ts";

export function getReportPath(): string {
    return `${import.meta.dirname}/../../debt-ratchet/debtRatchetReport.ts`;
}

export function getRenamePath(): string {
    return `${import.meta.dirname}/renameDebtFiles.ts`;
}

export function getSourceText(): string {
    return "export function getValue(): number {\n    return 1;\n}\n";
}

export function createRepo(files: Record<string, string>): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/rename debt-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    spawnSync("git", ["config", "user.email", "test@test.com"], { cwd: repo });
    spawnSync("git", ["config", "user.name", "test"], { cwd: repo });
    for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(`${repo}/${path}`), { recursive: true });
        writeFileSync(`${repo}/${path}`, text);
    }
    return repo;
}

export function executeBun(repo: string, scriptPath: string): SpawnSyncReturns<string> {
    return spawnSync("bun", [scriptPath], { cwd: repo, encoding: "utf8" });
}
// export { executeBun as runBun };

// The real report writes the log, then the rename script reads it. The log is removed after.
export function executeReportThenRename(repo: string): SpawnSyncReturns<string> {
    const report = executeBun(repo, getReportPath());
    assert.equal(report.status, 0, report.stderr);
    const run = executeBun(repo, getRenamePath());
    rmSync(readDebtPaths(repo).logPath);
    return run;
}
// export { executeReportThenRename as runReportThenRename };

export function readRepoFile(repo: string, path: string): string {
    return readFileSync(`${repo}/${path}`, "utf8");
}

export function readGitOutput(folder: string, gitArguments: string[]): string[] {
    const run = spawnSync("git", gitArguments, { cwd: folder, encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    const outputLines = run.stdout.split("\n");
    const nonEmptyLines: string[] = [];
    for (const line of outputLines) {
        const isNotEmpty = line !== "";
        if (isNotEmpty) {
            nonEmptyLines.push(line);
        }
    }
    nonEmptyLines.sort();
    return nonEmptyLines;
}

export function addAllFilesInCommit(repo: string): void {
    readGitOutput(repo, ["add", "-A"]);
    readGitOutput(repo, ["commit", "-q", "-m", "files"]);
}
// export { addAllFilesInCommit as commitAll };

export function renameTexts(files: Record<string, string>): { repo: string; run: SpawnSyncReturns<string> } {
    const sourceText = getSourceText();
    const repo = createRepo({ "a-b.ts": sourceText, "tests/c-d.ts": sourceText, ...files });
    const run = executeReportThenRename(repo);
    assert.equal(run.status, 0, run.stderr);
    return { repo, run };
}

export function readCommentLineCount(run: SpawnSyncReturns<string>): number {
    return Number(run.stdout.match(/comment lines with an old name: (\d+)/)![1]);
}

export function listLeftForYouLines(run: SpawnSyncReturns<string>): string[] {
    const outputLines = run.stdout.split("\n");
    const leftForYouLines: string[] = [];
    for (const line of outputLines) {
        const isLeftForYouLine = line.startsWith("left for you:");
        if (isLeftForYouLine) {
            leftForYouLines.push(line);
        }
    }
    return leftForYouLines;
}
