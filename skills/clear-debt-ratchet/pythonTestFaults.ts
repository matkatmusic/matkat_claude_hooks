// A test file that the test runner cannot run is an error of the lap, as a bad import is for TypeScript.
import { readFileSync } from "node:fs";
import { basename, extname, relative, resolve, sep } from "node:path";
import { listPythonFaults, PythonFaultKind, type CheckedPythonFile, type PythonFault } from "./pythonImportCheck.ts";
import { getRootPython, listOwnPaths, readPythonRunners } from "./pythonRunners.ts";
import { getProjectPython, PythonRunner } from "./pythonTestCommands.ts";
import { listSubmodules } from "./submoduleTests.ts";
import type { TypeCheckError } from "./typeChecks.ts";

// A project module can be off the import path of the check, as in a src folder.
function listProjectNames(repoRoot: string, pythonPaths: string[]): string[] {
    const names = new Set<string>();
    for (const pythonPath of pythonPaths) {
        const parts = relative(repoRoot, resolve(repoRoot, pythonPath)).split(sep);
        for (const part of parts)
            names.add(basename(part, extname(part)));
    }
    return [...names];
}

function listCheckedFiles(filePaths: string[], runner: PythonRunner): CheckedPythonFile[] {
    const files: CheckedPythonFile[] = [];
    for (const path of filePaths) {
        const source = readFileSync(path, "utf8");
        const isTestFile = /^test_.*\.py$/.test(basename(path));
        const isHelperFile = source.startsWith("# test-helpers");
        const isPlainRun = runner !== PythonRunner.Pytest;
        const checksParameters = isTestFile && isPlainRun;
        const isChecked = isTestFile || isHelperFile;
        if (isChecked)
            files.push({ path, source, checksParameters });
    }
    return files;
}

function formatTestFault(repoRoot: string, fault: PythonFault): TypeCheckError {
    const isImport = fault.kind === PythonFaultKind.Import;
    const code = isImport ? "testImport" : "testParameter";
    const detail = isImport
        ? `imports "${fault.name}", which the Python of this project cannot import. Do not use it.`
        : `${fault.name} has a parameter, and the test runner calls a test with no argument. Use no fixture.`;
    // The baseline key has no file, so the message holds the path.
    const message = `${relative(repoRoot, fault.path)}: ${detail}`;
    return { tsconfigPath: repoRoot, filePath: fault.path, line: fault.line, code, message };
}

export function listPythonTestFaults(repoRoot: string, pythonPaths: string[]): TypeCheckError[] {
    const submodules = listSubmodules(repoRoot);
    const projectNames = listProjectNames(repoRoot, pythonPaths);
    const testFaults: TypeCheckError[] = [];
    for (const [folder, runner] of Object.entries(readPythonRunners(repoRoot, pythonPaths))) {
        const files = listCheckedFiles(listOwnPaths(folder, repoRoot, submodules, pythonPaths), runner);
        const hasNoFiles = files.length === 0;
        if (hasNoFiles)
            continue;
        const fallbackPython = folder === repoRoot ? "python3" : getRootPython(repoRoot);
        for (const fault of listPythonFaults(getProjectPython(folder, fallbackPython), folder, files, projectNames))
            testFaults.push(formatTestFault(repoRoot, fault));
    }
    return testFaults;
}
