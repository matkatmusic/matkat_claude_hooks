// test-helpers Builds a small git repo with one open debt job, and runs checkJob.ts on it.
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { getPoolFolder, writeJobs, type Job } from "./workFiles.ts";

export function getCleanSource(): string {
    return "def get_one():\n    return 1\n";
}

export function getPythonTest(expectedValue: number): string {
    return `from a import get_one\n\n\ndef test_get_one():\n    assert get_one() == ${expectedValue}\n`;
}

export function getLongFunctionSource(): string {
    return `export function getOne(): number {\n${"    let value = 0;\n".repeat(1)}${"    value += 1;\n".repeat(20)}    return value;\n}\n`;
}

export function getBunTest(body: string): string {
    return `import { test } from "bun:test";\ntest("test_one", async () => {\n    ${body}\n});\n`;
}

export function createNumberedLines(lineCount: number): string[] {
    const lines: string[] = [];
    for (let index = 0; index < lineCount; index += 1)
        lines.push(`line ${index}`);
    return lines;
}

export function createBrokenPython(repo: string): void {
    mkdirSync(join(repo, ".venv", "bin"), { recursive: true });
    writeFileSync(join(repo, ".venv", "bin", "python"), "#!/bin/sh\nexit 7\n", { mode: 0o755 });
}

export function createJobRepo(files: Record<string, string>): string {
    const repo = realpathSync(mkdtempSync(join(tmpdir(), "check-job-repo-")));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    for (const [name, text] of Object.entries(files))
        writeFileSync(join(repo, name), text);
    mkdirSync(getPoolFolder(repo), { recursive: true });
    return repo;
}

export function createJob(repo: string, fileName: string, workType: WorkType, walkName: string = "walk1"): Job {
    const filePath = join(repo, fileName);
    return { walkName, chatName: walkName, workType, filePath, lines: [], heldPaths: [filePath], sentAtSeconds: 0, isReleased: false };
}

export function storeJobs(repo: string, ...jobs: Job[]): void {
    writeJobs(repo, jobs);
}

export function executeJobCheck(repo: string, reason: string = "none", ...extraArguments: string[]): SpawnSyncReturns<string> {
    return spawnSync("bun", [join(import.meta.dirname, "checkJob.ts"), repo, "walk1", reason, ...extraArguments], { encoding: "utf8" });
}
