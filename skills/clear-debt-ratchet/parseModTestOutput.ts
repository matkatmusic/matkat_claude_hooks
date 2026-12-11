// Reads the load failures from the output of "claude plugin test".
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import ts from "typescript";

export interface LoadFailure {
    filePath: string;
    errorText: string;
}

// Each failure is under the name of its test file. A failed test is no load failure.
export function parseLoadFailures(output: string): LoadFailure[] {
    const failures: LoadFailure[] = [];
    // the runner prints "no hooks module" when it cannot load the module that hooks.json names
    const blockPattern = /^(\S.*\.test\.tsx?):$|^\(fail\) the file did not load\n(.*)$|^claude plugin test: .*?: (no hooks module to load.*)$/gm;
    let testFile = "";
    for (const [, header, errorLine, hooksError] of output.matchAll(blockPattern)) {
        testFile = header ?? testFile;
        // a header line has no error text
        const errorText = (errorLine ?? hooksError)?.trim();
        const filePath = hooksError === undefined ? testFile : "hooks/hooks.json";
        // a test file with each test commented out is no load failure
        const isLoadFailure = errorText?.startsWith("it declares no test()") === false;
        if (isLoadFailure)
            failures.push({ filePath, errorText: errorText as string });
    }
    return failures;
}

function listProbedTexts(failures: LoadFailure[], probedFiles: Map<string, string>): Set<string> {
    const probedTexts = new Set<string>();
    for (const failure of failures) {
        const isProbe = probedFiles.has(failure.filePath);
        if (isProbe)
            probedTexts.add(failure.errorText);
    }
    return probedTexts;
}

// A probed file with an outside import is a script for bun, not a part of the mod.
function removeScriptFailures(failures: LoadFailure[], probedFiles: Map<string, string>): LoadFailure[] {
    const modFailures: LoadFailure[] = [];
    for (const failure of failures) {
        const isProbe = probedFiles.has(failure.filePath);
        const hasOutsideImport = failure.errorText.includes("a hooks module imports its own files by relative path");
        const isScript = isProbe && hasOutsideImport;
        if (!isScript)
            modFailures.push(failure);
    }
    return modFailures;
}

function containsImportOfOne(modFolder: string, filePath: string, otherPaths: Set<string>): boolean {
    for (const { fileName } of ts.preProcessFile(readFileSync(join(modFolder, filePath), "utf8")).importedFiles) {
        const target = join(dirname(filePath), fileName);
        const isListed = otherPaths.has(target) || otherPaths.has(`${target}.ts`);
        if (isListed)
            return true;
    }
    return false;
}

function listFailuresByText(failures: LoadFailure[]): Map<string, LoadFailure[]> {
    const failuresByText = new Map<string, LoadFailure[]>();
    for (const failure of failures) {
        const sameFailures = failuresByText.get(failure.errorText) ?? [];
        failuresByText.set(failure.errorText, [...sameFailures, failure]);
    }
    return failuresByText;
}

function listFilesWithOwnFault(sameFailures: LoadFailure[], modFolder: string): LoadFailure[] {
    const paths = new Set<string>();
    for (const failure of sameFailures)
        paths.add(failure.filePath);
    const ownFailures: LoadFailure[] = [];
    for (const failure of sameFailures) {
        const isPassedOn = containsImportOfOne(modFolder, failure.filePath, paths);
        if (!isPassedOn)
            ownFailures.push(failure);
    }
    return ownFailures;
}

// In files with one error text, a file that imports another of them only passes the fault on.
export function removePassedOnFailures(failures: LoadFailure[], modFolder: string): LoadFailure[] {
    const keptFailures: LoadFailure[] = [];
    for (const sameFailures of listFailuresByText(failures).values()) {
        const ownFailures = listFilesWithOwnFault(sameFailures, modFolder);
        // files that import each other: none of them is more at fault
        keptFailures.push(...(ownFailures.length === 0 ? sameFailures : ownFailures));
    }
    return keptFailures;
}

// A test file that fails with the error of a probed file is not the file to repair.
export function listSourceFailures(failures: LoadFailure[], probedFiles: Map<string, string>): LoadFailure[] {
    const modFailures = removeScriptFailures(failures, probedFiles);
    const probedTexts = listProbedTexts(modFailures, probedFiles);
    const sourceFailures: LoadFailure[] = [];
    for (const { filePath, errorText } of modFailures) {
        const probedFile = probedFiles.get(filePath);
        const isProbe = probedFile !== undefined;
        const isOwnFault = !probedTexts.has(errorText);
        const isReported = isProbe || isOwnFault;
        if (isReported)
            sourceFailures.push({ filePath: probedFile ?? filePath, errorText });
    }
    return sourceFailures;
}
