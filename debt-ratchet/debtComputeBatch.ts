import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname } from "node:path";
import { spawnSync } from "node:child_process";
import { isTestHelperFile, listTestFileCandidates, type FileDebt } from "./debtCompute.ts";
import { getEslintBin, getEslintConfig, listEslintMessages, listMisnamedFunctionNames, type EslintMessage } from "./debtEslint.ts";

interface EslintFileResult { lines: number[]; misnamedFunctionNames: string[]; eslintMessages: EslintMessage[] }

function listArgumentBatches(filePaths: string[]): string[][] {
    const maxArgumentBytes = 200_000;
    const batches: string[][] = [];
    let batchBytes = 0;
    for (let i = 0; i < filePaths.length; i++) {
        const pathBytes = Buffer.byteLength(filePaths[i]) + 1;
        const needsNewBatch = batches.length === 0 || batchBytes + pathBytes > maxArgumentBytes;
        if (needsNewBatch)
            batches.push([]);
        batchBytes = needsNewBatch ? pathBytes : batchBytes + pathBytes;
        batches[batches.length - 1].push(filePaths[i]);
    }
    return batches;
}

function readEslintResultsForBatch(batch: string[], repoRoot: string): Record<string, EslintFileResult> {
    const resultsByFile: Record<string, EslintFileResult> = {};
    const result = spawnSync(getEslintBin(), ["--config", getEslintConfig(), "--format", "json", "--no-warn-ignored", ...batch], { cwd: repoRoot, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (result.error)
        throw result.error;
    const report = JSON.parse(result.stdout);
    for (let i = 0; i < report.length; i++) {
        const lines: number[] = [];
        for (let j = 0; j < report[i].messages.length; j++)
            lines.push(report[i].messages[j].line);
        // linesByFile[report[i].filePath] = lines; resultsByFile[report[i].filePath] = { lines, misnamedFunctionNames: listMisnamedFunctionNames(report[i]) };
        resultsByFile[report[i].filePath] = { lines, misnamedFunctionNames: listMisnamedFunctionNames(report[i]), eslintMessages: listEslintMessages(report[i]) };
    }
    return resultsByFile;
}

function readEslintResultsByFile(filePaths: string[], repoRoot: string): Record<string, EslintFileResult> {
    const resultsByFile: Record<string, EslintFileResult> = {};
    const batches = listArgumentBatches(filePaths);
    for (let b = 0; b < batches.length; b++)
        Object.assign(resultsByFile, readEslintResultsForBatch(batches[b], repoRoot));
    return resultsByFile;
}

function applyEslintFixToFiles(filePaths: string[], repoRoot: string): void {
    const batches = listArgumentBatches(filePaths);
    for (let b = 0; b < batches.length; b++)
        spawnSync(getEslintBin(), ["--config", getEslintConfig(), "--fix", ...batches[b]], { cwd: repoRoot, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

function listRealFilePaths(filePaths: string[]): string[] {
    const realFilePaths: string[] = [];
    for (let i = 0; i < filePaths.length; i++)
        realFilePaths.push(realpathSync(filePaths[i]));
    return realFilePaths;
}

function listRepoRoots(realFilePaths: string[]): (string | undefined)[] {
    const repoRoots: (string | undefined)[] = [];
    for (let i = 0; i < realFilePaths.length; i++) {
        const gitRoot = spawnSync("git", ["-C", dirname(realFilePaths[i]), "rev-parse", "--show-toplevel"], { encoding: "utf8" });
        if (gitRoot.error)
            throw gitRoot.error;
        const isOutsideGitRepo = gitRoot.status !== 0;
        repoRoots.push(isOutsideGitRepo ? undefined : gitRoot.stdout.trim());
    }
    return repoRoots;
}

function collectFilesByRepoRoot(realFilePaths: string[], repoRoots: (string | undefined)[]): Record<string, string[]> {
    const realFilesByRepoRoot: Record<string, string[]> = {};
    for (let i = 0; i < realFilePaths.length; i++) {
        const repoRoot = repoRoots[i];
        if (repoRoot === undefined)
            continue;
        const isNewRepoRoot = realFilesByRepoRoot[repoRoot] === undefined;
        if (isNewRepoRoot)
            realFilesByRepoRoot[repoRoot] = [];
        realFilesByRepoRoot[repoRoot].push(realFilePaths[i]);
    }
    return realFilesByRepoRoot;
}

function readFileTextsInRepos(realFilePaths: string[], repoRoots: (string | undefined)[]): Record<string, string> {
    const fileTextsByFile: Record<string, string> = {};
    for (let i = 0; i < realFilePaths.length; i++) {
        if (repoRoots[i] === undefined)
            continue;
        fileTextsByFile[realFilePaths[i]] = readFileSync(realFilePaths[i], "utf8");
    }
    return fileTextsByFile;
}

function readEslintResultsAfterFix(realFilePaths: string[], repoRoots: (string | undefined)[], shouldFix: boolean): Record<string, EslintFileResult> {
    const realFilesByRepoRoot = collectFilesByRepoRoot(realFilePaths, repoRoots);
    const groupRoots = Object.keys(realFilesByRepoRoot);
    for (let g = 0; g < groupRoots.length; g++) {
        if (shouldFix)
            applyEslintFixToFiles(realFilesByRepoRoot[groupRoots[g]], groupRoots[g]);
    }
    const resultsByFile: Record<string, EslintFileResult> = {};
    for (let g = 0; g < groupRoots.length; g++)
        Object.assign(resultsByFile, readEslintResultsByFile(realFilesByRepoRoot[groupRoots[g]], groupRoots[g]));
    return resultsByFile;
}

function existsTestFile(realFilePath: string, repoRoot: string): boolean {
    const testFileCandidates = listTestFileCandidates(realFilePath, repoRoot);
    let hasTestFile = false;
    for (let t = 0; t < testFileCandidates.length; t++) {
        const candidateExists = existsSync(testFileCandidates[t]);
        if (candidateExists)
            hasTestFile = true;
    }
    return hasTestFile;
}

function isTestFileMissing(realFilePath: string, hasTestFile: boolean): boolean {
    const isDeclarationFile = realFilePath.endsWith(".d.ts");
    const isTsFile = realFilePath.endsWith(".ts");
    const isTestSuffixFile = realFilePath.endsWith(".test.ts");
    const isSpecSuffixFile = realFilePath.endsWith(".spec.ts");
    const isHelperFile = isTestHelperFile(realFilePath);
    return isTsFile && !hasTestFile && !isDeclarationFile && !isTestSuffixFile && !isSpecSuffixFile && !isHelperFile;
}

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
    for (let i = 0; i < filePaths.length; i++)
        debts.push(computeDebtForRealFile(filePaths[i], realFilePaths[i], repoRoots[i], beforeFixByFile[realFilePaths[i]], resultsByFile[realFilePaths[i]]));
    return debts;
}
