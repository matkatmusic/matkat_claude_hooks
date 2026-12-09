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

// A file name group is still a file name debt after the rename: the loop picks the names, so the log may still hold only file names.
export function validateFileNamesAreRenamed(order: { log: DebtLog; logPath: string }, fileNameGroups: FileNameGroupLine[]): void {
    const hasNoGroup = fileNameGroups.length === 0;
    if (hasNoGroup) {
        if (order.log.isFileNameLayer)
            throw new Error(`${order.logPath} still holds only file names after renameDebtFiles.ts ran.`);
    }
}
