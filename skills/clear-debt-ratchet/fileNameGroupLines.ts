// The "name group:" lines that renameDebtFiles.ts prints for files that share a new name.
import type { DebtLog } from "./orderDebtFixes.ts";

export interface FileNameGroupLine {
    newPaths: string[];
    listedPaths: string[];
}

export function listFileNameGroups(output: string): FileNameGroupLine[] {
    const groupPrefix = "name group: ";
    const groups: FileNameGroupLine[] = [];
    for (const line of output.split("\n")) {
        const isGroupLine = line.startsWith(groupPrefix);
        if (isGroupLine)
            groups.push(JSON.parse(line.slice(groupPrefix.length)));
    }
    return groups;
}

// After a rename, a log of only file names is allowed when file name groups exist.
export function validateFileNamesAreRenamed(order: { log: DebtLog; logPath: string }, fileNameGroups: FileNameGroupLine[]): void {
    const hasNoGroup = fileNameGroups.length === 0;
    if (hasNoGroup) {
        if (order.log.isFileNameLayer)
            throw new Error(`${order.logPath} still holds only file names after renameDebtFiles.ts ran.`);
    }
}
