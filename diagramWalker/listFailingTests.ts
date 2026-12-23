#!/usr/bin/env bun
// Usage: bun listFailingTests.ts <repoFolder>. A repo with no package.json runs its Python test commands.
import { spawnSync } from "node:child_process";
// import { existsSync, realpathSync } from "node:fs";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { getPoolFolder } from "./pool/workFiles.ts";
import { join, relative } from "node:path";
import { isPythonFile } from "../debt-ratchet/debtPython.ts";
import { listFilesToScan } from "../debt-ratchet/debtRatchetReportScan.ts";
import { findPythonTestCommands } from "../skills/clear-debt-ratchet/pythonTestCommands.ts";

function readFileHeader(line: string): string | undefined {
    const match = line.match(/^(\S.*\.\w+):$/);
    return match === null ? undefined : match[1];
}

function readFailingTestName(line: string): string | undefined {
    const match = line.match(/^\(fail\) (.*?)(?: \[[\d.]+m?s\])?$/);
    return match === null ? undefined : match[1];
}

export function listFailingTestLines(output: string): string[] {
    const failingLines: string[] = [];
    let currentFile = "";
    for (const line of output.split("\n")) {
        currentFile = readFileHeader(line) ?? currentFile;
        const testName = readFailingTestName(line);
        if (testName === undefined)
            continue;
        if (currentFile === "")
            throw new Error(`The test output has a failing test with no file header: ${line}`);
        failingLines.push(`${currentFile}: ${testName}`);
    }
    return failingLines;
}

// The heading of a failure block of the plain runner: a TestCase method, or a test_ function.
function readUnittestTestName(heading: string): string | undefined {
    const functionMatch = heading.match(/^unittest\.case\.FunctionTestCase \((.+)\)$/);
    if (functionMatch !== null)
        return functionMatch[1];
    const methodMatch = heading.match(/^\S+ \(([\w.]+)\)$/);
    if (methodMatch === null)
        return undefined;
    const nameParts = methodMatch[1].split(".");
    return nameParts.slice(-2).join(".");
}

function readTestFileOfTraceback(block: string, repoFolder: string): string {
    const frameMatch = block.match(/File "([^"]*\/test_[^"/]*\.py)", line \d+/);
    if (frameMatch === null)
        throw new Error(`The failure has no frame in a test file:\n${block}`);
    return relative(repoFolder, frameMatch[1]);
}

function listUnittestFailingLines(output: string, repoFolder: string): string[] {
    const failingLines: string[] = [];
    for (const block of output.split(/^={5,}$/m)) {
        const headingMatch = block.trim().split("\n")[0].match(/^(?:FAIL|ERROR): (.+)$/);
        const testName = headingMatch === null ? undefined : readUnittestTestName(headingMatch[1]);
        if (testName !== undefined)
            failingLines.push(`${readTestFileOfTraceback(block, repoFolder)}: ${testName}`);
    }
    return failingLines;
}

// A test file that does not load stops the plain runner: its traceback has a module frame.
function listImportFailingLines(output: string, repoFolder: string): string[] {
    const failingLines: string[] = [];
    for (const frameMatch of output.matchAll(/File "([^"]*\/test_[^"/]*\.py)", line \d+, in <module>/g))
        failingLines.push(`${relative(repoFolder, frameMatch[1])}: failed to load`);
    return failingLines;
}

// pytest names a test in its summary as "FAILED <file>::<test>". A file that does not load is "ERROR <file>".
function formatPytestFailingLine(nodeId: string): string {
    const separatorPlace = nodeId.indexOf("::");
    if (separatorPlace === -1)
        return `${nodeId}: failed to load`;
    return `${nodeId.slice(0, separatorPlace)}: ${nodeId.slice(separatorPlace + 2)}`;
}

function listPytestFailingLines(output: string): string[] {
    const failingLines: string[] = [];
    for (const line of output.split("\n")) {
        const match = line.match(/^(?:FAILED|ERROR) (\S+\.py(?:::.+?)?)(?: - .*)?$/);
        if (match !== null)
            failingLines.push(formatPytestFailingLine(match[1]));
    }
    return failingLines;
}

export function listPythonFailingTestLines(output: string, repoFolder: string): string[] {
    return [...listUnittestFailingLines(output, repoFolder), ...listImportFailingLines(output, repoFolder), ...listPytestFailingLines(output)];
}

function executeTestCommand(repoFolder: string, program: string, programArguments: string[]): { output: string; status: number | null } {
    const run = spawnSync(program, programArguments, { cwd: repoFolder, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (run.error)
        throw run.error;
    return { output: `${run.stdout}${run.stderr}`, status: run.status };
}

function listPythonPaths(repoFolder: string): string[] {
    const pythonPaths: string[] = [];
    for (const path of listFilesToScan(repoFolder)) {
        if (isPythonFile(path))
            pythonPaths.push(path);
    }
    return pythonPaths;
}

// Each command of the clear-debt-ratchet code is one shell command that carries its folder and its Python.
function executePythonTestCommands(repoFolder: string): { output: string; status: number | null } {
    const commands = findPythonTestCommands(repoFolder, listPythonPaths(repoFolder));
    if (commands.length === 0)
        return { output: "No Python test file was found.", status: 1 };
    let output = "";
    let status: number | null = 0;
    for (const command of commands) {
        const run = executeTestCommand(repoFolder, "sh", ["-c", command]);
        output += run.output;
        if (run.status !== 0)
            status = run.status ?? 1;
    }
    return { output, status };
}

interface TestRun { hash: string; failingLines: string[] }

// undefined outside git: an empty file list cannot show a change.
function computeScanHash(repoFolder: string): string | undefined {
    const paths = listFilesToScan(repoFolder);
    if (paths.length === 0)
        return undefined;
    const hash = createHash("sha256");
    for (const path of paths) {
        const stats = statSync(path);
        hash.update(`${path}|${stats.size}|${stats.mtimeMs}\n`);
    }
    return hash.digest("hex");
}

function getLastRunPath(repoFolder: string): string {
    return join(getPoolFolder(repoFolder), "lastTestRun.json");
}

function readKeptLines(repoFolder: string, hash: string | undefined): string[] | undefined {
    const lastRunPath = getLastRunPath(repoFolder);
    if (!existsSync(lastRunPath))
        return undefined;
    const lastRun: TestRun = JSON.parse(readFileSync(lastRunPath, "utf8"));
    return lastRun.hash === hash ? lastRun.failingLines : undefined;
}

function storeTestRun(repoFolder: string, hash: string | undefined, failingLines: string[]): void {
    if (hash === undefined)
        return;
    mkdirSync(getPoolFolder(repoFolder), { recursive: true });
    writeFileSync(getLastRunPath(repoFolder), JSON.stringify({ hash, failingLines }));
}

function executeTests(repoFolder: string): string[] {
    const isPythonRepo = !existsSync(join(repoFolder, "package.json"));
    const { output, status } = isPythonRepo ? executePythonTestCommands(realpathSync(repoFolder)) : executeTestCommand(repoFolder, "bun", ["run", "test"]);
    const failingLines = isPythonRepo ? listPythonFailingTestLines(output, realpathSync(repoFolder)) : listFailingTestLines(output);
    const didNotRun = status !== 0 && failingLines.length === 0;
    if (didNotRun)
        throw new Error(`The tests did not run, exit code ${status}:\n${output.slice(-2000)}`);
    return failingLines;
}

function main(): void {
    const repoFolder = process.argv[2];
    if (repoFolder === undefined)
        throw new Error("Usage: bun listFailingTests.ts <repoFolder>");
    // The hash is from before the run: an edit during the run must give a new run.
    const hash = computeScanHash(repoFolder);
    let failingLines = readKeptLines(repoFolder, hash);
    if (failingLines === undefined) {
        failingLines = executeTests(repoFolder);
        storeTestRun(repoFolder, hash, failingLines);
    }
    for (const line of failingLines)
        console.log(line);
}

if (import.meta.main)
    main();
