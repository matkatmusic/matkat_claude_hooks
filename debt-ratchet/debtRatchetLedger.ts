import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { computeDebt, type FileDebt } from "./debtCompute.ts";
import { isPythonTestFile } from "./debtPythonTestFile.ts";

interface SavedLedger {
    files: Record<string, number>;
    total: number | undefined;
}

export function readSavedLedger(ledgerPath: string): SavedLedger {
    const ledgerExists = existsSync(ledgerPath);
    if (!ledgerExists)
        return { files: {}, total: undefined };
    const ledger = JSON.parse(readFileSync(ledgerPath, "utf8"));
    return { files: ledger.files, total: ledger.total };
}

function isSavedFileDueForRemeasure(savedPath: string, measuredFiles: Record<string, number>): boolean {
    const isMeasuredThisTurn = savedPath in measuredFiles;
    const isDotTestFile = savedPath.endsWith(".test.ts");
    const isSpecFile = savedPath.endsWith(".spec.ts");
    const isPythonTest = isPythonTestFile(savedPath);
    // const isTestFile = isDotTestFile || isSpecFile;
    const isTestFile = isDotTestFile || isSpecFile || isPythonTest;
    const isStillThere = existsSync(savedPath);
    return !isMeasuredThisTurn && !isTestFile && isStillThere;
}

function getMeasuredFilesFromDebts(debts: FileDebt[]): Record<string, number> {
    const measuredFiles: Record<string, number> = {};
    for (let i = 0; i < debts.length; i++)
        measuredFiles[debts[i].file] = debts[i].current;
    return measuredFiles;
}

export function measureLedgerFiles(debts: FileDebt[], savedFiles: Record<string, number>): Record<string, number> {
    const measuredFiles = getMeasuredFilesFromDebts(debts);
    const savedFilePaths = Object.keys(savedFiles);
    for (let i = 0; i < savedFilePaths.length; i++) {
        const savedPath = savedFilePaths[i];
        const isDueForRemeasure = isSavedFileDueForRemeasure(savedPath, measuredFiles);
        if (!isDueForRemeasure)
            continue;
        const freshDebt = computeDebt(savedPath);
        if (freshDebt)
            measuredFiles[savedPath] = freshDebt.current;
    }
    return measuredFiles;
}

export function saveLedgerIfNeeded(ledgerPath: string, ledger: { files: Record<string, number>; total: number }): void {
    const hasDebt = ledger.total > 0;
    const ledgerExists = existsSync(ledgerPath);
    const shouldSaveLedger = hasDebt || ledgerExists;
    if (shouldSaveLedger)
        writeFileSync(ledgerPath, JSON.stringify(ledger));
}
