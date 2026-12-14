// Computes the facts of one fix prompt.
import { readFileSync } from "node:fs";
import { getEslintLineEnd, type EslintMessage } from "../../debt-ratchet/debtEslint.ts";
import type { SourceFacts, UntestableFunction } from "./sourceFacts.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { findExistingTestPath, getNewTestPath } from "./findTestPath.ts";
import { getExportFacts, listFlaggedExportedValues, listLocalMessages } from "./exportedValueMessages.ts";
import { listExportedFunctionsToName, splitExportedNames, type RenameEntry } from "./exportedFunctionsToName.ts";
import { getDebtCheckCommand, listCheckPaths } from "./formatDebtCheck.ts";

export interface LongLine {
    line: number;
    text: string;
}

export interface FixFacts {
    sourcePath: string;
    testPath: string | undefined;
    checkCommand: string;
    isNewTestFile: boolean;
    eslintMessages: (EslintMessage & LongLine)[];
    verbs: string[];
    exportedNames: string[];
    hasArrayCallMessage: boolean;
    longLines: LongLine[];
    hasImportWork: boolean;
    functionsToTest: string[];
    untestable: UntestableFunction[];
    exportedValueNames: string[];
    exportedFunctionsToName: string[];
    flaggedExportedValueNames: string[];
    kind?: import("./debtKinds.ts").DebtKind;
}

interface EslintRules {
    FUNCTION_VERBS: string[];
    TOP_LEVEL_CODE_MESSAGE: string;
}

export function loadEslintRules(): EslintRules {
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
    const lines = readFileSync(sourcePath, "utf8").split(getEslintLineEnd());
    const eslintLines: (EslintMessage & LongLine)[] = [];
    for (const entry of eslintMessages) {
        const text = readLine(sourcePath, lines, entry.line).slice(0, maxTextLength);
        eslintLines.push({ ...entry, text });
    }
    return eslintLines;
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

function getFileFacts(sourcePath: string, projectTop: string, detail: DebtLog["details"][string], eslintMessages: EslintMessage[], kind: FixFacts["kind"]): Pick<FixFacts,"sourcePath" | "testPath" | "checkCommand" | "isNewTestFile" | "eslintMessages" | "hasArrayCallMessage" | "longLines"> {
    const testPath = detail.missingTest ? getNewTestPath(sourcePath, projectTop) : findExistingTestPath(sourcePath);
    return {
        sourcePath,
        testPath,
        // checkCommand: getDebtCheckCommand(testPath === undefined ? [sourcePath] : [sourcePath, testPath]),
        checkCommand: getDebtCheckCommand(listCheckPaths(sourcePath, testPath), kind),
        isNewTestFile: detail.missingTest,
        eslintMessages: readEslintLines(sourcePath, eslintMessages),
        hasArrayCallMessage: containsMessage(eslintMessages, "Use a for loop"),
        longLines: readLongLines(sourcePath, detail.longCommentLines),
    };
}

function getVerbFacts(eslintMessages: EslintMessage[], rules: EslintRules, facts: SourceFacts, keptNames: string[]): Pick<FixFacts, "verbs" | "exportedNames"> {
    const hasVerbMessage = containsMessage(eslintMessages, "Function names need a verb");
    // The getter of a flagged value needs a verb name too.
    const hasFlaggedValue = listFlaggedExportedValues(eslintMessages, facts.exportedValues).length > 0;
    return {
        verbs: hasVerbMessage || hasFlaggedValue ? rules.FUNCTION_VERBS : [],
        exportedNames: hasVerbMessage ? keptNames : [],
    };
}

function getTestFacts(detail: DebtLog["details"][string], facts: SourceFacts, hasImportWork: boolean): Pick<FixFacts, "functionsToTest" | "untestable"> {
    const writesTests = detail.missingTest && !hasImportWork;
    return {
        functionsToTest: writesTests ? listFunctionsToTest(facts) : [],
        untestable: writesTests ? facts.untestable : [],
    };
}

export function collectFixFacts(sourcePath: string, projectTop: string, detail: DebtLog["details"][string], sourceFacts: SourceFacts | undefined, renameEntries: RenameEntry[], kind?: FixFacts["kind"]): FixFacts {
    const rules = loadEslintRules();
    const facts = sourceFacts ?? { exportedNames: [], untestable: [], hasBlockedInitializer: false, exportedValues: [] };
    const eslintMessages = listEslintMessagesOfDetail(sourcePath, detail);
    const topLevelStart = sourcePath.endsWith(".py") ? "Write code inside functions." : rules.TOP_LEVEL_CODE_MESSAGE;
    // A top-level message on an exported value does not count as import work.
    const hasTopLevelMessage = containsMessage(listLocalMessages(eslintMessages, facts.exportedValues), topLevelStart);
    const hasImportWork = hasTopLevelMessage || facts.hasBlockedInitializer;
    // This also checks that each message line is in the file.
    const fileFacts = getFileFacts(sourcePath, projectTop, detail, eslintMessages, kind);
    const { keptNames, namesToPick } = splitExportedNames(sourcePath, facts.exportedNames, eslintMessages, listExportedFunctionsToName(sourcePath, projectTop, renameEntries));
    return {
        ...fileFacts, kind, hasImportWork, ...getVerbFacts(eslintMessages, rules, facts, keptNames),
        ...getTestFacts(detail, facts, hasImportWork),
        ...getExportFacts(eslintMessages, facts.exportedValues, namesToPick),
    };
}
