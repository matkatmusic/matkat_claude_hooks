// Jobs for the debt on exported values, in batches where no two jobs share a file.
import { resolve } from "node:path";
import type { EslintMessage } from "../../debt-ratchet/debtEslint.ts";
import { isMessageOnExportedValue, listExportedValueNames, listFlaggedExportedValues } from "./exportedValueMessages.ts";
import type { ExportedValue } from "./exportedValues.ts";
import type { SourceFacts } from "./sourceFacts.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

export interface ExportedValueJob {
    sourcePath: string;
    valueNames: string[];
    messages: EslintMessage[];
    fileSet: string[];
}

function listMessagesOnValues(messages: EslintMessage[], values: ExportedValue[]): EslintMessage[] {
    const valueMessages: EslintMessage[] = [];
    for (const message of messages) {
        const isOnValue = isMessageOnExportedValue(message, values);
        if (isOnValue)
            valueMessages.push(message);
    }
    return valueMessages;
}

function createExportedValueJob(sourcePath: string, messages: EslintMessage[], values: ExportedValue[], importers: Set<string>): ExportedValueJob {
    return {
        sourcePath,
        valueNames: listExportedValueNames(listFlaggedExportedValues(messages, values)),
        messages: listMessagesOnValues(messages, values),
        fileSet: [sourcePath, ...[...importers].sort()],
    };
}

export function listExportedValueJobs(projectTop: string, log: DebtLog, factsByPath: Map<string, SourceFacts>, importerMap: Map<string, Set<string>>): ExportedValueJob[] {
    const jobs: ExportedValueJob[] = [];
    for (const key of Object.keys(log.files)) {
        const sourcePath = resolve(projectTop, key);
        const facts = factsByPath.get(sourcePath);
        if (facts === undefined)
            continue;
        const messages = log.details[key].eslintMessages ?? [];
        const job = createExportedValueJob(sourcePath, messages, facts.exportedValues, importerMap.get(sourcePath) ?? new Set());
        const hasFlaggedValue = job.valueNames.length > 0;
        if (hasFlaggedValue)
            jobs.push(job);
    }
    return jobs;
}

// A value job and a test repair job both fit this shape.
export interface BatchableJob {
    sourcePath: string;
    fileSet: string[];
}

function compareJobs(first: BatchableJob, second: BatchableJob): number {
    const sizeDifference = second.fileSet.length - first.fileSet.length;
    const isSameSize = sizeDifference === 0;
    if (isSameSize)
        return first.sourcePath.localeCompare(second.sourcePath);
    return sizeDifference;
}

function containsSharedFile(batch: BatchableJob[], job: BatchableJob): boolean {
    for (const batchJob of batch) {
        for (const filePath of batchJob.fileSet) {
            const isShared = job.fileSet.includes(filePath);
            if (isShared)
                return true;
        }
    }
    return false;
}

function addJobToFreeBatch<Job extends BatchableJob>(batches: Job[][], job: Job): void {
    for (const batch of batches) {
        const isTaken = containsSharedFile(batch, job);
        if (!isTaken) {
            batch.push(job);
            return;
        }
    }
    batches.push([job]);
}

export function splitJobsIntoBatches<Job extends BatchableJob>(jobs: Job[]): Job[][] {
    const batches: Job[][] = [];
    for (const job of [...jobs].sort(compareJobs))
        addJobToFreeBatch(batches, job);
    return batches;
}
