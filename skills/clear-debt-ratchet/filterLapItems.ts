// The inputs of a box without the files that hold only stuck debt of a kind.
import { resolve } from "node:path";
import { DebtKind, getDebtKindOfMessage } from "./debtKinds.ts";
import type { SketchLap } from "./launchSketchBox.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { formatDebtKey, type RunDebt } from "./runDebt.ts";
import { getDebtFile } from "./stuckItems.ts";

type Detail = DebtLog["details"][string];
type WorkCheck = (kind: DebtKind, filePath: string) => boolean;

function createWorkCheck(repoRoot: string, workDebt: RunDebt): WorkCheck {
    const workFiles = new Set<string>();
    for (const kind of Object.values(DebtKind)) {
        for (const line of workDebt[kind])
            workFiles.add(`${kind} ${resolve(repoRoot, getDebtFile(line))}`);
    }
    return (kind, filePath) => workFiles.has(`${kind} ${resolve(repoRoot, filePath)}`);
}

function listWorkItems<Item>(items: Item[], getPath: (item: Item) => string, isWork: WorkCheck, kind: DebtKind): Item[] {
    const workItems: Item[] = [];
    for (const item of items) {
        const isWorkItem = isWork(kind, getPath(item));
        if (isWorkItem)
            workItems.push(item);
    }
    return workItems;
}

function getFilePath(item: { filePath: string }): string {
    return item.filePath;
}

function getRenamePath(rename: { path: string }): string {
    return rename.path;
}

function getSplitPath(splitFile: string): string {
    return splitFile;
}

function getLossPath(loss: { line: string }): string {
    return getDebtFile(loss.line);
}

// Long comments and a missing test are other debt.
function filterDetail(detail: Detail, filePath: string, isWork: WorkCheck): Detail {
    const eslintMessages: NonNullable<Detail["eslintMessages"]> = [];
    const eslintLines: number[] = [];
    for (const eslintMessage of detail.eslintMessages ?? []) {
        const isWorkMessage = isWork(getDebtKindOfMessage(eslintMessage.message), filePath);
        if (!isWorkMessage)
            continue;
        eslintMessages.push(eslintMessage);
        eslintLines.push(eslintMessage.line);
    }
    const hasOtherWork = isWork(DebtKind.Other, filePath);
    const longCommentLines = hasOtherWork ? detail.longCommentLines : [];
    const missingTest = hasOtherWork && detail.missingTest;
    return { eslintLines, eslintMessages, longCommentLines, lineCount: detail.lineCount, missingTest };
}

function filterWorkLog(log: DebtLog, isWork: WorkCheck): DebtLog {
    const renames = listWorkItems(log.exportedFunctionsToRename ?? [], getRenamePath, isWork, DebtKind.FunctionName);
    const workLog: DebtLog = { ...log, files: {}, total: 0, details: {}, exportedFunctionsToRename: renames };
    for (const [filePath, detail] of Object.entries(log.details)) {
        const kept = filterDetail(detail, filePath, isWork);
        const debtCount = kept.eslintLines.length + kept.longCommentLines.length + Number(kept.missingTest);
        if (debtCount === 0)
            continue;
        workLog.files[filePath] = debtCount;
        workLog.details[filePath] = kept;
        workLog.total += debtCount;
    }
    return workLog;
}

function filterScan(lap: SketchLap, workDebt: RunDebt, isWork: WorkCheck): SketchLap["scan"] {
    const typeErrors = listWorkItems(lap.scan.typeErrors, getFilePath, isWork, DebtKind.TypeError);
    const loadFailures = listWorkItems(lap.scan.loadFailures, getFilePath, isWork, DebtKind.TypeError);
    const lossLines = listWorkItems(lap.scan.lossLines, getLossPath, isWork, DebtKind.Other);
    return { debt: workDebt, typeErrors, loadFailures, lossLines };
}

function listStuckPlaces(places: string[], openPlaces: string[]): string[] {
    const stuckPlaces: string[] = [];
    for (const place of places) {
        const isOpen = openPlaces.includes(place);
        if (!isOpen)
            stuckPlaces.push(place);
    }
    return stuckPlaces;
}

export function filterLapItems(lap: SketchLap, workDebt: RunDebt): SketchLap {
    const hasNoStuckWork = formatDebtKey(lap.scan.debt) === formatDebtKey(workDebt);
    if (hasNoStuckWork)
        return lap;
    const isWork = createWorkCheck(lap.settings.repoRoot, workDebt);
    const log = filterWorkLog(lap.log, isWork);
    const nameLog = lap.nameLog && filterWorkLog(lap.nameLog, isWork);
    const splitFiles = listWorkItems(lap.splitFiles, getSplitPath, isWork, DebtKind.LongFile);
    const openPlaces = listWorkItems(lap.openPlaces, getDebtFile, isWork, DebtKind.Other);
    const stuckPlaces = listStuckPlaces(lap.openPlaces, openPlaces);
    return { ...lap, log, nameLog, splitFiles, openPlaces, stuckPlaces, scan: filterScan(lap, workDebt, isWork) };
}
