// The four phases of /clear-debt-ratchet in their order. A lap works on the first phase that has debt.
/* Out of use: S_TURN_OFF_OLD. Only listTestFileMessages below stays live.
import { listDebtLines } from "./debtLines.ts";
import type { LapFacts } from "./lapAction.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

// The value of each phase is its command word.
export enum DebtPhase {
    TestForm = "tests",
    Split = "split",
    Names = "names",
    Rest = "rest",
}
*/

// The rules of the debt-ratchet that make test file form debt.
export function listTestFileMessages(): string[] {
    const { TEST_FILE_FORM_MESSAGE, TEST_BODY_MESSAGE } = require("../../debt-ratchet/eslint.config.js");
    // A copy of DebtMessage.TestFileContent in debt-ratchet/pythonSource.py.
    const pythonTestFileMessage = "A test file holds only imports and test_ functions. Write code that one test uses inside that test_ function. Move only code that two or more tests share to a helper file whose first line is # test-helpers.";
    // return [TEST_FILE_FORM_MESSAGE, TEST_BODY_MESSAGE];
    return [TEST_FILE_FORM_MESSAGE, TEST_BODY_MESSAGE, pythonTestFileMessage];
}

/* Out of use: S_TURN_OFF_OLD.
export function listTestFormLines(log: DebtLog): string[] {
    const formLines: string[] = [];
    const messages = listTestFileMessages();
    for (const debtLine of listDebtLines(log)) {
        for (const message of messages) {
            const isFormLine = debtLine.endsWith(`: ${message}`);
            if (isFormLine)
                formLines.push(debtLine);
        }
    }
    return formLines;
}

export function listTestFormFiles(log: DebtLog): string[] {
    const filePaths = new Set<string>();
    for (const formLine of listTestFormLines(log))
        filePaths.add(formLine.split(":")[0]);
    return [...filePaths];
}

export function parsePhaseWord(word: string): DebtPhase {
    const phases: string[] = Object.values(DebtPhase);
    const isPhaseWord = phases.includes(word);
    if (!isPhaseWord)
        throw new Error(`Unknown phase word: ${word}. Use tests, split, names or rest, or give the max number of helpers.`);
    return word as DebtPhase;
}

// Long files that the loop gave up on are not in untriedSplitFiles, so they block no phase.
export function selectDebtPhase(facts: LapFacts, untriedSplitFiles: string[]): DebtPhase | undefined {
    const hasTestFormDebt = facts.testFormLines.length > 0;
    if (hasTestFormDebt)
        return DebtPhase.TestForm;
    const hasSplitDebt = untriedSplitFiles.length > 0;
    if (hasSplitDebt)
        return DebtPhase.Split;
    if (facts.hasRenames)
        return DebtPhase.Names;
    return facts.hasRestWork ? DebtPhase.Rest : undefined;
}

// The debt lines that a lap of the phase must change.
export function listPhaseLines(phase: DebtPhase | undefined, facts: LapFacts): string[] {
    if (phase === DebtPhase.TestForm)
        return facts.testFormLines;
    if (phase === DebtPhase.Names)
        return facts.renameLines;
    return facts.debtLines;
}

export function formatNoProgressReason(phase: DebtPhase, phaseLines: string[]): string {
    const filePaths = new Set<string>();
    for (const phaseLine of phaseLines)
        filePaths.add(phaseLine.split(":")[0]);
    return `the ${phase} phase made no progress: ${[...filePaths].join(", ")}`;
}

function formatEarlierDebt(phase: DebtPhase, facts: LapFacts, untriedSplitFiles: string[]): string {
    if (phase === DebtPhase.TestForm)
        return `${facts.testFormLines.length} lines of test file form debt`;
    if (phase === DebtPhase.Split)
        return `${untriedSplitFiles.length} files that are too long`;
    return `${facts.renameLines.length} bad names of exported functions`;
}

export function isEarlierPhase(phase: DebtPhase, otherPhase: DebtPhase): boolean {
    const order = Object.values(DebtPhase);
    return order.indexOf(phase) < order.indexOf(otherPhase);
}

export function formatEarlierPhaseReason(phase: DebtPhase, facts: LapFacts, untriedSplitFiles: string[]): string {
    return `run /clear-debt-ratchet ${phase} first to clear ${formatEarlierDebt(phase, facts, untriedSplitFiles)}`;
}
*/
