// The Python test runner of the root and of each submodule, fixed at the start of a run.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { listFilesToScan } from "../../debt-ratchet/debtRatchetReportScan.ts";
import { getFixWorkflowCopyPath } from "./fixWorkflowFolder.ts";
import { findPythonRunner, PythonRunner } from "./pythonTestCommands.ts";
import { listSubmodules } from "./submoduleTests.ts";

export type PythonRunners = Record<string, PythonRunner>;

// The deepest submodule that holds the file: an outer one comes before its inner ones.
export function getOwnerFolder(repoRoot: string, submodules: string[], filePath: string): string {
    let owner = repoRoot;
    for (const submodule of submodules) {
        const isInside = filePath.startsWith(`${submodule}/`);
        if (isInside)
            owner = submodule;
    }
    return owner;
}

export function listOwnPaths(folder: string, repoRoot: string, submodules: string[], pythonPaths: string[]): string[] {
    const ownPaths: string[] = [];
    for (const pythonPath of pythonPaths) {
        const filePath = resolve(repoRoot, pythonPath);
        const isOwnFile = getOwnerFolder(repoRoot, submodules, filePath) === folder;
        if (isOwnFile)
            ownPaths.push(filePath);
    }
    return ownPaths;
}

// A submodule with no lock file and no .venv runs with the environment of the root.
export function getRootPython(repoRoot: string): string {
    const rootPython = `${repoRoot}/.venv/bin/python`;
    const hasRootEnvironment = existsSync(rootPython);
    if (hasRootEnvironment)
        return `"${rootPython}"`;
    return "python3";
}

function computePythonRunners(repoRoot: string, pythonPaths: string[]): PythonRunners {
    const submodules = listSubmodules(repoRoot);
    const runners: PythonRunners = {};
    runners[repoRoot] = findPythonRunner(repoRoot, listOwnPaths(repoRoot, repoRoot, submodules, pythonPaths), "python3");
    for (const folder of submodules)
        runners[folder] = findPythonRunner(folder, listOwnPaths(folder, repoRoot, submodules, pythonPaths), getRootPython(repoRoot));
    return runners;
}

function getRunnersPath(repoRoot: string): string {
    return `${dirname(getFixWorkflowCopyPath(repoRoot))}/pythonRunners.json`;
}

// recordTypeBaseline.ts writes this at each run start, so no runner of an old run stays.
export function writePythonRunners(repoRoot: string, pythonPaths: string[]): void {
    const runnersPath = getRunnersPath(repoRoot);
    mkdirSync(dirname(runnersPath), { recursive: true });
    writeFileSync(runnersPath, JSON.stringify(computePythonRunners(repoRoot, pythonPaths)));
}

export function readPythonRunners(repoRoot: string, pythonPaths: string[]): PythonRunners {
    const runnersPath = getRunnersPath(repoRoot);
    const hasStoredRunners = existsSync(runnersPath);
    if (!hasStoredRunners)
        return computePythonRunners(repoRoot, pythonPaths);
    return JSON.parse(readFileSync(runnersPath, "utf8")) as PythonRunners;
}

// The run start names a missing pytest in missingTools.
// export function listPytestMissingLines(runners: PythonRunners): string[] {
//     const lines: string[] = [];
//     for (const [folder, runner] of Object.entries(runners)) {
//         const isMissing = runner === PythonRunner.PytestMissing;
//         if (isMissing)
//             lines.push(`left for you: ${folder} names pytest, but pytest is not installed. The loop used the plain test runner.`);
//     }
//     return lines;
// }

function formatRunnerLines(runner: PythonRunner): string[] {
    const heading = ["", "## Python test runner"];
    const isPytest = runner === PythonRunner.Pytest;
    if (isPytest)
        return [...heading, `The test runner of this project is ${PythonRunner.Pytest}.`];
    return [
        ...heading,
        `The test runner of this project is ${PythonRunner.Plain}, run by runPythonTests.py. It runs each TestCase class, each test_ function and each test_ method of a class whose name starts with Test in a test_*.py file. Outside a TestCase, async tests run too. It calls a test_ function or method with no argument.`,
        "Use only the standard library and the modules of this project. Do not import pytest or a module that is not installed.",
        "Use no pytest fixture such as tmp_path or monkeypatch: use tempfile and unittest.mock. Use assert, try and except for an expected exception, and a for loop in place of parametrize.",
    ];
}

// The lines of each folder. A project with one folder needs no folder name.
export function listProjectRunnerLines(repoRoot: string, pythonPaths: string[]): string[] {
    const entries = Object.entries(readPythonRunners(repoRoot, pythonPaths));
    const lines: string[] = [];
    for (const [folder, runner] of entries) {
        const hasOneFolder = entries.length === 1;
        const folderLines = hasOneFolder ? [] : ["", `For the files of ${folder} that are in no submodule of it:`];
        lines.push(...folderLines, ...formatRunnerLines(runner));
    }
    return lines;
}

function filterPythonPaths(filePaths: string[]): string[] {
    const pythonPaths: string[] = [];
    for (const filePath of filePaths) {
        const isPython = isPythonFile(filePath);
        if (isPython)
            pythonPaths.push(filePath);
    }
    return pythonPaths;
}

// The runner lines of each .py path. A list with no .py path reads nothing.
export function listRunnerLinesByPath(repoRoot: string, filePaths: string[]): Record<string, string[]> {
    const linesByPath: Record<string, string[]> = {};
    const pythonPaths = filterPythonPaths(filePaths);
    if (pythonPaths.length === 0)
        return linesByPath;
    const runners = readPythonRunners(repoRoot, listFilesToScan(repoRoot));
    const submodules = listSubmodules(repoRoot);
    for (const filePath of pythonPaths) {
        const sourcePath = resolve(repoRoot, filePath);
        linesByPath[sourcePath] = formatRunnerLines(runners[getOwnerFolder(repoRoot, submodules, sourcePath)]);
    }
    return linesByPath;
}
