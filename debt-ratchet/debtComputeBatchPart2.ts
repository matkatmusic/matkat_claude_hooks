import { readFileSync } from "node:fs";
// import type { FileDebt } from "./debtCompute.ts";
import { computeDebt, type FileDebt } from "./debtCompute.ts";
import { EslintFileResult, isTestFileMissing, existsTestFile, listRealFilePaths, listRepoRoots, readFileTextsInRepos, readEslintResultsAfterFix } from "./debtComputeBatch.ts";
import { isPythonFile } from "./debtPython.ts";

function computeDebtForRealFile(filePath: string, realFilePath: string, repoRoot: string | undefined, beforeFix: string, eslintResult: EslintFileResult | undefined): FileDebt | undefined {
    if (repoRoot === undefined)
        return undefined;
    const afterFix = readFileSync(realFilePath, "utf8");
    const lines = eslintResult?.lines ?? [];
    const lineCount = afterFix.trimEnd().split("\n").length;
    const missingTest = isTestFileMissing(realFilePath, existsTestFile(realFilePath, repoRoot));
    const current = lines.length + (missingTest ? 1 : 0);
    const misnamedFunctionNames = eslintResult?.misnamedFunctionNames ?? [];
    const eslintMessages = eslintResult?.eslintMessages ?? [];
    return { file: filePath, current, lines, reformatted: beforeFix !== afterFix, lineCount, missingTest, misnamedFunctionNames, eslintMessages };
}

// Same result as computeDebt, but one --fix run and one json run per repo root.
export function computeDebtForFiles(filePaths: string[], shouldFix = true): (FileDebt | undefined)[] {
    const realFilePaths = listRealFilePaths(filePaths);
    const repoRoots = listRepoRoots(realFilePaths);
    const beforeFixByFile = readFileTextsInRepos(realFilePaths, repoRoots);
    const resultsByFile = readEslintResultsAfterFix(realFilePaths, repoRoots, shouldFix);
    const debts: (FileDebt | undefined)[] = [];
    for (let i = 0; i < filePaths.length; i++) {
        const isPython = isPythonFile(realFilePaths[i]);
        // ponytail: one ruff and checker run per .py file; batch them if a scan is too slow.
        if (isPython)
            debts.push(computeDebt(filePaths[i], shouldFix));
        else
            debts.push(computeDebtForRealFile(filePaths[i], realFilePaths[i], repoRoots[i], beforeFixByFile[realFilePaths[i]], resultsByFile[realFilePaths[i]]));
    }
    return debts;
}
