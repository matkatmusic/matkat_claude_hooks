// import { getEslintBin, getEslintConfig } from "./debtEslint.ts";
import { getEslintBin, getEslintConfig, type EslintMessage } from "./debtEslint.ts";
import { isPythonFile } from "./debtPython.ts";
import { isLongFileWithEnoughDebt, type DebtLimits, type FileDebt } from "./debtCompute.ts";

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

function listFilesWithoutTest(debts: FileDebt[]): string[] {
    const filesWithoutTest: string[] = [];
    for (const debt of debts) {
        if (debt.missingTest)
            filesWithoutTest.push(debt.file);
    }
    return filesWithoutTest;
}

function containsPythonFile(files: string[]): boolean {
    let hasPythonFile = false;
    for (const file of files) {
        const isPython = isPythonFile(file);
        if (isPython)
            hasPythonFile = true;
    }
    return hasPythonFile;
}

function listFilesWithoutTestReasonLines(debts: FileDebt[]): string[] {
    const filesWithoutTest = listFilesWithoutTest(debts);
    const hasFilesWithoutTest = filesWithoutTest.length > 0;
    if (!hasFilesWithoutTest)
        return [];
    // return [`These files have no test file: ${filesWithoutTest.join(", ")}. Write a test file next to each one.`];
    const reasonLines = [`These files have no test file: ${filesWithoutTest.join(", ")}. Write a test file next to each one.`];
    const hasPythonFile = containsPythonFile(filesWithoutTest);
    if (hasPythonFile)
        reasonLines.push("A Python test file is test_<name>.py.");
    return reasonLines;
}

function listLineMessageTexts(messages: EslintMessage[]): string[] {
    const lineMessageTexts: string[] = [];
    for (const message of messages)
        lineMessageTexts.push(`line ${message.line}: ${message.message}`);
    return lineMessageTexts;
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
    const isPython = isPythonFile(debt.file);
    if (isPython)
        flaggedLinesEntry += `  why: ${listLineMessageTexts(debt.eslintMessages!).join("; ")}`;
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

function buildRewriteSentences(debts: FileDebt[]): string {
    const typescriptSentence = "Rewrite array calls as a `for()` loop with named booleans.";
    // const pythonSentence = "Rewrite a list comprehension as a `for` loop that appends to a named list. Break a call chain into one call per line, each into a named variable. Give each side of a condition its own named boolean.";
    const pythonSentence = "Rewrite a list comprehension as a `for` loop that appends to a named list.";
    // const pythonSentence = "Rewrite a list comprehension as a `for` loop that appends to a named list. Break a call chain into one call per line, each into a named variable. Put a condition into a named variable before the `if` when it is over 50 characters or holds more than one `and` or `or`; calls in a condition are allowed.";
    const sentences = new Set<string>();
    for (const debt of debts) {
        const hasDebt = debt.current > 0;
        if (!hasDebt)
            continue;
        const isPython = isPythonFile(debt.file);
        sentences.add(isPython ? pythonSentence : typescriptSentence);
    }
    return [...sentences].join(" ");
}

function listStyleDebtReasonLines(debts: FileDebt[], newTotal: number, savedTotal: number | undefined, reformattedFiles: string[], limits: DebtLimits): string[] {
    const isFirstSighting = savedTotal === undefined;
    const target = isFirstSighting ? newTotal : savedTotal;
    const requiredTotal = Math.max(target - limits.fixBatchSize, limits.debtTarget);
    const reasonLines: string[] = [];
    const hasReformattedFiles = reformattedFiles.length > 0;
    if (hasReformattedFiles)
        reasonLines.push(`This hook reformatted these files to the house layout: ${reformattedFiles.join(", ")}. Do not revert that reformatting.`);
    // Before the Python support, the two rewrite words were always "Rewrite array calls as a `for()` loop with named booleans."
    reasonLines.push(`Style debt is ${newTotal} and must drop to ${requiredTotal} or fewer. Spawn a subagent to fix up to ${limits.fixBatchSize} flagged spots. ${buildRewriteSentences(debts)} Rename functions to include a verb from \`FUNCTION_VERBS\` in \`${getEslintConfig()}\`. If you already spawned a subagent that edited the flagged file, relaunch that same subagent with \`SendMessage\`. Then stop again.`);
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
