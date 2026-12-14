// The check items that no file lister gives: lost tests and type errors.
import { realpathSync } from "node:fs";
import { dirname } from "node:path";
import { RuleGroup, type CheckItem } from "./checkBatch.ts";
import { filterItemsOfKind } from "./checkKinds.ts";
import type { DebtKind } from "./debtKinds.ts";
import { getTestSnapshotPath } from "./lapState.ts";
import { readProjectRoot } from "./listSameNameMessages.ts";
import { executePythonChecks, listPythonPaths } from "./pythonChecks.ts";
import { readRepoRoot } from "./repoFiles.ts";
import { listTestLosses } from "./testLosses.ts";
import { executeTypeChecks, listTsconfigPaths } from "./typeChecks.ts";

function readTopOfPaths(paths: string[]): string {
    return readProjectRoot(readRepoRoot(dirname(paths[0]), new Map()));
}

function listRealPaths(paths: string[]): string[] {
    const realPaths: string[] = [];
    for (const path of paths)
        realPaths.push(realpathSync.native(path));
    return realPaths;
}

// The compare reads the whole repo, so a moved test is no loss.
function listTestLossItems(paths: string[]): CheckItem[] {
    const top = readTopOfPaths(paths);
    const items: CheckItem[] = [];
    const realPaths = listRealPaths(paths);
    for (const { filePath, line } of listTestLosses(top, getTestSnapshotPath(top))) {
        const pathIndex = realPaths.indexOf(filePath);
        const isOfPaths = pathIndex >= 0;
        if (isOfPaths)
            items.push({ path: paths[pathIndex], pathIndex, line: 0, group: RuleGroup.TestLoss, rule: "A test of this file is off or gone. Turn it on or write it again.", place: line.slice(filePath.length + 2), functionKey: undefined });
    }
    return items;
}

async function listTypeErrorItems(paths: string[]): Promise<CheckItem[]> {
    const top = readTopOfPaths(paths);
    const hasPyright = Bun.which("pyright") !== null;
    const typeErrors = [...await executeTypeChecks(listTsconfigPaths(top)), ...await executePythonChecks(top, listPythonPaths(top), hasPyright)];
    const realPaths = listRealPaths(paths);
    const items: CheckItem[] = [];
    for (const { filePath, line, code, message } of typeErrors) {
        const pathIndex = realPaths.indexOf(filePath);
        const isOfPaths = pathIndex >= 0;
        if (isOfPaths)
            items.push({ path: paths[pathIndex], pathIndex, line, group: RuleGroup.TypeError, rule: `${code}: ${message}`, place: `line ${line}`, functionKey: undefined });
    }
    return items;
}

export async function listKindItems(paths: string[], fileItems: CheckItem[], kind: DebtKind | undefined): Promise<CheckItem[]> {
    const keptItems = filterItemsOfKind(fileItems, kind);
    const hasNoPath = paths.length === 0;
    if (hasNoPath)
        return keptItems;
    // const typeErrorItems = kind === DebtKind.TypeError ? await listTypeErrorItems(paths) : [];
    const typeErrorItems = await listTypeErrorItems(paths);
    return [...keptItems, ...listTestLossItems(paths), ...typeErrorItems];
}
