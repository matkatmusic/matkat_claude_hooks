import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname } from "node:path";
import { spawnSync } from "node:child_process";
import { getEslintBin, getEslintConfig, countEslintMessages, type EslintMessage } from "./debtEslint.ts";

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

function countFileLines(realFilePath: string): number {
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

function isMissingTest(realFilePath: string, hasTestFile: boolean): boolean {
    const isDeclarationFile = realFilePath.endsWith(".d.ts");
    const isTsFile = realFilePath.endsWith(".ts");
    const isTestSuffixFile = realFilePath.endsWith(".test.ts");
    const isSpecSuffixFile = realFilePath.endsWith(".spec.ts");
    return isTsFile && !hasTestFile && !isDeclarationFile && !isTestSuffixFile && !isSpecSuffixFile;
}

export function computeDebt(filePath: string): FileDebt | undefined {
    const realFilePath = realpathSync(filePath);
    const repoRoot = readGitRoot(dirname(realFilePath));
    if (repoRoot === undefined)
        return undefined;
    const reformatted = applyEslintFix(realFilePath, repoRoot);
    const result = countEslintMessages(["--format", "json", "--no-warn-ignored", realFilePath], repoRoot);
    const lineCount = countFileLines(realFilePath);
    const missingTest = isMissingTest(realFilePath, existsTestFile(realFilePath, repoRoot));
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

function listOversizedFiles(debts: FileDebt[], limits: DebtLimits): string[] {
    const oversizedFiles: string[] = [];
    for (const debt of debts) {
        const shouldFlagOversized = isLongFileWithEnoughDebt(debt.lineCount, debt.current, limits.maxFileLines, limits.minFileDebt);
        if (shouldFlagOversized)
            oversizedFiles.push(`${debt.file} (${debt.lineCount} lines)`);
    }
    return oversizedFiles;
}

function containsFileWithEnoughDebt(debts: FileDebt[], minFileDebt: number): boolean {
    let isDebtHighEnough = false;
    for (const debt of debts) {
        const isFileDebtHigh = debt.current >= minFileDebt;
        if (isFileDebtHigh)
            isDebtHighEnough = true;
    }
    return isDebtHighEnough;
}

function isStyleDebtStuck(debts: FileDebt[], newTotal: number, savedTotal: number | undefined, limits: DebtLimits): boolean {
    const isFirstSighting = savedTotal === undefined;
    const isDebtHighEnough = containsFileWithEnoughDebt(debts, limits.minFileDebt);
    return isDebtHighEnough && newTotal > limits.debtTarget && (isFirstSighting || newTotal >= savedTotal);
}

function buildOversizedReason(oversizedFiles: string[], maxFileLines: number): string {
    return `These files exceed the hard limit of ${maxFileLines} lines: ${oversizedFiles.join(", ")}. Split each one into separate files of ${maxFileLines} lines or fewer. No exceptions.`;
}

function listFilesWithoutTestReasonLines(debts: FileDebt[]): string[] {
    const filesWithoutTest: string[] = [];
    for (const debt of debts) {
        if (debt.missingTest)
            filesWithoutTest.push(debt.file);
    }
    const hasFilesWithoutTest = filesWithoutTest.length > 0;
    if (!hasFilesWithoutTest)
        return [];
    return [`These files have no test file: ${filesWithoutTest.join(", ")}. Write a test file next to each one.`];
}

function buildFlaggedLinesEntry(debt: FileDebt): string {
    const sedAddresses: string[] = [];
    for (const line of debt.lines)
        sedAddresses.push(`${line}p`);
    let flaggedLinesEntry = `${debt.file}: lines ${debt.lines.join(",")}  show: nl -ba '${debt.file}' | sed -n '${sedAddresses.join(";")}'`;
    const isHtmlFile = debt.file.endsWith(".html");
    const isCssFile = debt.file.endsWith(".css");
    const needsReasonCommand = isHtmlFile || isCssFile;
    if (needsReasonCommand)
        flaggedLinesEntry += `  why: ${getEslintBin()} --config ${getEslintConfig()} '${debt.file}'`;
    return flaggedLinesEntry;
}

function listFlaggedLinesEntries(debts: FileDebt[]): string[] {
    const entries: string[] = [];
    for (const debt of debts) {
        const hasFlaggedLines = debt.lines.length > 0;
        if (!hasFlaggedLines)
            continue;
        entries.push(buildFlaggedLinesEntry(debt));
    }
    return entries;
}

function listStyleDebtReasonLines(debts: FileDebt[], newTotal: number, savedTotal: number | undefined, reformattedFiles: string[], limits: DebtLimits): string[] {
    const isFirstSighting = savedTotal === undefined;
    const target = isFirstSighting ? newTotal : savedTotal;
    const requiredTotal = Math.max(target - limits.fixBatchSize, limits.debtTarget);
    const reasonLines: string[] = [];
    const hasReformattedFiles = reformattedFiles.length > 0;
    if (hasReformattedFiles)
        reasonLines.push(`This hook reformatted these files to the house layout: ${reformattedFiles.join(", ")}. Do not revert that reformatting.`);
    reasonLines.push(`Style debt is ${newTotal} and must drop to ${requiredTotal} or fewer. Spawn a subagent to fix up to ${limits.fixBatchSize} flagged spots. Rewrite array calls as a \`for()\` loop with named booleans. Rename functions to include a verb from \`FUNCTION_VERBS\` in \`${getEslintConfig()}\`. If you already spawned a subagent that edited the flagged file, relaunch that same subagent with \`SendMessage\`. Then stop again.`);
    reasonLines.push(...listFilesWithoutTestReasonLines(debts));
    reasonLines.push(...listFlaggedLinesEntries(debts));
    return reasonLines;
}

export function blockReason(debts: FileDebt[], newTotal: number, savedTotal: number | undefined, reformattedFiles: string[], limits: DebtLimits): string | undefined {
    const oversizedFiles = listOversizedFiles(debts, limits);
    const hasOversizedFiles = oversizedFiles.length > 0;
    const isStuck = isStyleDebtStuck(debts, newTotal, savedTotal, limits);
    const shouldBlock = hasOversizedFiles || isStuck;
    if (!shouldBlock)
        return undefined;
    const reasonLines: string[] = [];
    if (hasOversizedFiles)
        reasonLines.push(buildOversizedReason(oversizedFiles, limits.maxFileLines));
    if (isStuck)
        reasonLines.push(...listStyleDebtReasonLines(debts, newTotal, savedTotal, reformattedFiles, limits));
    return reasonLines.join("\n");
}
