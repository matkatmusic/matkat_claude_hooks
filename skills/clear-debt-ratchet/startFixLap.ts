// The values phase and the fix phase of a lap, and the files that load before a phase.
import { resolve } from "node:path";
import { listFilesToScan } from "../../debt-ratchet/debtRatchetReportScan.ts";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { DebtKind } from "./debtKinds.ts";
// import type { DebtPhase } from "./debtPhases.ts";
import { filterDebtLog } from "./filterDebtLog.ts";
import { listExportedValueJobs, splitJobsIntoBatches, type ExportedValueJob } from "./exportedValueJobs.ts";
import { buildImporterMap } from "./importerMap.ts";
import { LapActionName } from "./lapAction.ts";
import { isLoadCandidate, listLoadFailures } from "./loadCheck.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import type { SourceFacts } from "./sourceFacts.ts";
import { writeExportedValueWorkflowCopy } from "./writeExportedValueWorkflow.ts";
import { writeFixWorkflowCopy } from "./writeFixWorkflow.ts";
import { collectSourceFacts } from "./writePromptFiles.ts";

export interface LapSettings {
    maxHelpers: number;
    filesPerAgent: number;
    repoRoot: string;
    logPath: string;
    maxFileLines: number;
    // onlyPhase?: DebtPhase;
}

export function buildValueBatches(repoRoot: string, log: DebtLog, factsByPath: Map<string, SourceFacts>): ExportedValueJob[][] {
    const importerMap = buildImporterMap(listFilesToScan(repoRoot));
    return splitJobsIntoBatches(listExportedValueJobs(repoRoot, log, factsByPath, importerMap));
}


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

// A log key can be a full path or a repo path. Compare full paths.
function listFixKeys(repoRoot: string, log: DebtLog, extraFiles: string[]): string[] {
    const keysByPath = new Map<string, string>();
    for (const key of [...Object.keys(log.files), ...extraFiles]) {
        const path = resolve(repoRoot, key);
        const isKnownPath = keysByPath.has(path);
        if (!isKnownPath)
            keysByPath.set(path, key);
    }
    return [...keysByPath.values()];
}

// An undefined kind gives all debt. The old loop gives its own file list as extra files.
export function launchFixPhase(settings: LapSettings, log: DebtLog, kind: DebtKind | undefined, extraFiles: string[] = []): Record<string, unknown> {
    const { maxHelpers, filesPerAgent, repoRoot, logPath } = settings;
    const kindLog = kind === undefined ? log : filterDebtLog(log, kind);
    const fixFiles = listFixKeys(repoRoot, kindLog, extraFiles);
    const fixCopy = writeFixWorkflowCopy(maxHelpers, filesPerAgent, repoRoot, logPath, fixFiles, kind);
    const fixScriptPath = fixCopy.fixJobCount > 0 ? fixCopy.scriptPath : undefined;
    return { action: LapActionName.Fix, total: log.total, fixScriptPath, fixFileCount: fixCopy.fixFileCount };
}

// Exported values go to the value helpers, all other global variables go to fix helpers.
export function launchGlobalsFix(settings: LapSettings, log: DebtLog): Record<string, unknown> {
    const { repoRoot } = settings;
    const globalsLog = filterDebtLog(log, DebtKind.GlobalVariable);
    const files = Object.keys(globalsLog.files);
    const batches = buildValueBatches(repoRoot, globalsLog, collectSourceFacts(repoRoot, globalsLog, files));
    const hasValueJobs = batches.length > 0;
    // if (hasValueJobs)
    //     return launchValuesPhase(settings, log, files, batches);
    if (hasValueJobs)
        return { ...launchValuesPhase(settings, log, files, batches), valueJobs: batches.flat() };
    return launchFixPhase(settings, log, DebtKind.GlobalVariable);
}
