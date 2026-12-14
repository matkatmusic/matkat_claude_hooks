// The Python test commands of a project with submodules: one run for the root, one for each changed submodule.
// import { existsSync } from "node:fs";
// import { relative, resolve } from "node:path";
import { relative } from "node:path";
import { LapActionName } from "./lapAction.ts";
// import { getRootPython, listOwnPaths, listPytestMissingLines, readPythonRunners, type PythonRunners } from "./pythonRunners.ts";
import { getRootPython, listOwnPaths, readPythonRunners, type PythonRunners } from "./pythonRunners.ts";
import { findPythonTestCommands } from "./pythonTestCommands.ts";
import { getOnlyCommandsSentence, listChangedSubmodules, listSubmodules, removeTestedNames } from "./submoduleTests.ts";
import { createTmuxFolder } from "./tmuxFolders.ts";

export interface ProjectPythonTests {
    pythonTestCommands: string[];
    submodulesWithoutTestCommand: string[];
}

// getOwnerFolder, listOwnPaths and getRootPython are in pythonRunners.ts now.
// function getOwnerFolder(repoRoot: string, submodules: string[], filePath: string): string {
//     let owner = repoRoot;
//     for (const submodule of submodules) {
//         const isInside = filePath.startsWith(`${submodule}/`);
//         if (isInside)
//             owner = submodule;
//     }
//     return owner;
// }
// function listOwnPaths(folder: string, repoRoot: string, submodules: string[], pythonPaths: string[]): string[] {
//     const ownPaths: string[] = [];
//     for (const pythonPath of pythonPaths) {
//         const filePath = resolve(repoRoot, pythonPath);
//         const isOwnFile = getOwnerFolder(repoRoot, submodules, filePath) === folder;
//         if (isOwnFile)
//             ownPaths.push(filePath);
//     }
//     return ownPaths;
// }

// pytest looks into every folder below the root, so each submodule is left out by name.
function listRootCommands(repoRoot: string, submodules: string[], pythonPaths: string[], runners: PythonRunners): string[] {
    let ignoreOptions = "";
    for (const submodule of submodules)
        ignoreOptions += ` --ignore="${relative(repoRoot, submodule)}"`;
    const commands: string[] = [];
    // for (const command of findPythonTestCommands(repoRoot, listOwnPaths(repoRoot, repoRoot, submodules, pythonPaths))) {
    for (const command of findPythonTestCommands(repoRoot, listOwnPaths(repoRoot, repoRoot, submodules, pythonPaths), "python3", runners[repoRoot])) {
        const isPytestRun = command.endsWith(" -m pytest");
        commands.push(isPytestRun ? `${command}${ignoreOptions}` : command);
    }
    return commands;
}

// removeTestedNames is in submoduleTests.ts now.

// function getRootPython(repoRoot: string): string {
//     const rootPython = `${repoRoot}/.venv/bin/python`;
//     const hasRootEnvironment = existsSync(rootPython);
//     if (hasRootEnvironment)
//         return `"${rootPython}"`;
//     return "python3";
// }

// The same private tmux server as the npm runs of the submodules: see formatTestStepLines.
function formatPrivateTmuxLines(commands: string[], tmuxFolder: string): string[] {
    const tmux = `env -u TMUX -u TMUX_PANE -C ${tmuxFolder} TMUX_TMPDIR=${tmuxFolder}`;
    const lines = [`${tmux} tmux new-session -d -s debt-ratchet-tests`];
    for (const command of commands)
        lines.push(`${tmux} ${command}`);
    lines.push(`bun "${import.meta.dirname}/tmuxFolders.ts" ${tmuxFolder}`);
    return lines;
}

function addSubmoduleCommands(commands: string[], submoduleCommands: string[], repoRoot: string): void {
    const hasSubmoduleCommand = submoduleCommands.length > 0;
    if (hasSubmoduleCommand)
        commands.push(...formatPrivateTmuxLines(submoduleCommands, createTmuxFolder(repoRoot)));
}

// "." stands for the main project: it has .py files of its own and no Python test command.
function listRootNames(repoRoot: string, submodules: string[], pythonPaths: string[], runners: PythonRunners): string[] {
    const hasCommand = listRootCommands(repoRoot, submodules, pythonPaths, runners).length > 0;
    if (hasCommand)
        return [];
    const hasOwnFiles = listOwnPaths(repoRoot, repoRoot, submodules, pythonPaths).length > 0;
    return hasOwnFiles ? ["."] : [];
}

// const pythonTestCommands = listRootCommands(repoRoot, submodules, pythonPaths);
export function listProjectPythonTests(repoRoot: string, pythonPaths: string[], submodulesWithoutTestCommand: string[], runners = readPythonRunners(repoRoot, pythonPaths)): ProjectPythonTests {
    const submodules = listSubmodules(repoRoot);
    const pythonTestCommands = listRootCommands(repoRoot, submodules, pythonPaths, runners);
    const testedNames: string[] = [];
    const submoduleCommands: string[] = [];
    for (const folder of listChangedSubmodules(repoRoot)) {
        // const commands = findPythonTestCommands(folder, listOwnPaths(folder, repoRoot, submodules, pythonPaths));
        // const commands = findPythonTestCommands(folder, listOwnPaths(folder, repoRoot, submodules, pythonPaths), getRootPython(repoRoot));
        const commands = findPythonTestCommands(folder, listOwnPaths(folder, repoRoot, submodules, pythonPaths), getRootPython(repoRoot), runners[folder]);
        // pythonTestCommands.push(...commands);
        submoduleCommands.push(...commands);
        const hasCommand = commands.length > 0;
        if (hasCommand)
            testedNames.push(relative(repoRoot, folder));
    }
    addSubmoduleCommands(pythonTestCommands, submoduleCommands, repoRoot);
    // return { pythonTestCommands, submodulesWithoutTestCommand: removeTestedNames(submodulesWithoutTestCommand, testedNames) };
    return { pythonTestCommands, submodulesWithoutTestCommand: [...listRootNames(repoRoot, submodules, pythonPaths, runners), ...removeTestedNames(submodulesWithoutTestCommand, testedNames)] };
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
    // const header = "The Python commands below are test runs of this project. Run them also when no `test` script exists. Run each one as written, alone, one time: each command carries its folder. Set hasPassed to false when one fails.";
    const header = "The Python commands below are test runs of this project. Run them also when no `test` script exists. Run each one as written, alone, one time: each command carries its folder. Keep this order, also after a failed run, and wait until each run is finished before the next command. Set hasPassed to false when one fails.";
    const fileLine = "For a Python test, file is the .py file that holds the test.";
    return [header, ...commands, fileLine, ...formatPermittingSubmoduleLines(submoduleLines)];
}

// function addProjectTestLines(report: Record<string, unknown>, leftForYou: string[], tests: ProjectPythonTests): void {
function addProjectTestLines(report: Record<string, unknown>, tests: ProjectPythonTests): void {
    report.submodulesWithoutTestCommand = tests.submodulesWithoutTestCommand;
    const hasNoCommand = tests.pythonTestCommands.length === 0;
    if (hasNoCommand) {
        // leftForYou.push("left for you: no Python test file was found. No Python test ran.");
        return;
    }
    report.testStepLines = formatProjectTestStepLines(tests.pythonTestCommands, report.testStepLines as string[]);
}

// export function addPythonTestFacts(report: Record<string, unknown>, leftForYou: string[], repoRoot: string, pythonPaths: string[]): void {
export function addPythonTestFacts(report: Record<string, unknown>, repoRoot: string, pythonPaths: string[]): void {
    const hasNoPaths = pythonPaths.length === 0;
    if (hasNoPaths)
        return;
    const isEndAction = [LapActionName.Done, LapActionName.Stop].includes(report.action as LapActionName);
    if (!isEndAction)
        return;
    // The run start names a missing pytest in missingTools.
    // leftForYou.push(...listPytestMissingLines(readPythonRunners(repoRoot, pythonPaths)));
    // addProjectTestLines(report, leftForYou, listProjectPythonTests(repoRoot, pythonPaths, report.submodulesWithoutTestCommand as string[]));
    addProjectTestLines(report, listProjectPythonTests(repoRoot, pythonPaths, report.submodulesWithoutTestCommand as string[]));
}
