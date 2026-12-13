// The commands that run the Python tests of one folder, for the test step of the loop.
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, relative, resolve } from "node:path";
import { LapActionName } from "./lapAction.ts";
// An import cycle: projectPythonTests.ts imports this file. Both sides use the import inside functions only.
import { listProjectPythonTests, type ProjectPythonTests } from "./projectPythonTests.ts";
import { getOnlyCommandsSentence } from "./submoduleTests.ts";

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
function getProjectPython(repoRoot: string): string {
    const hasUvLock = existsSync(`${repoRoot}/uv.lock`);
    if (hasUvLock)
        return "uv run python";
    const hasVirtualEnvironment = existsSync(`${repoRoot}/.venv/bin/python`);
    if (hasVirtualEnvironment)
        return ".venv/bin/python";
    const hasPoetryLock = existsSync(`${repoRoot}/poetry.lock`);
    if (hasPoetryLock)
        return "poetry run python";
    return "python3";
}

function containsPytestSetting(repoRoot: string): boolean {
    const settingNames = ["pytest.ini", "pyproject.toml", "setup.cfg", "tox.ini", "requirements.txt", "requirements-dev.txt"];
    for (const name of settingNames) {
        const settingPath = `${repoRoot}/${name}`;
        const isPresent = existsSync(settingPath);
        if (!isPresent)
            continue;
        const namesPytest = readFileSync(settingPath, "utf8").includes("pytest");
        if (namesPytest)
            return true;
    }
    return false;
}

function containsPytestImport(testFiles: string[]): boolean {
    for (const testFile of testFiles) {
        const importsPytest = /^(import|from) pytest\b/m.test(readFileSync(testFile, "utf8"));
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
function listRunnerCommands(repoRoot: string, testFiles: string[]): string[] {
    const runnerPath = resolve(import.meta.dirname, "../../shared/runPythonTests.py");
    const folders = new Set<string>();
    for (const testFile of testFiles)
        folders.add(relative(repoRoot, dirname(testFile)) || ".");
    const commands: string[] = [];
    for (const folder of [...folders].sort())
        commands.push(`env -C "${repoRoot}" ${getProjectPython(repoRoot)} -B "${runnerPath}" "${folder}"`);
    return commands;
}

// Each command is one command: the block-npm-test hook refuses compound test commands.
export function findPythonTestCommands(repoRoot: string, pythonPaths: string[]): string[] {
    const testFiles = listTestFiles(repoRoot, pythonPaths);
    const hasNoTestFile = testFiles.length === 0;
    if (hasNoTestFile)
        return [];
    const usesPytest = containsPytestSign(repoRoot, pythonPaths);
    if (usesPytest)
        return [`env -C "${repoRoot}" ${getProjectPython(repoRoot)} -m pytest`];
    return listRunnerCommands(repoRoot, testFiles);
}

// The submodule header forbids each other command: the Python commands are the exception.
function formatPermittingSubmoduleLines(submoduleLines: string[]): string[] {
    const permittingLines: string[] = [];
    for (const line of submoduleLines)
        permittingLines.push(line.replace(getOnlyCommandsSentence(),"Apart from the Python commands above, run no other test command in these folders."));
    return permittingLines;
}

// The Python lines go before the submodule lines.
function formatProjectTestStepLines(commands: string[], submoduleLines: string[]): string[] {
    const header = "The Python commands below are test runs of this project. Run them also when no `test` script exists. Run each one as written, alone, one time: each command carries its folder. Set hasPassed to false when one fails.";
    const fileLine = "For a Python test, file is the .py file that holds the test.";
    return [header, ...commands, fileLine, ...formatPermittingSubmoduleLines(submoduleLines)];
}

function addProjectTestLines(report: Record<string, unknown>, leftForYou: string[], tests: ProjectPythonTests): void {
    report.submodulesWithoutTestCommand = tests.submodulesWithoutTestCommand;
    const hasNoCommand = tests.pythonTestCommands.length === 0;
    if (hasNoCommand) {
        leftForYou.push("left for you: no Python test file was found. No Python test ran.");
        return;
    }
    report.testStepLines = formatProjectTestStepLines(tests.pythonTestCommands, report.testStepLines as string[]);
}

export function addPythonTestFacts(report: Record<string, unknown>, leftForYou: string[], repoRoot: string, pythonPaths: string[]): void {
    const hasNoPaths = pythonPaths.length === 0;
    if (hasNoPaths)
        return;
    const isEndAction = [LapActionName.Done, LapActionName.Stop].includes(report.action as LapActionName);
    if (!isEndAction)
        return;
    addProjectTestLines(report, leftForYou, listProjectPythonTests(repoRoot, pythonPaths, report.submodulesWithoutTestCommand as string[]));
}
