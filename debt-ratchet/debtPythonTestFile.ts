import { existsSync, readFileSync } from "node:fs";
import { basename, dirname } from "node:path";

export function isPythonTestFile(realFilePath: string): boolean {
    const fileName = basename(realFilePath);
    const hasTestPrefix = fileName.startsWith("test_");
    const isPythonFile = fileName.endsWith(".py");
    return hasTestPrefix && isPythonFile;
}

// The same rule as listFileNameMessages in pythonModuleRules.py.
export function isGoodPythonFileName(fileName: string): boolean {
    const stem = basename(fileName, ".py");
    const allowedNames = JSON.parse(readFileSync(`${import.meta.dirname}/allowedNames.json`, "utf8")).python;
    const isAllowedName = allowedNames.fileNames.includes(stem);
    if (isAllowedName)
        return true;
    const testedName = stem.replace(/^test_/, "");
    const isCamelCase = /^[a-z][a-zA-Z0-9]*$/.test(testedName);
    return isCamelCase;
}

export function listPythonTestFileCandidates(realFilePath: string, repoRoot: string): string[] {
    const folder = dirname(realFilePath);
    const stem = basename(realFilePath, ".py");
    return [`${folder}/test_${stem}.py`, `${repoRoot}/tests/test_${stem}.py`];
}

export function isPythonTestHelperFile(realFilePath: string): boolean {
    const firstLine = readFileSync(realFilePath, "utf8").split("\n")[0].trimEnd();
    return firstLine === "# test-helpers";
}

function isBlankPythonInitFile(realFilePath: string): boolean {
    const isInitFile = basename(realFilePath) === "__init__.py";
    const isBlank = readFileSync(realFilePath, "utf8").trim() === "";
    return isInitFile && isBlank;
}

function existsPythonTestFile(realFilePath: string, repoRoot: string): boolean {
    const testFileCandidates = listPythonTestFileCandidates(realFilePath, repoRoot);
    let hasTestFile = false;
    for (let i = 0; i < testFileCandidates.length; i++) {
        const candidateExists = existsSync(testFileCandidates[i]);
        if (candidateExists)
            hasTestFile = true;
    }
    return hasTestFile;
}

export function isPythonTestMissing(realFilePath: string, repoRoot: string): boolean {
    const isTestFile = isPythonTestFile(realFilePath);
    if (isTestFile)
        return false;
    const isConftest = basename(realFilePath) === "conftest.py";
    if (isConftest)
        return false;
    const isHelperFile = isPythonTestHelperFile(realFilePath);
    if (isHelperFile)
        return false;
    const isBlankInit = isBlankPythonInitFile(realFilePath);
    if (isBlankInit)
        return false;
    return !existsPythonTestFile(realFilePath, repoRoot);
}
