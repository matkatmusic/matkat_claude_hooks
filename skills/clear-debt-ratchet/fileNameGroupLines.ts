/* Out of use: S_TURN_OFF_OLD. renameDebtFiles.ts prints one JSON object now.
// The "name group:" lines that renameDebtFiles.ts prints for files that share a new name.
import { removeFailedRenameFiles } from "./failedRenames.ts";
import { readLapState } from "./lapState.ts";
import { readDebtPaths, type DebtLog } from "./orderDebtFixes.ts";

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

// The rename program skips the files that the test guard put back.
function isLogOfPutBackFiles(log: DebtLog): boolean {
    const paths = Object.keys(log.files);
    const hasNoPath = paths.length === 0;
    if (hasNoPath)
        return false;
    const { repoRoot } = readDebtPaths(process.cwd());
    return removeFailedRenameFiles(repoRoot, paths, readLapState(repoRoot).putBackFiles).length === 0;
}

// A log of only file names needs name groups or put-back files.
export function validateFileNamesAreRenamed(order: { log: DebtLog; logPath: string }, fileNameGroups: FileNameGroupLine[]): void {
    const hasNoGroup = fileNameGroups.length === 0;
    if (hasNoGroup) {
        if (order.log.isFileNameLayer) {
            const isAllPutBack = isLogOfPutBackFiles(order.log);
            if (!isAllPutBack)
                throw new Error(`${order.logPath} still holds only file names after renameDebtFiles.ts ran.`);
        }
    }
}
*/
