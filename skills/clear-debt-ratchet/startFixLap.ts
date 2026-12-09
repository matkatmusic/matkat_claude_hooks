// The values phase and the fix phase of a lap, and the files that load before a phase.
import { resolve } from "node:path";
import { listFilesToScan } from "../../debt-ratchet/debtRatchetReportScan.ts";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { listExportedValueJobs, splitJobsIntoBatches, type ExportedValueJob } from "./exportedValueJobs.ts";
import { buildImporterMap } from "./importerMap.ts";
// import { LapActionName, LapKind } from "./lapAction.ts";
import { LapActionName } from "./lapAction.ts";
// import { readLapState, writeLapState } from "./lapState.ts";
import { isLoadCandidate, listLoadFailures } from "./loadCheck.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import type { SourceFacts } from "./sourceFacts.ts";
import { writeExportedValueWorkflowCopy } from "./writeExportedValueWorkflow.ts";
import { writeFixWorkflowCopy } from "./writeFixWorkflow.ts";
// import { collectSourceFacts } from "./writePromptFiles.ts";

export interface LapSettings {
    maxHelpers: number;
    filesPerAgent: number;
    repoRoot: string;
    logPath: string;
    maxFileLines: number;
}

export function buildValueBatches(repoRoot: string, log: DebtLog, factsByPath: Map<string, SourceFacts>): ExportedValueJob[][] {
    const importerMap = buildImporterMap(listFilesToScan(repoRoot));
    return splitJobsIntoBatches(listExportedValueJobs(repoRoot, log, factsByPath, importerMap));
}

// function writeValueCopy(maxHelpers: number, repoRoot: string, batches: ExportedValueJob[][]): { valueScriptPath?: string; valueJobCount: number } {
//     const hasBatches = batches.length > 0;
//     if (!hasBatches)
//         return { valueJobCount: 0 };
//     const { scriptPath, jobCount } = writeExportedValueWorkflowCopy(maxHelpers, repoRoot, batches);
//     return { valueScriptPath: scriptPath, valueJobCount: jobCount };
// }

// An exported value source is a fix file too, because a fix lap has no file to split.
function listCandidates(repoRoot: string, log: DebtLog, fixFiles: string[], factsByPath: Map<string, SourceFacts>): string[] {
    const candidates: string[] = [];
    for (const logKey of fixFiles) {
        const sourcePath = resolve(repoRoot, logKey);
        const { hasImportWork } = collectFixFacts(sourcePath, repoRoot, log.details[logKey], factsByPath.get(sourcePath), []);
        const isCandidate = isLoadCandidate(sourcePath, hasImportWork);
        if (isCandidate)
            candidates.push(sourcePath);
    }
    return candidates;
}

function listLoadableFiles(candidates: string[]): string[] {
    const failedPaths = new Set<string>();
    for (const failure of listLoadFailures(candidates))
        failedPaths.add(failure.filePath);
    const loadableFiles: string[] = [];
    for (const candidate of candidates) {
        const hasFailed = failedPaths.has(candidate);
        if (!hasFailed)
            loadableFiles.push(candidate);
    }
    return loadableFiles;
}

// function storeFixLap(repoRoot: string, total: number, loadableFiles: string[]): void {
//     const { laps } = readLapState(repoRoot);
//     writeLapState(repoRoot, { laps: [...laps, { kind: LapKind.Fix, total, splitFiles: [] }], loadableFiles });
// }
//
// export function launchFixLap(settings: LapSettings, log: DebtLog, fixFiles: string[]): Record<string, unknown> {
//     const { maxHelpers, filesPerAgent, repoRoot, logPath } = settings;
//     // This copy goes first: it empties the prompts folder and adds the .gitignore line.
//     const fixCopy = writeFixWorkflowCopy(maxHelpers, filesPerAgent, repoRoot, logPath, fixFiles);
//     const factsByPath = collectSourceFacts(repoRoot, log, Object.keys(log.files));
//     const valueCopy = writeValueCopy(maxHelpers, repoRoot, buildValueBatches(repoRoot, log, factsByPath));
//     storeFixLap(repoRoot, log.total, listLoadableFiles(listCandidates(repoRoot, log, fixFiles, factsByPath)));
//     const fixScriptPath = fixCopy.fixJobCount > 0 ? fixCopy.scriptPath : undefined;
//     const renames = log.exportedFunctionsToRename ?? [];
//     return { action: LapActionName.Fix, total: log.total, fixScriptPath, fixFileCount: fixCopy.fixFileCount, ...valueCopy, renames };
// }

export function listLapLoadableFiles(repoRoot: string, log: DebtLog, fixFiles: string[], factsByPath: Map<string, SourceFacts>): string[] {
    return listLoadableFiles(listCandidates(repoRoot, log, fixFiles, factsByPath));
}

export function launchValuesPhase(settings: LapSettings, log: DebtLog, fixFiles: string[], batches: ExportedValueJob[][]): Record<string, unknown> {
    const { maxHelpers, filesPerAgent, repoRoot, logPath } = settings;
    // This copy goes first: it empties the prompts folder and adds the .gitignore line.
    writeFixWorkflowCopy(maxHelpers, filesPerAgent, repoRoot, logPath, fixFiles);
    const { scriptPath, jobCount } = writeExportedValueWorkflowCopy(maxHelpers, repoRoot, batches);
    return { action: LapActionName.Values, total: log.total, valueScriptPath: scriptPath, valueJobCount: jobCount };
}

export function launchFixPhase(settings: LapSettings, log: DebtLog, fixFiles: string[]): Record<string, unknown> {
    const { maxHelpers, filesPerAgent, repoRoot, logPath } = settings;
    const fixCopy = writeFixWorkflowCopy(maxHelpers, filesPerAgent, repoRoot, logPath, fixFiles);
    const fixScriptPath = fixCopy.fixJobCount > 0 ? fixCopy.scriptPath : undefined;
    // const renames = log.exportedFunctionsToRename ?? [];
    // return { action: LapActionName.Fix, total: log.total, fixScriptPath, fixFileCount: fixCopy.fixFileCount, renames };
    return { action: LapActionName.Fix, total: log.total, fixScriptPath, fixFileCount: fixCopy.fixFileCount };
}
