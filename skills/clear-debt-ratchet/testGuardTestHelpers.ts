// test-helpers
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRepo } from "./renameDebtTestHelper.ts";
import { type FileTexts } from "./testGuard.ts";
import { findTestChanges, resetTestChanges, writeTestSnapshot } from "./testGuardPart4.ts";
import { listLiveTests } from "./testNamesPart2.ts";

// The saved path is the end of a "left for you" line.
export function readRejectedPath(line: string): string {
    return line.split("Rejected text: ")[1];
}

export function findLineOfFile(lines: string[], filePath: string): string {
    for (const line of lines) {
        const isLineOfFile = line.startsWith(`left for you: ${filePath}:`);
        if (isLineOfFile)
            return line;
    }
    throw new Error(`No line for ${filePath}`);
}

// Puts the rejected text on disk, runs the check, and gives the saved copy.
export function writeRejectedText(repo: string, filePath: string, rejectedText: string): { savedPath: string; savedText: string } {
    writeFileSync(filePath, rejectedText);
    const savedPath = readRejectedPath(resetTestChanges(repo)[0]);
    return { savedPath, savedText: readFileSync(savedPath, "utf8") };
}

// A git repo with a submodule "sub" that holds one test file.
export function createSubmoduleGuardRepo(): { repo: string; testPath: string } {
    const inner = createRepo({ "a.test.ts": `test("a", run);\n` });
    spawnSync("git", ["add", "."], { cwd: inner });
    spawnSync("git", ["commit", "-qm", "start"], { cwd: inner });
    const repo = createRepo({});
    spawnSync("git", ["-c", "protocol.file.allow=always", "submodule", "add", "-q", inner, "sub"], { cwd: repo });
    writeTestSnapshot(repo);
    return { repo, testPath: `${repo}/sub/a.test.ts` };
}

export function listLiveNames(text: string): string[] {
    const names: string[] = [];
    for (const liveTest of listLiveTests(text))
        names.push(liveTest.name);
    return names;
}

export function listRestoredPaths(before: FileTexts, after: FileTexts): string[] {
    return findTestChanges(before, after).filePaths;
}

// Two old test files: a holds the tests a and x, and b holds the test y.
export function moveStartFiles(): FileTexts {
    return { "a.test.ts": `test("a", run);\ntest("x", run);\n`, "b.test.ts": `test("y", run);\n` };
}

// The same files after the test a left a, with the given text in b.
export function moveEndFiles(textOfB: string): FileTexts {
    return { "a.test.ts": `test("x", run);\n`, "b.test.ts": textOfB };
}

// A repo with one test, and a path with no file yet.
export function createGuardRepo(): { repo: string; testPath: string; newPath: string } {
    const repo = createRepo({});
    const testPath = `${repo}/a.test.ts`;
    writeFileSync(testPath, `test("a", run);\n`);
    return { repo, testPath, newPath: `${repo}/aPart2.test.ts` };
}
