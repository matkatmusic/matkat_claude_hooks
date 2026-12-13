import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname } from "node:path";
import { spawnSync } from "node:child_process";
import { getEslintBin, getEslintConfig, countEslintMessages, type EslintMessage } from "./debtEslint.ts";
import { applyRuffFix, countPythonMessages, isPythonFile } from "./debtPython.ts";
import { isPythonTestMissing, listPythonTestFileCandidates } from "./debtPythonTestFile.ts";

export interface DebtLimits { maxFileLines: number; debtTarget: number; fixBatchSize: number; minFileDebt: number }

export interface FileDebt { file: string; current: number; lines: number[]; reformatted: boolean; lineCount: number; missingTest: boolean; misnamedFunctionNames?: string[]; eslintMessages?: EslintMessage[] }

export function buildLedger(files: Record<string, number>): { files: Record<string, number>; total: number } {
    let total = 0;
    const filePaths = Object.keys(files);
    for (let i = 0; i < filePaths.length; i++) {
        total += files[filePaths[i]];
    }
    return { files, total };
}

export function listTestFileCandidates(realFilePath: string, repoRoot: string): string[] {
    const isPython = isPythonFile(realFilePath);
    if (isPython)
        return listPythonTestFileCandidates(realFilePath, repoRoot);
    const dir = dirname(realFilePath);
    const baseName = basename(realFilePath, ".ts");
    return [`${dir}/${baseName}.test.ts`, `${dir}/${baseName}.spec.ts`, `${repoRoot}/tests/${baseName}.test.ts`, `${repoRoot}/tests/test-${baseName}.ts`];
}

function readGitRoot(dir: string): string | undefined {
    const gitRoot = spawnSync("git", ["-C", dir, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
    if (gitRoot.error)
        throw gitRoot.error;
    const isOutsideGitRepo = gitRoot.status !== 0;
    if (isOutsideGitRepo)
        return undefined;
    return gitRoot.stdout.trim();
}

function applyEslintFix(realFilePath: string, repoRoot: string): boolean {
    const beforeFix = readFileSync(realFilePath, "utf8");
    spawnSync(getEslintBin(), ["--config", getEslintConfig(), "--fix", realFilePath], { cwd: repoRoot, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    const afterFix = readFileSync(realFilePath, "utf8");
    return beforeFix !== afterFix;
}

export function countFileLines(realFilePath: string): number {
    const text = readFileSync(realFilePath, "utf8");
    return text.trimEnd().split("\n").length;
}

function existsTestFile(realFilePath: string, repoRoot: string): boolean {
    const testFileCandidates = listTestFileCandidates(realFilePath, repoRoot);
    let hasTestFile = false;
    for (let i = 0; i < testFileCandidates.length; i++) {
        const candidateExists = existsSync(testFileCandidates[i]);
        if (candidateExists)
            hasTestFile = true;
    }
    return hasTestFile;
}

// A file of test helper code says so on its first line, and needs no test file.
export function isTestHelperFile(realFilePath: string): boolean {
    const firstLine = readFileSync(realFilePath, "utf8").split("\n")[0].trimEnd();
    return firstLine === "// test-helpers";
}

function isMissingTest(realFilePath: string, hasTestFile: boolean): boolean {
    const isDeclarationFile = realFilePath.endsWith(".d.ts");
    const isTsFile = realFilePath.endsWith(".ts");
    const isTestSuffixFile = realFilePath.endsWith(".test.ts");
    const isSpecSuffixFile = realFilePath.endsWith(".spec.ts");
    const isHelperFile = isTestHelperFile(realFilePath);
    return isTsFile && !hasTestFile && !isDeclarationFile && !isTestSuffixFile && !isSpecSuffixFile && !isHelperFile;
}

// export function computeDebt(filePath: string): FileDebt | undefined {
export function computeDebt(filePath: string, shouldFix = true): FileDebt | undefined {
    const realFilePath = realpathSync(filePath);
    const repoRoot = readGitRoot(dirname(realFilePath));
    if (repoRoot === undefined)
        return undefined;
    // const reformatted = applyEslintFix(realFilePath, repoRoot);
    // const result = countEslintMessages(["--format", "json", "--no-warn-ignored", realFilePath], repoRoot);
    // const lineCount = countFileLines(realFilePath);
    // const missingTest = isMissingTest(realFilePath, existsTestFile(realFilePath, repoRoot));
    // const isPythonFile = realFilePath.endsWith(".py");
    // const reformatted = isPythonFile ? applyRuffFix(realFilePath, repoRoot) : applyEslintFix(realFilePath, repoRoot);
    // const result = isPythonFile ? countPythonMessages(realFilePath, repoRoot) : countEslintMessages(["--format", "json", "--no-warn-ignored", realFilePath], repoRoot);
    // const missingTest = isPythonFile ? isPythonTestMissing(realFilePath, repoRoot) : isMissingTest(realFilePath, existsTestFile(realFilePath, repoRoot));
    const isPython = isPythonFile(realFilePath);
    const applyFix = isPython ? applyRuffFix : applyEslintFix;
    const reformatted = shouldFix ? applyFix(realFilePath, repoRoot) : false;
    const result = isPython ? countPythonMessages(realFilePath, repoRoot) : countEslintMessages(["--format", "json", "--no-warn-ignored", realFilePath], repoRoot);
    const lineCount = countFileLines(realFilePath);
    const missingTest = isPython ? isPythonTestMissing(realFilePath, repoRoot) : isMissingTest(realFilePath, existsTestFile(realFilePath, repoRoot));
    const current = result.count + (missingTest ? 1 : 0);
    return { file: filePath, current, lines: result.lines, reformatted, lineCount, missingTest, misnamedFunctionNames: result.misnamedFunctionNames, eslintMessages: result.eslintMessages };
}

export function isLongFileWithEnoughDebt(lineCount: number, fileDebt: number, maxFileLines: number, minFileDebt: number): boolean {
    const isOversized = lineCount > maxFileLines;
    if (isOversized) {
        const isFileDebtHigh = fileDebt >= minFileDebt;
        if (isFileDebtHigh)
            return true;
    }
    return false;
}
