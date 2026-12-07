// Computes the facts of one fix prompt and writes them as the prompt text.
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { ESLINT_LINE_END, listTestFileCandidates, type EslintMessage } from "../../debt-ratchet/debtCompute.ts";
import { BlockReason, type SourceFacts, type UntestableFunction } from "./sourceFacts.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { readWordLimit } from "../../comment-length-limiter/reflowComments.ts";

export interface LongLine {
    line: number;
    text: string;
}

export interface FixFacts {
    sourcePath: string;
    testPath: string | undefined;
    isNewTestFile: boolean;
    eslintMessages: (EslintMessage & LongLine)[];
    verbs: string[];
    exportedNames: string[];
    hasArrayCallMessage: boolean;
    longLines: LongLine[];
    hasImportWork: boolean;
    functionsToTest: string[];
    untestable: UntestableFunction[];
}

interface EslintRules {
    FUNCTION_VERBS: string[];
    TOP_LEVEL_CODE_MESSAGE: string;
}

function loadEslintRules(): EslintRules {
    return require("../../debt-ratchet/eslint.config.js");
}

function containsMessage(eslintMessages: EslintMessage[], start: string): boolean {
    let isFound = false;
    for (const eslintMessage of eslintMessages) {
        const hasStart = eslintMessage.message.startsWith(start);
        if (hasStart)
            isFound = true;
    }
    return isFound;
}

function readLine(sourcePath: string, lines: string[], line: number): string {
    const text = lines[line - 1];
    const isPastEnd = text === undefined;
    if (isPastEnd)
        throw new Error(`${sourcePath} has no line ${line}. Run debtRatchetReport.ts again.`);
    return text.trim();
}

function readLongLines(sourcePath: string, lineNumbers: number[]): LongLine[] {
    const lines = readFileSync(sourcePath, "utf8").split(/\r\n|\r|\n/);
    const longLines: LongLine[] = [];
    for (const line of lineNumbers)
        longLines.push({ line, text: readLine(sourcePath, lines, line) });
    return longLines;
}

function readEslintLines(sourcePath: string, eslintMessages: EslintMessage[]): (EslintMessage & LongLine)[] {
    const maxTextLength = 120;
    const lines = readFileSync(sourcePath, "utf8").split(ESLINT_LINE_END);
    const eslintLines: (EslintMessage & LongLine)[] = [];
    for (const entry of eslintMessages) {
        const text = readLine(sourcePath, lines, entry.line).slice(0, maxTextLength);
        eslintLines.push({ ...entry, text });
    }
    return eslintLines;
}

function isRunByPluginTest(packageFolder: string, sourcePath: string): boolean {
    const packagePath = `${packageFolder}/package.json`;
    const hasPackage = existsSync(packagePath);
    if (!hasPackage)
        return false;
    const scripts: Record<string, string> = JSON.parse(readFileSync(packagePath, "utf8")).scripts ?? {};
    const commands = Object.values(scripts).join("\n");
    let isCovered = false;
    for (const match of commands.matchAll(/claude plugin test ([^\s&|;]+)/g)) {
        const isInside = sourcePath.startsWith(`${resolve(packageFolder, match[1])}/`);
        if (isInside)
            isCovered = true;
    }
    return isCovered;
}

function getNewTestPath(sourcePath: string, projectTop: string): string {
    const stem = `${dirname(sourcePath)}/${basename(sourcePath, ".ts")}`;
    let folder = dirname(sourcePath);
    while (true) {
        const isPluginTested = isRunByPluginTest(folder, sourcePath);
        if (isPluginTested)
            return `${stem}.spec.ts`;
        const isLastFolder = folder === projectTop || folder === dirname(folder);
        if (isLastFolder)
            return `${stem}.test.ts`;
        folder = dirname(folder);
    }
}

// The same root that debtCompute uses: a file in a submodule has the submodule root.
function readFileRepoRoot(sourcePath: string): string {
    const gitRoot = spawnSync("git", ["-C", dirname(sourcePath), "rev-parse", "--show-toplevel"], { encoding: "utf8" });
    const isInsideRepo = gitRoot.status === 0;
    if (!isInsideRepo)
        throw new Error(`${sourcePath} is not inside a git repo: ${gitRoot.stderr}`);
    return gitRoot.stdout.trim();
}

function findExistingTestPath(sourcePath: string): string | undefined {
    const isTsFile = sourcePath.endsWith(".ts");
    if (!isTsFile)
        return undefined;
    for (const candidate of listTestFileCandidates(sourcePath, readFileRepoRoot(sourcePath))) {
        const candidateExists = existsSync(candidate);
        if (candidateExists)
            return candidate;
    }
    return undefined;
}

function listFunctionsToTest(sourceFacts: SourceFacts): string[] {
    const blockedNames = new Set<string>();
    for (const entry of sourceFacts.untestable)
        blockedNames.add(entry.functionName);
    const functionsToTest: string[] = [];
    for (const name of sourceFacts.exportedNames) {
        const isBlocked = blockedNames.has(name);
        if (!isBlocked)
            functionsToTest.push(name);
    }
    return functionsToTest;
}

function listEslintMessagesOfDetail(sourcePath: string, detail: DebtLog["details"][string]): EslintMessage[] {
    const eslintMessages = detail.eslintMessages;
    const isOldLog = eslintMessages === undefined;
    if (isOldLog)
        throw new Error(`The debt log has no eslintMessages for ${sourcePath}. Run debtRatchetReport.ts again.`);
    return eslintMessages;
}

export function collectFixFacts(sourcePath: string, projectTop: string, detail: DebtLog["details"][string], sourceFacts: SourceFacts | undefined): FixFacts {
    const rules = loadEslintRules();
    const eslintMessages = listEslintMessagesOfDetail(sourcePath, detail);
    const facts = sourceFacts ?? { exportedNames: [], untestable: [], hasBlockedInitializer: false };
    const hasVerbMessage = containsMessage(eslintMessages, "Function names need a verb");
    const hasTopLevelMessage = containsMessage(eslintMessages, rules.TOP_LEVEL_CODE_MESSAGE);
    const hasImportWork = hasTopLevelMessage || facts.hasBlockedInitializer;
    const writesTests = detail.missingTest && !hasImportWork;
    return {
        sourcePath,
        testPath: detail.missingTest ? getNewTestPath(sourcePath, projectTop) : findExistingTestPath(sourcePath),
        isNewTestFile: detail.missingTest,
        eslintMessages: readEslintLines(sourcePath, eslintMessages),
        verbs: hasVerbMessage ? rules.FUNCTION_VERBS : [],
        exportedNames: hasVerbMessage ? facts.exportedNames : [],
        hasArrayCallMessage: containsMessage(eslintMessages, "Use a for loop"),
        longLines: readLongLines(sourcePath, detail.longCommentLines),
        hasImportWork,
        functionsToTest: writesTests ? listFunctionsToTest(facts) : [],
        untestable: writesTests ? facts.untestable : [],
    };
}

function formatEslintSection(facts: FixFacts): string[] {
    const hasMessages = facts.eslintMessages.length > 0;
    if (!hasMessages)
        return [];
    const lines = ["", "## eslint messages", "Fix each one. This is the full list. Run no eslint."];
    lines.push("The line and column numbers are from before your first edit. Find each place by its line text.");
    for (const entry of facts.eslintMessages)
        lines.push(`- line ${entry.line}, column ${entry.column}: ${entry.message}`, `    line text: ${entry.text}`);
    return lines;
}

function formatRenameSection(facts: FixFacts): string[] {
    const hasVerbs = facts.verbs.length > 0;
    if (!hasVerbs)
        return [];
    const lines = ["", "## Function names", `A function name starts with one of these verbs: ${facts.verbs.join(", ")}`];
    const hasExportedNames = facts.exportedNames.length > 0;
    if (hasExportedNames)
        lines.push(`These functions are exported. Do not rename them: ${facts.exportedNames.join(", ")}`);
    return lines;
}

function formatLoopSection(facts: FixFacts): string[] {
    if (!facts.hasArrayCallMessage)
        return [];
    return ["", "## Loops", "Rewrite array calls as a `for()` loop with named booleans."];
}

function formatLongLineSection(facts: FixFacts): string[] {
    const hasLongLines = facts.longLines.length > 0;
    if (!hasLongLines)
        return [];
    // const lines = ["", "## Long comment lines", "Rewrite the following lines. Make each line shorter than 20 words."];
    const lines = ["", "## Long comment lines", `Rewrite the comments below to under ${readWordLimit()} words, keeping each on one line.`];
    for (const entry of facts.longLines)
        lines.push(`- line ${entry.line}: ${entry.text}`);
    return lines;
}

function formatUntestableBlock(untestable: UntestableFunction[]): string[] {
    const hasUntestable = untestable.length > 0;
    if (!hasUntestable)
        return [];
    const lines = ["Put this comment block at the top of the test file:", "```"];
    for (const reason of Object.values(BlockReason)) {
        const names: string[] = [];
        for (const entry of untestable) {
            const hasReason = entry.reason === reason;
            if (hasReason)
                names.push(`// - ${entry.functionName}`);
        }
        const hasNames = names.length > 0;
        if (hasNames)
            lines.push(`// No test, because the function ${reason}:`, ...names);
    }
    lines.push("```");
    return lines;
}

function formatTestRules(functionsToTest: string[]): string[] {
    const lines = ["Functions to test:"];
    for (const name of functionsToTest)
        lines.push(`- ${name}`);
    lines.push(
        "For each function that needs to have a test written for it:",
        "- Read the function body before you think of what to test, so you can test for an expected value.",
        "- Test one behavior only per test function.",
        "- Write many small tests, do not write one large test.",
        "- Write one plain-language comment for each step in the test body.",
        "- Call the real function being tested in the test body.",
        "- Assert on a real value that the function returns or writes.",
        "- Assert on boundary value inputs and edge-case inputs to ensure expected behavior.",
        "- Do not assert on prompt wording or message wording.",
        "Do not change the source file to make it testable.",
    );
    return lines;
}

function formatNewTestSection(facts: FixFacts): string[] {
    if (!facts.isNewTestFile)
        return [];
    const lines = ["", "## New test file", `Write the test file ${facts.testPath}`];
    if (facts.hasImportWork) {
        lines.push("No test imports the source file, because it does work on import. Write only one comment line in the test file that says so.");
        return lines;
    }
    lines.push(...formatUntestableBlock(facts.untestable));
    const hasFunctionsToTest = facts.functionsToTest.length > 0;
    if (hasFunctionsToTest) {
        lines.push(...formatTestRules(facts.functionsToTest));
        return lines;
    }
    lines.push("There is no function to test. Write only comment lines. Do not add a placeholder test.");
    return lines;
}

export function formatFixPrompt(facts: FixFacts): string {
    const lines = [`Fix the style debt of one file: ${facts.sourcePath}`, "", "Edit only these files:", `- ${facts.sourcePath}`];
    const hasTestPath = facts.testPath !== undefined;
    if (hasTestPath)
        lines.push(`- ${facts.testPath}`);
    lines.push(
        ...formatEslintSection(facts),
        ...formatRenameSection(facts),
        ...formatLoopSection(facts),
        ...formatLongLineSection(facts),
        ...formatNewTestSection(facts),
        "",
        "Do not run tests.",
        "Do not commit and do not stage.",
    );
    return `${lines.join("\n")}\n`;
}
