// The work of each fix box of the sketch: the fields of the lap answer and the files that load.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { listBoxLines } from "./cycleItems.ts";
import { DebtKind } from "./debtKinds.ts";
import { filterDebtLog } from "./filterDebtLog.ts";
import { isLoadCandidate } from "./loadCheck.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import type { RunDebt } from "./runDebt.ts";
import { buildUnfixedRepairJobs, type RepairJob, type RunDebtScan } from "./scanRunDebt.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { launchFixPhase, launchGlobalsFix, listLapLoadableFiles, type LapSettings } from "./startFixLap.ts";
import { collectSourceFacts } from "./writePromptFiles.ts";

export interface BoxFields {
    fileNameRename?: boolean;
    splitFiles?: string[];
    maxFileLines?: number;
    renames?: DebtLog["exportedFunctionsToRename"];
    fixScriptPath?: string;
    valueScriptPath?: string;
    repairJobs?: RepairJob[];
    pythonRunnerLines?: string[];
    openPlaces?: string[];
    stuckPlaces?: string[];
}

export interface SketchLap {
    settings: LapSettings;
    log: DebtLog;
    splitFiles: string[];
    scan: RunDebtScan;
    openPlaces: string[];
    stuckPlaces?: string[];
    nameLog?: DebtLog;
}

function launchKindFix(kind: DebtKind, extraFiles: string[], lap: SketchLap): BoxFields {
    const { fixScriptPath } = launchFixPhase(lap.settings, lap.log, kind, extraFiles) as BoxFields;
    return { fixScriptPath };
}

// function formatFileNameFields(): BoxFields {
//     return { fileNameRename: true };
// }
// The rename program reads the log on disk: it gets only the names that are not stuck.
function formatFileNameFields(lap: SketchLap): BoxFields {
    writeFileSync(lap.settings.logPath, JSON.stringify(lap.nameLog ?? lap.log));
    return { fileNameRename: true };
}

function formatSplitFields(lap: SketchLap): BoxFields {
    const splitFiles: string[] = [];
    for (const splitFile of lap.splitFiles)
        splitFiles.push(resolve(lap.settings.repoRoot, splitFile));
    return { splitFiles, maxFileLines: lap.settings.maxFileLines };
}

// The rename program does the exported names first: a fix helper edits only its own files.
function launchRenameBox(lap: SketchLap): BoxFields {
    const renames = lap.log.exportedFunctionsToRename ?? [];
    const hasExportedRenames = renames.length > 0;
    if (hasExportedRenames)
        return { renames };
    return launchKindFix(DebtKind.FunctionName, [], lap);
}

function launchGlobalsBox(lap: SketchLap): BoxFields {
    const { valueScriptPath, fixScriptPath } = launchGlobalsFix(lap.settings, lap.log) as BoxFields;
    return { valueScriptPath, fixScriptPath };
}

// function formatRepairFields(lap: SketchLap): BoxFields {
//     return { repairJobs: buildRepairJobs(lap.scan.typeErrors, lap.scan.loadFailures) };
// }

// No empty list: a box with repair jobs gives the next scan to its last job.
function addRepairFields(lap: SketchLap, lostTestFiles: string[], fields: BoxFields): void {
    const fixFiles = [...Object.keys(filterDebtLog(lap.log, DebtKind.Other).files), ...lostTestFiles];
    const repairJobs = buildUnfixedRepairJobs(lap.settings.repoRoot, fixFiles, lap.scan);
    const hasRepairJobs = repairJobs.length > 0;
    if (hasRepairJobs)
        fields.repairJobs = repairJobs;
}

// A lost test is not in the log, so its file goes to the fix phase as an extra file.
function launchOtherBox(lap: SketchLap): BoxFields {
    const lostTestFiles: string[] = [];
    for (const { filePath } of lap.scan.lossLines)
        lostTestFiles.push(filePath);
    // return launchKindFix(DebtKind.Other, lostTestFiles, lap);
    const fields = launchKindFix(DebtKind.Other, lostTestFiles, lap);
    addRepairFields(lap, lostTestFiles, fields);
    const hasOpenPlaces = lap.openPlaces.length > 0;
    if (hasOpenPlaces)
        fields.openPlaces = lap.openPlaces;
    const hasStuckPlaces = hasOpenPlaces && lap.stuckPlaces !== undefined && lap.stuckPlaces.length > 0;
    if (hasStuckPlaces)
        fields.stuckPlaces = lap.stuckPlaces;
    return fields;
}

// The exit block and the stop block have no launcher.
export function listBoxLaunchers(): Partial<Record<SketchBlock, (lap: SketchLap) => BoxFields>> {
    return {
        [SketchBlock.B_RENAME_FILES]: formatFileNameFields,
        [SketchBlock.B_SPLIT_FILES]: formatSplitFields,
        [SketchBlock.B_RENAME_FUNCTIONS]: launchRenameBox,
        [SketchBlock.B_REFACTOR_LONG_FUNCTIONS]: launchKindFix.bind(null, DebtKind.LongFunction, []),
        [SketchBlock.B_CONVERT_GLOBAL_VARIABLES]: launchGlobalsBox,
        [SketchBlock.B_FIX_TEST_FILE_FORM_DEBT]: launchKindFix.bind(null, DebtKind.TestForm, []),
        // [SketchBlock.B_FIX_TYPE_CHECK_DEBT]: formatRepairFields,
        [SketchBlock.B_FIX_OTHER_DEBT]: launchOtherBox,
    };
}

// The files of the box lines. Each debt line starts with its path.
function listBoxFiles(debt: RunDebt): string[] {
    const filePaths = new Set<string>();
    // for (const kind of Object.values(DebtKind)) {
    //     for (const debtLine of debt[kind]) {
    //     const hasDebtOfKind = debt[kind].length > 0;
    //     if (hasDebtOfKind)
    //         break;
    for (const debtLine of listBoxLines(debt)) {
        const filePath = debtLine.slice(0, debtLine.indexOf(": "));
        const isCandidate = isLoadCandidate(filePath, false);
        if (isCandidate)
            filePaths.add(filePath);
    }
    return [...filePaths];
}

// The load list reads the log entry of each file, so a file with no log debt gets an empty one.
export function listBoxLoadableFiles(lap: SketchLap): string[] {
    const { repoRoot } = lap.settings;
    const files = listBoxFiles(lap.scan.debt);
    const details = { ...lap.log.details };
    for (const filePath of files)
        details[filePath] ??= { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 0, missingTest: false };
    const log = { ...lap.log, details };
    return listLapLoadableFiles(repoRoot, log, files, collectSourceFacts(repoRoot, log, files));
}
