// Lists the old and new path of each file to rename, and checks that the new names are free.
import { existsSync, readdirSync } from "node:fs";
import { basename, dirname } from "node:path";
import { listTestFileCandidates } from "../../debt-ratchet/debtCompute.ts";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { executePythonScript } from "./executePythonScript.ts";
import { isGoodPythonFileName } from "../../debt-ratchet/debtPythonTestFile.ts";
import { RefusedRenameError } from "./refusedRenameError.ts";
import { readRepoRoot } from "./repoFiles.ts";
import { validateNameIsNotPackage } from "./validatePackageName.ts";

function formatLowerCase(capitals: string): string {
    return capitals.toLowerCase();
}

function formatStem(oldStem: string): string {
    const wordPattern = /[a-zA-Z0-9]+/g;
    const leadingCapitals = /^[A-Z]+(?=[A-Z][a-z])|^[A-Z]+/;
    let stem = "";
    for (const [word] of oldStem.matchAll(wordPattern)) {
        const isFirstWord = stem === "";
        if (isFirstWord)
            stem = word.replace(leadingCapitals, formatLowerCase);
        else
            stem += word[0].toUpperCase() + word.slice(1);
    }
    return stem;
}

// The naming rule reads only the text before the first dot.
export function getCamelCaseFileName(fileName: string): string {
    const dotIndex = fileName.indexOf(".");
    const stem = formatStem(fileName.slice(0, dotIndex));
    const goodStemPattern = /^[a-z][a-zA-Z0-9]*$/;
    const isGoodStem = goodStemPattern.test(stem);
    if (!isGoodStem)
        throw new Error(`There is no name that follows the rule for ${fileName}. Rename it by hand.`);
    return `${stem}${fileName.slice(dotIndex)}`;
}

export function getRuleFileName(fileName: string): string {
    const isPythonName = fileName.endsWith(".py");
    if (!isPythonName)
        return getCamelCaseFileName(fileName);
    const isGoodName = isGoodPythonFileName(fileName);
    if (isGoodName)
        return fileName;
    // Old: const isTestName = fileName.startsWith("test_");
    // Old: const testedName = getCamelCaseFileName(fileName.slice("test_".length));
    // Old: return getCamelCaseFileName(fileName);
    // An inner dot becomes "_", so the next letter turns upper case.
    const undottedName = fileName.replace(/(?<=.)\.(?=.*\.py$)/g, "_");
    const isTestName = undottedName.startsWith("test_");
    if (isTestName) {
        const testedName = getCamelCaseFileName(undottedName.slice("test_".length));
        return `test_${testedName}`;
    }
    return getCamelCaseFileName(undottedName);
}

// A listed file and its test files.
export function listFilesToRename(listedPath: string, repoRoots: Map<string, string>): string[] {
    const repoRoot = readRepoRoot(dirname(listedPath), repoRoots);
    const paths = [listedPath];
    // The fourth candidate, tests/test-<name>.ts, can never follow the naming rule.
    const candidates = listTestFileCandidates(listedPath, repoRoot);
    const isPythonListed = isPythonFile(listedPath);
    const candidateCount = isPythonListed ? candidates.length : 3;
    // for (const candidate of listTestFileCandidates(listedPath, repoRoot).slice(0, 3)) {
    for (const candidate of candidates.slice(0, candidateCount)) {
        const candidateExists = existsSync(candidate);
        if (candidateExists)
            paths.push(candidate);
    }
    return paths;
}

export function addRename(renames: Map<string, string>, oldPath: string): void {
    // const newPath = `${dirname(oldPath)}/${getCamelCaseFileName(basename(oldPath))}`;
    const newPath = `${dirname(oldPath)}/${getRuleFileName(basename(oldPath))}`;
    const isNewName = newPath !== oldPath;
    if (isNewName)
        renames.set(oldPath, newPath);
}

export function listRenames(listedPaths: string[]): Map<string, string> {
    const renames = new Map<string, string>();
    const repoRoots = new Map<string, string>();
    for (const listedPath of listedPaths) {
        const listedExists = existsSync(listedPath);
        if (!listedExists)
            throw new Error(`The debt log names a file that does not exist: ${listedPath}. Run debtRatchetReport.ts again.`);
        for (const oldPath of listFilesToRename(listedPath, repoRoots))
            addRename(renames, oldPath);
    }
    return renames;
}

// macOS ignores letter case. The file itself is not a clash when only its letter case changes.
function validateNameIsFree(oldPath: string, newPath: string): void {
    const wantedName = basename(newPath).toLowerCase();
    for (const entry of readdirSync(dirname(newPath))) {
        const isSameName = entry.toLowerCase() === wantedName;
        if (isSameName) {
            const isOtherFile = entry !== basename(oldPath);
            if (isOtherFile)
                // throw new Error(`The new name is already taken: ${newPath}. Nothing is changed.`);
                throw new RefusedRenameError(`The new name is already taken: ${newPath}. Nothing is changed.`);
        }
    }
}

// Python starts only when a new path is a .py file.
function readReservedNames(newPaths: Iterable<string>): string[] {
    for (const newPath of newPaths) {
        const isPythonName = isPythonFile(newPath);
        if (isPythonName)
            return executePythonScript<string[]>(`${import.meta.dirname}/listReservedModuleNames.py`, {});
    }
    return [];
}

function validateNameIsNotReserved(newPath: string, reservedNames: string[]): void {
    const isReservedName = reservedNames.includes(basename(newPath, ".py"));
    if (isReservedName)
        // throw new Error(`The new name is a Python keyword or a standard library name: ${newPath}. Rename it by hand.`);
        throw new RefusedRenameError(`The new name is a Python keyword or a standard library name: ${newPath}. Rename it by hand.`);
}

function validatePythonName(newPath: string, reservedNames: string[]): void {
    validateNameIsNotReserved(newPath, reservedNames);
    validateNameIsNotPackage(newPath);
}

// Runs before any change, so a taken name leaves the repo as it was.
export function validateNewNames(renames: Map<string, string>): void {
    const reservedNames = readReservedNames(renames.values());
    const newPaths = new Set<string>();
    for (const [oldPath, newPath] of renames) {
        const lowerNewPath = newPath.toLowerCase();
        const isUsedTwice = newPaths.has(lowerNewPath);
        if (isUsedTwice)
            // throw new Error(`Two files get the same new name: ${newPath}. Nothing is changed.`);
            throw new RefusedRenameError(`Two files get the same new name: ${newPath}. Nothing is changed.`);
        newPaths.add(lowerNewPath);
        validateNameIsFree(oldPath, newPath);
        const isPythonName = isPythonFile(newPath);
        if (isPythonName)
            validatePythonName(newPath, reservedNames);
    }
}
