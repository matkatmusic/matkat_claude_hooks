// The lines at the end of each walker prompt file: runner lines and rename commands.
import { resolve } from "node:path";
import { buildRenameJobLines, type RenameJobEntry } from "./buildRenameJobLines.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { listRunnerLinesByPath } from "./pythonRunners.ts";

function listRenameEntriesOfFile(projectTop: string, log: DebtLog, sourcePath: string): RenameJobEntry[] {
    const entries: RenameJobEntry[] = [];
    for (const entry of log.exportedFunctionsToRename ?? []) {
        const isThisFile = resolve(projectTop, entry.path) === sourcePath;
        if (isThisFile)
            entries.push({ path: sourcePath, functionName: entry.functionName });
    }
    return entries;
}

export function listRunnerLinesWithRenames(projectTop: string, log: DebtLog, fixFiles: string[]): Record<string, string[]> {
    const linesByPath = listRunnerLinesByPath(projectTop, fixFiles);
    for (const logKey of fixFiles) {
        const sourcePath = resolve(projectTop, logKey);
        const entries = listRenameEntriesOfFile(projectTop, log, sourcePath);
        const hasEntries = entries.length > 0;
        if (hasEntries)
            linesByPath[sourcePath] = [...(linesByPath[sourcePath] ?? []), "", ...buildRenameJobLines(import.meta.dirname, projectTop, entries)];
    }
    return linesByPath;
}
