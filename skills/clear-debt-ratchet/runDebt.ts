// The debt of the project as lines per debt kind, for the sketch questions.
import { createHash } from "node:crypto";
import { listDebtLines, listDebtMessages } from "./debtLines.ts";
import { DebtKind, getDebtKindOfMessage } from "./debtKinds.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import type { LoadFailure } from "./parseModTestOutput.ts";
import type { TypeCheckError } from "./typeChecks.ts";

export type RunDebt = Record<DebtKind, string[]>;

export function createEmptyDebt(): RunDebt {
    const debt = {} as RunDebt;
    for (const kind of Object.values(DebtKind))
        debt[kind] = [];
    return debt;
}

// Long comments and a missing test have no rule message, so they are other debt.
function addLogDebt(debt: RunDebt, log: DebtLog): void {
    for (const debtLine of listDebtMessages(listDebtLines(log))) {
        const message = debtLine.slice(debtLine.indexOf(": ") + 2);
        debt[getDebtKindOfMessage(message)].push(debtLine);
    }
}

function containsLineOfFile(debtLines: string[], filePath: string): boolean {
    for (const debtLine of debtLines) {
        const isLineOfFile = debtLine.startsWith(`${filePath}: `);
        if (isLineOfFile)
            return true;
    }
    return false;
}

// The name layer also puts a message in the details: that file counts one time.
function addBadFileNames(debt: RunDebt, log: DebtLog): void {
    for (const filePath of Object.keys(log.files)) {
        const hasNameLine = containsLineOfFile(debt.fileName, filePath);
        if (hasNameLine)
            continue;
        debt.fileName.push(`${filePath}: bad file name`);
    }
}

// An error text of a load failure holds temporary paths, so it is not in the line.
function addCheckDebt(debt: RunDebt, typeErrors: TypeCheckError[], loadFailures: LoadFailure[]): void {
    for (const typeError of typeErrors)
        debt.typeError.push(`${typeError.filePath}: ${typeError.code}: ${typeError.message}`);
    for (const loadFailure of loadFailures)
        debt.typeError.push(`${loadFailure.filePath}: crashes at load`);
}

export function buildRunDebt(log: DebtLog, splitFiles: string[], typeErrors: TypeCheckError[], loadFailures: LoadFailure[], lossLines: { filePath: string; line: string }[]): RunDebt {
    const debt = createEmptyDebt();
    addLogDebt(debt, log);
    if (log.isFileNameLayer)
        addBadFileNames(debt, log);
    for (const filePath of splitFiles)
        debt.longFile.push(`${filePath}: longer than the limit, ${log.details[filePath].lineCount} lines`);
    addCheckDebt(debt, typeErrors, loadFailures);
    for (const lossLine of lossLines)
        debt.other.push(lossLine.line);
    return debt;
}

export function listLongFileLines(log: DebtLog, longFiles: string[], maxFileLines: number): string[] {
    const lines: string[] = [];
    for (const filePath of longFiles)
        lines.push(`${filePath}: ${log.details[filePath].lineCount} lines, the limit is ${maxFileLines}`);
    return lines;
}

export function isDebtPresent(debt: RunDebt): boolean {
    const debtLines = Object.values(debt).flat();
    return debtLines.length > 0;
}

export function formatDebtKey(debt: RunDebt): string {
    const debtLines = Object.values(debt).flat();
    debtLines.sort();
    const hash = createHash("sha256");
    hash.update(debtLines.join("\n"));
    return hash.digest("hex");
}
