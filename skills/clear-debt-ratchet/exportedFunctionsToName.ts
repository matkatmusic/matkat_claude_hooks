// The exported functions of one file that the debt log marks for a new name.
import { resolve } from "node:path";
import type { DebtLog } from "./orderDebtFixes.ts";

export type RenameEntry = NonNullable<DebtLog["exportedFunctionsToRename"]>[number];

export function listExportedFunctionsToName(sourcePath: string, projectTop: string, renameEntries: RenameEntry[]): string[] {
    const names: string[] = [];
    for (const entry of renameEntries) {
        const isThisFile = resolve(projectTop, entry.path) === sourcePath;
        if (isThisFile)
            names.push(entry.functionName);
    }
    return names;
}
