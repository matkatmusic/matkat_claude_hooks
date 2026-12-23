// The commands that run the Python tests of one folder, for the test step of the loop.
// import { existsSync, readFileSync } from "node:fs";
import { existsSync } from "node:fs";
import { basename, dirname, relative, resolve } from "node:path";
import { readTextIfPresent } from "./listedFiles.ts";
import { isPytestImportable } from "./pythonImportCheck.ts";

export enum PythonRunner {
    Pytest = "pytest",
    // shared/runPythonTests.py
    Plain = "unittest",
    PytestMissing = "pytestMissing",
}

function listTestFiles(repoRoot: string, pythonPaths: string[]): string[] {
    const testFiles: string[] = [];
    for (const pythonPath of pythonPaths) {
        const isTestFile = /^test_.*\.py$/.test(basename(pythonPath));
        if (isTestFile)
            testFiles.push(resolve(repoRoot, pythonPath));
    }
    return testFiles;
}

// ponytail: only the root of the repo is read; a nested project with its own environment needs its own command.
// function getProjectPython(repoRoot: string): string {
export function getProjectPython(repoRoot: string, fallbackPython: string): string {
    const hasUvLock = existsSync(`${repoRoot}/uv.lock`);
    if (hasUvLock)
        return "uv run python";
    const hasVirtualEnvironment = existsSync(`${repoRoot}/.venv/bin/python`);
    if (hasVirtualEnvironment)
        return ".venv/bin/python";
    const hasPoetryLock = existsSync(`${repoRoot}/poetry.lock`);
    if (hasPoetryLock)
        return "poetry run python";
    // return "python3";
    return fallbackPython;
}

function containsPytestSetting(repoRoot: string): boolean {
    const settingNames = ["pytest.ini", "pyproject.toml", "setup.cfg", "tox.ini", "requirements.txt", "requirements-dev.txt"];
    for (const name of settingNames) {
        const settingPath = `${repoRoot}/${name}`;
        const isPresent = existsSync(settingPath);
        if (!isPresent)
            continue;
        // const namesPytest = readFileSync(settingPath, "utf8").includes("pytest");
        const namesPytest = readTextIfPresent(settingPath)?.includes("pytest");
        if (namesPytest)
            return true;
    }
    return false;
}

function containsPytestImport(testFiles: string[]): boolean {
    for (const testFile of testFiles) {
        // const importsPytest = /^(import|from) pytest\b/m.test(readFileSync(testFile, "utf8"));
        const importsPytest = /^(import|from) pytest\b/m.test(readTextIfPresent(testFile) ?? "");
        if (importsPytest)
            return true;
    }
    return false;
}

function containsPytestSign(repoRoot: string, pythonPaths: string[]): boolean {
    for (const pythonPath of pythonPaths) {
        const isConftest = basename(pythonPath) === "conftest.py";
        if (isConftest)
            return true;
    }
    const hasPytestSetting = containsPytestSetting(repoRoot);
    if (hasPytestSetting)
        return true;
    return containsPytestImport(listTestFiles(repoRoot, pythonPaths));
}

// The runner needs the standard library only: unittest discover finds no plain test_ function.
// function listRunnerCommands(repoRoot: string, testFiles: string[]): string[] {
function listRunnerCommands(repoRoot: string, testFiles: string[], fallbackPython: string): string[] {
    const runnerPath = resolve(import.meta.dirname, "../../shared/runPythonTests.py");
    const folders = new Set<string>();
    for (const testFile of testFiles)
        folders.add(relative(repoRoot, dirname(testFile)) || ".");
    const commands: string[] = [];
    for (const folder of [...folders].sort())
        // commands.push(`env -C "${repoRoot}" ${getProjectPython(repoRoot)} -B "${runnerPath}" "${folder}"`);
        commands.push(`env -C "${repoRoot}" ${getProjectPython(repoRoot, fallbackPython)} -B "${runnerPath}" "${folder}"`);
    return commands;
}

// The runner of a folder. The loop decides it before a helper writes a test.
export function findPythonRunner(folder: string, pythonPaths: string[], fallbackPython: string): PythonRunner {
    const namesPytest = containsPytestSign(folder, pythonPaths);
    if (!namesPytest)
        return PythonRunner.Plain;
    const canImport = isPytestImportable(getProjectPython(folder, fallbackPython), folder);
    return canImport ? PythonRunner.Pytest : PythonRunner.PytestMissing;
}

// Each command is one command: the block-npm-test hook refuses compound test commands.
// export function findPythonTestCommands(repoRoot: string, pythonPaths: string[]): string[] {
// export function findPythonTestCommands(repoRoot: string, pythonPaths: string[], fallbackPython = "python3"): string[] {
export function findPythonTestCommands(repoRoot: string, pythonPaths: string[], fallbackPython = "python3", runner = findPythonRunner(repoRoot, pythonPaths, fallbackPython)): string[] {
    const testFiles = listTestFiles(repoRoot, pythonPaths);
    const hasNoTestFile = testFiles.length === 0;
    if (hasNoTestFile)
        return [];
    // const usesPytest = containsPytestSign(repoRoot, pythonPaths);
    const usesPytest = runner === PythonRunner.Pytest;
    if (usesPytest)
        // return [`env -C "${repoRoot}" ${getProjectPython(repoRoot)} -m pytest`];
        return [`env -C "${repoRoot}" ${getProjectPython(repoRoot, fallbackPython)} -m pytest`];
    // return listRunnerCommands(repoRoot, testFiles);
    return listRunnerCommands(repoRoot, testFiles, fallbackPython);
}
