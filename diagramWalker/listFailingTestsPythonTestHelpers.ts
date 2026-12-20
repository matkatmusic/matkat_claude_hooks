// test-helpers Builds a small git repository of Python test files, and runs the listFailingTests program on it.
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function createPythonRepo(fileTexts: Record<string, string>): string {
    const repo = realpathSync(mkdtempSync(join(tmpdir(), "python-tests-repo-")));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    for (const [fileName, fileText] of Object.entries(fileTexts))
        writeFileSync(join(repo, fileName), fileText);
    return repo;
}

// A .venv/bin/python that leaves a marker file, then runs python3.
export function addMarkingVirtualEnvironment(repo: string): string {
    const binFolder = join(repo, ".venv", "bin");
    mkdirSync(binFolder, { recursive: true });
    const markerPath = join(repo, "venv-was-used.txt");
    writeFileSync(join(binFolder, "python"), `#!/bin/sh\ntouch "${markerPath}"\nexec python3 "$@"\n`);
    chmodSync(join(binFolder, "python"), 0o755);
    return markerPath;
}

export function isFilePresent(path: string): boolean {
    return existsSync(path);
}

export function executeListFailingTestsProgram(repo: string): { status: number | null; stdout: string; stderr: string } {
    const run = spawnSync("bun", [join(import.meta.dirname, "listFailingTests.ts"), repo], { encoding: "utf8" });
    return { status: run.status, stdout: run.stdout, stderr: run.stderr };
}

// Each test is a plain function, the way the transcribe repo writes its tests.
export function buildPythonTestText(testBodies: Record<string, string>): string {
    const lines: string[] = [];
    for (const [testName, body] of Object.entries(testBodies))
        lines.push(`def ${testName}():`, `    ${body}`, "");
    return `${lines.join("\n")}\n`;
}

export function buildPythonClassTestText(testBodies: Record<string, string>): string {
    const lines = ["import unittest", "", "class CartTest(unittest.TestCase):"];
    for (const [testName, body] of Object.entries(testBodies))
        lines.push(`    def ${testName}(self):`, `        ${body}`);
    return `${lines.join("\n")}\n`;
}
