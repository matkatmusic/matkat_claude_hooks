// A test name that another test file has: only a look at every test file finds it.
import { addSameNameDebts } from "../../debt-ratchet/debtRatchetSameName.ts";
import { listFilesToScan } from "../../debt-ratchet/debtRatchetReportScan.ts";
import { isPythonTestFile } from "../../debt-ratchet/debtPythonTestFile.ts";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import type { FileDebt } from "../../debt-ratchet/debtCompute.ts";
import type { EslintMessage } from "../../debt-ratchet/debtEslint.ts";
import { readGitLines } from "./repoFiles.ts";

// The scan starts at the top project, also for a file of a submodule.
export function readProjectRoot(repoRoot: string): string {
    let projectRoot = repoRoot;
    let parents = readGitLines(projectRoot, ["rev-parse", "--show-superproject-working-tree"]);
    while (parents.length > 0) {
        projectRoot = parents[0];
        parents = readGitLines(projectRoot, ["rev-parse", "--show-superproject-working-tree"]);
    }
    return projectRoot;
}

// function listPythonTestFiles(projectRoot: string): string[] {
//     const testFiles: string[] = [];
//     for (const file of listFilesToScan(projectRoot)) {
//         const isTestFile = isPythonTestFile(file);
//         if (isTestFile)
//             testFiles.push(file);
//     }
//     return testFiles;
// }

function isTypeScriptTestFile(file: string): boolean {
    const isTestSuffixFile = file.endsWith(".test.ts");
    const isSpecSuffixFile = file.endsWith(".spec.ts");
    return isTestSuffixFile || isSpecSuffixFile;
}

function isTestFileOfSomeKind(file: string): boolean {
    const isPython = isPythonFile(file);
    if (isPython)
        return isPythonTestFile(file);
    return isTypeScriptTestFile(file);
}

// Only the test files of the same language share test names.
function listTestFilesOfKind(projectRoot: string, isPythonKind: boolean): string[] {
    const testFiles: string[] = [];
    for (const file of listFilesToScan(projectRoot)) {
        const isSameKind = isPythonFile(file) === isPythonKind;
        if (!isSameKind)
            continue;
        const isTestFile = isTestFileOfSomeKind(file);
        if (isTestFile)
            testFiles.push(file);
    }
    return testFiles;
}

export function listSameNameMessages(realFilePath: string, repoRoot: string): EslintMessage[] {
    const isTestFile = isTestFileOfSomeKind(realFilePath);
    if (!isTestFile)
        return [];
    const projectRoot = readProjectRoot(repoRoot);
    const files = listTestFilesOfKind(projectRoot, isPythonFile(realFilePath));
    const debts: FileDebt[] = [];
    for (const file of files)
        debts.push({ file, current: 0, lines: [], eslintMessages: [] } as unknown as FileDebt);
    addSameNameDebts(projectRoot, files, debts);
    const index = files.indexOf(realFilePath);
    return index < 0 ? [] : debts[index].eslintMessages!;
}
