#!/usr/bin/env bun
// Checks a roadmap file against the task folder and prints one line per failure.
import { readFileSync } from "node:fs";
import { readTaskFiles } from "./collectTaskFacts.ts";
import { validateBlockers, validateCompletedTimes, validateCoverage, validateDates, validateEntryShapes, validateNoDuplicates } from "./roadmapRules.ts";
import type { CheckContext, RawEntry } from "./roadmapRules.ts";

function getEmDash(): string {
    return "—";
}

export interface CheckResult {
    failures: string[];
    proseLines: string[];
}

function compareNumbers(first: number, second: number): number {
    return first - second;
}

function listOpenTaskNumbers(taskFolder: string): number[] {
    const openTaskNumbers: number[] = [];
    for (const [taskNumber, task] of readTaskFiles(taskFolder)) {
        if (task.status !== "completed")
            openTaskNumbers.push(taskNumber);
    }
    openTaskNumbers.sort(compareNumbers);
    return openTaskNumbers;
}

function computeTaskNumberPositions(entries: RawEntry[]): Map<number, number> {
    const positions = new Map<number, number>();
    for (const [index, entry] of entries.entries()) {
        const isKnown = positions.has(entry.taskNumber as number);
        if (!isKnown)
            positions.set(entry.taskNumber as number, index);
    }
    return positions;
}

function executeRules(context: CheckContext, roadmapText: string): void {
    context.positions = computeTaskNumberPositions(context.entries);
    validateNoDuplicates(context);
    validateEntryShapes(context);
    validateDates(context);
    validateCoverage(context);
    validateCompletedTimes(context);
    validateBlockers(context);
    const hasEmDash = roadmapText.includes(getEmDash());
    if (hasEmDash)
        context.failures.push("file contains an em dash");
}

export function validateRoadmap(roadmapFile: string, taskFolder: string): CheckResult {
    const roadmapText = readFileSync(roadmapFile, "utf8");
    const entries = JSON.parse(roadmapText);
    const context: CheckContext = { entries, positions: new Map(), openTaskNumbers: listOpenTaskNumbers(taskFolder), failures: [], proseLines: [] };
    const isArray = Array.isArray(entries);
    if (!isArray) {
        context.failures.push("file is not an array");
        return context;
    }
    executeRules(context, roadmapText);
    return context;
}

function main(): void {
    const result = validateRoadmap(process.argv[2], process.argv[3]);
    for (const proseLine of result.proseLines)
        process.stdout.write(proseLine + "\n");
    for (const failure of result.failures)
        process.stdout.write(failure + "\n");
    if (result.failures.length === 0)
        process.stdout.write("roadmap check passed\n");
    else
        process.exitCode = 1;
}

if (import.meta.main) {
    main();
}
