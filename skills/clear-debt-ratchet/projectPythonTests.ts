// The Python test commands of a project with submodules: one run for the root, one for each changed submodule.
import { relative, resolve } from "node:path";
import { findPythonTestCommands } from "./pythonTestCommands.ts";
import { listChangedSubmodules, listSubmodules } from "./submoduleTests.ts";

export interface ProjectPythonTests {
    pythonTestCommands: string[];
    submodulesWithoutTestCommand: string[];
}

// The deepest submodule that holds the file: an outer one comes before its inner ones.
function getOwnerFolder(repoRoot: string, submodules: string[], filePath: string): string {
    let owner = repoRoot;
    for (const submodule of submodules) {
        const isInside = filePath.startsWith(`${submodule}/`);
        if (isInside)
            owner = submodule;
    }
    return owner;
}

function listOwnPaths(folder: string, repoRoot: string, submodules: string[], pythonPaths: string[]): string[] {
    const ownPaths: string[] = [];
    for (const pythonPath of pythonPaths) {
        const filePath = resolve(repoRoot, pythonPath);
        const isOwnFile = getOwnerFolder(repoRoot, submodules, filePath) === folder;
        if (isOwnFile)
            ownPaths.push(filePath);
    }
    return ownPaths;
}

// pytest looks into every folder below the root, so each submodule is left out by name.
function listRootCommands(repoRoot: string, submodules: string[], pythonPaths: string[]): string[] {
    let ignoreOptions = "";
    for (const submodule of submodules)
        ignoreOptions += ` --ignore="${relative(repoRoot, submodule)}"`;
    const commands: string[] = [];
    for (const command of findPythonTestCommands(repoRoot, listOwnPaths(repoRoot, repoRoot, submodules, pythonPaths))) {
        const isPytestRun = command.endsWith(" -m pytest");
        commands.push(isPytestRun ? `${command}${ignoreOptions}` : command);
    }
    return commands;
}

function removeTestedNames(names: string[], testedNames: string[]): string[] {
    const untestedNames: string[] = [];
    for (const name of names) {
        const isTested = testedNames.includes(name);
        if (!isTested)
            untestedNames.push(name);
    }
    return untestedNames;
}

export function listProjectPythonTests(repoRoot: string, pythonPaths: string[], submodulesWithoutTestCommand: string[]): ProjectPythonTests {
    const submodules = listSubmodules(repoRoot);
    const pythonTestCommands = listRootCommands(repoRoot, submodules, pythonPaths);
    const testedNames: string[] = [];
    for (const folder of listChangedSubmodules(repoRoot)) {
        const commands = findPythonTestCommands(folder, listOwnPaths(folder, repoRoot, submodules, pythonPaths));
        pythonTestCommands.push(...commands);
        const hasCommand = commands.length > 0;
        if (hasCommand)
            testedNames.push(relative(repoRoot, folder));
    }
    return { pythonTestCommands, submodulesWithoutTestCommand: removeTestedNames(submodulesWithoutTestCommand, testedNames) };
}
