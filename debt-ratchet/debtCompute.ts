import { existsSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const ESLINT_BIN = resolve(import.meta.dirname, "..", "node_modules", ".bin", "eslint");
const ESLINT_CONFIG = resolve(import.meta.dirname, "eslint.config.js");

export type DebtLimits = { maxFileLines: number; debtTarget: number; fixBatchSize: number; minFileDebt: number };

// export type FileDebt = { file: string; current: number; lines: number[]; reformatted: boolean; lineCount: number; missingTest: boolean };
// export type FileDebt = { file: string; current: number; lines: number[]; reformatted: boolean; lineCount: number; missingTest: boolean; misnamedFunctionNames?: string[] };
export type FileDebt = { file: string; current: number; lines: number[]; reformatted: boolean; lineCount: number; missingTest: boolean; misnamedFunctionNames?: string[]; eslintMessages?: EslintMessage[] };

export interface EslintMessage {
    line: number;
    column: number;
    message: string;
}

type EslintFileResult = { filePath: string; source?: string; messages: { line: number; column: number; endColumn: number; message: string }[] };

// eslint ends a line at each of these, and its columns do not count a byte order mark.
// const ESLINT_LINE_END = /\r\n|\r|\n|\u{2028}|\u{2029}/u;
export const ESLINT_LINE_END = /\r\n|\r|\n|\u{2028}|\u{2029}/u;
const BYTE_ORDER_MARK = /^\u{feff}/u;

function listMisnamedFunctionNames(fileResult: EslintFileResult): string[] {
  const names: string[] = [];
  for (const message of fileResult.messages) {
    const isMisnamedFunction = message.message.startsWith("Function names need a verb");
    if (!isMisnamedFunction)
      continue;
    // The message points at the name, and eslint gives the linted source with each file that has messages.
    const sourceLine = fileResult.source!.replace(BYTE_ORDER_MARK, "").split(ESLINT_LINE_END)[message.line - 1];
    names.push(sourceLine.slice(message.column - 1, message.endColumn - 1));
  }
  return names;
}

function listEslintMessages(fileResult: EslintFileResult): EslintMessage[] {
    const eslintMessages: EslintMessage[] = [];
    for (const message of fileResult.messages)
        eslintMessages.push({ line: message.line, column: message.column, message: message.message });
    return eslintMessages;
}

// function countEslintMessages(args: string[], cwd: string, input?: string): { count: number; lines: number[] } {
// function countEslintMessages(args: string[], cwd: string, input?: string): { count: number; lines: number[]; misnamedFunctionNames: string[] } {
function countEslintMessages(args: string[], cwd: string, input?: string): { count: number; lines: number[]; misnamedFunctionNames: string[]; eslintMessages: EslintMessage[] } {
  const result = spawnSync(ESLINT_BIN, ["--config", ESLINT_CONFIG, ...args], { cwd, encoding: "utf8", input, maxBuffer: 256 * 1024 * 1024 });
  if (result.error)
    throw result.error;
  const report = JSON.parse(result.stdout);
  const lines: number[] = [];
  const misnamedFunctionNames: string[] = [];
  const eslintMessages: EslintMessage[] = [];
  for (let i = 0; i < report.length; i++) {
    const messages = report[i].messages;
    for (let j = 0; j < messages.length; j++) {
      lines.push(messages[j].line);
    }
    misnamedFunctionNames.push(...listMisnamedFunctionNames(report[i]));
    eslintMessages.push(...listEslintMessages(report[i]));
  }
  // return { count: lines.length, lines };
  // return { count: lines.length, lines, misnamedFunctionNames };
  return { count: lines.length, lines, misnamedFunctionNames, eslintMessages };
}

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

export function computeDebt(filePath: string): FileDebt | undefined {
  const realFilePath = realpathSync(filePath);
  const dir = dirname(realFilePath);
  const gitRoot = spawnSync("git", ["-C", dir, "rev-parse", "--show-toplevel"], { encoding: "utf8" });
  if (gitRoot.error)
    throw gitRoot.error;
  const isOutsideGitRepo = gitRoot.status !== 0;
  if (isOutsideGitRepo)
    return undefined;
  const repoRoot = gitRoot.stdout.trim();
  const beforeFix = readFileSync(realFilePath, "utf8");
  spawnSync(ESLINT_BIN, ["--config", ESLINT_CONFIG, "--fix", realFilePath], { cwd: repoRoot, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  const afterFix = readFileSync(realFilePath, "utf8");
  const reformatted = beforeFix !== afterFix;
  const result = countEslintMessages(["--format", "json", "--no-warn-ignored", realFilePath], repoRoot);
  const lineCount = afterFix.trimEnd().split("\n").length;
  // const baseName = basename(realFilePath, ".ts");
  // const testFileCandidates = [`${dir}/${baseName}.test.ts`, `${dir}/${baseName}.spec.ts`, `${repoRoot}/tests/${baseName}.test.ts`, `${repoRoot}/tests/test-${baseName}.ts`];
  const testFileCandidates = listTestFileCandidates(realFilePath, repoRoot);
  let hasTestFile = false;
  for (let i = 0; i < testFileCandidates.length; i++) {
    const candidateExists = existsSync(testFileCandidates[i]);
    if (candidateExists)
      hasTestFile = true;
  }
  const isDeclarationFile = realFilePath.endsWith(".d.ts");
  const isTsFile = realFilePath.endsWith(".ts");
  const isTestSuffixFile = realFilePath.endsWith(".test.ts");
  const isSpecSuffixFile = realFilePath.endsWith(".spec.ts");
  const missingTest = isTsFile && !hasTestFile && !isDeclarationFile && !isTestSuffixFile && !isSpecSuffixFile;
  const current = result.count + (missingTest ? 1 : 0);
  // return { file: filePath, current, lines: result.lines, reformatted, lineCount, missingTest };
  // return { file: filePath, current, lines: result.lines, reformatted, lineCount, missingTest, misnamedFunctionNames: result.misnamedFunctionNames };
  return { file: filePath, current, lines: result.lines, reformatted, lineCount, missingTest, misnamedFunctionNames: result.misnamedFunctionNames, eslintMessages: result.eslintMessages };
}

const MAX_ARGUMENT_BYTES = 200_000;

function listArgumentBatches(filePaths: string[]): string[][] {
  const batches: string[][] = [];
  let batch: string[] = [];
  let batchBytes = 0;
  for (let i = 0; i < filePaths.length; i++) {
    const pathBytes = Buffer.byteLength(filePaths[i]) + 1;
    const hasBatchFiles = batch.length > 0;
    const wouldExceedLimit = batchBytes + pathBytes > MAX_ARGUMENT_BYTES;
    const isBatchFull = hasBatchFiles && wouldExceedLimit;
    if (isBatchFull) {
      batches.push(batch);
      batch = [];
      batchBytes = 0;
    }
    batch.push(filePaths[i]);
    batchBytes += pathBytes;
  }
  const hasLastBatch = batch.length > 0;
  if (hasLastBatch)
    batches.push(batch);
  return batches;
}

// function readEslintLinesByFile(filePaths: string[], repoRoot: string): Record<string, number[]> {
// function readEslintResultsByFile(filePaths: string[], repoRoot: string): Record<string, { lines: number[]; misnamedFunctionNames: string[] }> {
function readEslintResultsByFile(filePaths: string[], repoRoot: string): Record<string, { lines: number[]; misnamedFunctionNames: string[]; eslintMessages: EslintMessage[] }> {
  // const linesByFile: Record<string, number[]> = {};
  // const resultsByFile: Record<string, { lines: number[]; misnamedFunctionNames: string[] }> = {};
  const resultsByFile: Record<string, { lines: number[]; misnamedFunctionNames: string[]; eslintMessages: EslintMessage[] }> = {};
  const batches = listArgumentBatches(filePaths);
  for (let b = 0; b < batches.length; b++) {
    const result = spawnSync(ESLINT_BIN, ["--config", ESLINT_CONFIG, "--format", "json", "--no-warn-ignored", ...batches[b]], { cwd: repoRoot, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
    if (result.error)
      throw result.error;
    const report = JSON.parse(result.stdout);
    for (let i = 0; i < report.length; i++) {
      const lines: number[] = [];
      for (let j = 0; j < report[i].messages.length; j++)
        lines.push(report[i].messages[j].line);
      // linesByFile[report[i].filePath] = lines;
      // resultsByFile[report[i].filePath] = { lines, misnamedFunctionNames: listMisnamedFunctionNames(report[i]) };
      resultsByFile[report[i].filePath] = { lines, misnamedFunctionNames: listMisnamedFunctionNames(report[i]), eslintMessages: listEslintMessages(report[i]) };
    }
  }
  // return linesByFile;
  return resultsByFile;
}

function applyEslintFixToFiles(filePaths: string[], repoRoot: string): void {
  const batches = listArgumentBatches(filePaths);
  for (let b = 0; b < batches.length; b++)
    spawnSync(ESLINT_BIN, ["--config", ESLINT_CONFIG, "--fix", ...batches[b]], { cwd: repoRoot, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

// Same result per file as computeDebt, but one --fix run and one --format json run per repo root for all files.
export function computeDebtForFiles(filePaths: string[]): (FileDebt | undefined)[] {
  const realFilePaths: string[] = [];
  const repoRoots: (string | undefined)[] = [];
  const realFilesByRepoRoot: Record<string, string[]> = {};
  const beforeFixByFile: Record<string, string> = {};
  for (let i = 0; i < filePaths.length; i++) {
    const realFilePath = realpathSync(filePaths[i]);
    const gitRoot = spawnSync("git", ["-C", dirname(realFilePath), "rev-parse", "--show-toplevel"], { encoding: "utf8" });
    if (gitRoot.error)
      throw gitRoot.error;
    realFilePaths.push(realFilePath);
    const isOutsideGitRepo = gitRoot.status !== 0;
    if (isOutsideGitRepo) {
      repoRoots.push(undefined);
      continue;
    }
    const repoRoot = gitRoot.stdout.trim();
    repoRoots.push(repoRoot);
    const isNewRepoRoot = realFilesByRepoRoot[repoRoot] === undefined;
    if (isNewRepoRoot)
      realFilesByRepoRoot[repoRoot] = [];
    realFilesByRepoRoot[repoRoot].push(realFilePath);
    beforeFixByFile[realFilePath] = readFileSync(realFilePath, "utf8");
  }
  const groupRoots = Object.keys(realFilesByRepoRoot);
  for (let g = 0; g < groupRoots.length; g++)
    applyEslintFixToFiles(realFilesByRepoRoot[groupRoots[g]], groupRoots[g]);
  // const linesByFile: Record<string, number[]> = {};
  // const resultsByFile: Record<string, { lines: number[]; misnamedFunctionNames: string[] }> = {};
  const resultsByFile: Record<string, { lines: number[]; misnamedFunctionNames: string[]; eslintMessages: EslintMessage[] }> = {};
  for (let g = 0; g < groupRoots.length; g++)
    // Object.assign(linesByFile, readEslintLinesByFile(realFilesByRepoRoot[groupRoots[g]], groupRoots[g]));
    Object.assign(resultsByFile, readEslintResultsByFile(realFilesByRepoRoot[groupRoots[g]], groupRoots[g]));
  const debts: (FileDebt | undefined)[] = [];
  for (let i = 0; i < filePaths.length; i++) {
    const repoRoot = repoRoots[i];
    if (repoRoot === undefined) {
      debts.push(undefined);
      continue;
    }
    const realFilePath = realFilePaths[i];
    // const dir = dirname(realFilePath);
    const afterFix = readFileSync(realFilePath, "utf8");
    const reformatted = beforeFixByFile[realFilePath] !== afterFix;
    // const lines = linesByFile[realFilePath] ?? [];
    const lines = resultsByFile[realFilePath]?.lines ?? [];
    const misnamedFunctionNames = resultsByFile[realFilePath]?.misnamedFunctionNames ?? [];
    const lineCount = afterFix.trimEnd().split("\n").length;
    // const baseName = basename(realFilePath, ".ts");
    // const testFileCandidates = [`${dir}/${baseName}.test.ts`, `${dir}/${baseName}.spec.ts`, `${repoRoot}/tests/${baseName}.test.ts`, `${repoRoot}/tests/test-${baseName}.ts`];
    const testFileCandidates = listTestFileCandidates(realFilePath, repoRoot);
    let hasTestFile = false;
    for (let t = 0; t < testFileCandidates.length; t++) {
      const candidateExists = existsSync(testFileCandidates[t]);
      if (candidateExists)
        hasTestFile = true;
    }
    const isDeclarationFile = realFilePath.endsWith(".d.ts");
    const isTsFile = realFilePath.endsWith(".ts");
    const isTestSuffixFile = realFilePath.endsWith(".test.ts");
    const isSpecSuffixFile = realFilePath.endsWith(".spec.ts");
    const missingTest = isTsFile && !hasTestFile && !isDeclarationFile && !isTestSuffixFile && !isSpecSuffixFile;
    const current = lines.length + (missingTest ? 1 : 0);
    // debts.push({ file: filePaths[i], current, lines, reformatted, lineCount, missingTest });
    const eslintMessages = resultsByFile[realFilePath]?.eslintMessages ?? [];
    // debts.push({ file: filePaths[i], current, lines, reformatted, lineCount, missingTest, misnamedFunctionNames });
    debts.push({ file: filePaths[i], current, lines, reformatted, lineCount, missingTest, misnamedFunctionNames, eslintMessages });
  }
  return debts;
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

export function blockReason(
  debts: FileDebt[],
  newTotal: number,
  savedTotal: number | undefined,
  reformattedFiles: string[],
  limits: DebtLimits,
): string | undefined {
  const { maxFileLines, debtTarget, fixBatchSize, minFileDebt } = limits;
  const oversizedFiles: string[] = [];
  for (let i = 0; i < debts.length; i++) {
    const shouldFlagOversized = isLongFileWithEnoughDebt(debts[i].lineCount, debts[i].current, maxFileLines, minFileDebt);
    if (shouldFlagOversized)
      oversizedFiles.push(`${debts[i].file} (${debts[i].lineCount} lines)`);
  }
  const hasOversizedFiles = oversizedFiles.length > 0;
  const isFirstSighting = savedTotal === undefined;
  let isDebtHighEnough = false;
  for (let i = 0; i < debts.length; i++) {
    const isFileDebtHigh = debts[i].current >= minFileDebt;
    if (isFileDebtHigh)
      isDebtHighEnough = true;
  }
  const isStyleDebtStuck = isDebtHighEnough && newTotal > debtTarget && (isFirstSighting || newTotal >= savedTotal);
  const shouldBlock = hasOversizedFiles || isStyleDebtStuck;
  if (!shouldBlock)
    return undefined;
  const reasonLines: string[] = [];
  if (hasOversizedFiles)
    reasonLines.push(
      `These files exceed the hard limit of ${maxFileLines} lines: ${oversizedFiles.join(", ")}. Split each one into separate files of ${maxFileLines} lines or fewer. No exceptions.`,
    );
  if (!isStyleDebtStuck)
    return reasonLines.join("\n");
  const target = isFirstSighting ? newTotal : savedTotal;
  const requiredTotal = Math.max(target - fixBatchSize, debtTarget);
  const hasReformattedFiles = reformattedFiles.length > 0;
  if (hasReformattedFiles)
    reasonLines.push(
      `This hook reformatted these files to the house layout: ${reformattedFiles.join(", ")}. Do not revert that reformatting.`,
    );
  reasonLines.push(
    `Style debt is ${newTotal} and must drop to ${requiredTotal} or fewer. Spawn a subagent to fix up to ${fixBatchSize} flagged spots. Rewrite array calls as a \`for()\` loop with named booleans. Rename functions to include a verb from \`FUNCTION_VERBS\` in \`${ESLINT_CONFIG}\`. If you already spawned a subagent that edited the flagged file, relaunch that same subagent with \`SendMessage\`. Then stop again.`,
  );
  const filesWithoutTest: string[] = [];
  for (let i = 0; i < debts.length; i++) {
    if (debts[i].missingTest)
      filesWithoutTest.push(debts[i].file);
  }
  const hasFilesWithoutTest = filesWithoutTest.length > 0;
  if (hasFilesWithoutTest)
    reasonLines.push(`These files have no test file: ${filesWithoutTest.join(", ")}. Write a test file next to each one.`);
  for (let i = 0; i < debts.length; i++) {
    const debt = debts[i];
    const hasFlaggedLines = debt.lines.length > 0;
    if (!hasFlaggedLines)
      continue;
    const sedAddresses: string[] = [];
    for (let j = 0; j < debt.lines.length; j++) {
      sedAddresses.push(`${debt.lines[j]}p`);
    }
    let flaggedLinesEntry = `${debt.file}: lines ${debt.lines.join(",")}  show: nl -ba '${debt.file}' | sed -n '${sedAddresses.join(";")}'`;
    const isHtmlFile = debt.file.endsWith(".html");
    const isCssFile = debt.file.endsWith(".css");
    const needsReasonCommand = isHtmlFile || isCssFile;
    if (needsReasonCommand)
      flaggedLinesEntry += `  why: ${ESLINT_BIN} --config ${ESLINT_CONFIG} '${debt.file}'`;
    reasonLines.push(flaggedLinesEntry);
  }
  return reasonLines.join("\n");
}
