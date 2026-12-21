import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { BatchableJob } from "./exportedValueJobs.ts";
import { listJobGroups } from "./listTestRepairGroups.ts";

function validateHelperCount(helperCount: number | string): number {
    const digitsPattern = /^[0-9]+$/;
    const isWholeNumber = digitsPattern.test(String(helperCount));
    const helperCountNumber = Number(helperCount);
    if (!isWholeNumber || helperCountNumber < 1)
        throw new Error(`helperCount must be a whole number of 1 or more: ${JSON.stringify(helperCount)}`);
    return helperCountNumber;
}

// Reads only the block under the marker line: the "- " lines up to the first blank line.
// The writer puts a line that starts with "- each other file that uses" in the list when the files that use a flagged export are not known: it is no path.
function readEditedFilePaths(promptFilePath: string, repoFolder: string): string[] {
    const promptLines = readFileSync(promptFilePath, "utf8").split("\n");
    const markerIndex = promptLines.indexOf("Edit only these files:");
    const editedFilePaths: string[] = [];
    if (markerIndex === -1)
        return editedFilePaths;
    for (const line of promptLines.slice(markerIndex + 1)) {
        if (!line.startsWith("- "))
            break;
        if (!line.startsWith("- each other file that uses"))
            editedFilePaths.push(resolve(repoFolder, line.slice("- ".length)));
    }
    return editedFilePaths;
}

// function findUnitRoot(parents: number[], promptIndex: number): number {
//     let rootIndex = promptIndex;
//     while (parents[rootIndex] !== rootIndex)
//         rootIndex = parents[rootIndex];
//     return rootIndex;
// }
//
// function joinPromptsThatShareFiles(editedFilePathLists: string[][]): number[] {
//     const parents: number[] = [];
//     const firstPromptByFile = new Map<string, number>();
//     for (const [promptIndex, editedFilePaths] of editedFilePathLists.entries()) {
//         parents.push(promptIndex);
//         for (const editedFilePath of editedFilePaths) {
//             const firstPrompt = firstPromptByFile.get(editedFilePath);
//             if (firstPrompt === undefined)
//                 firstPromptByFile.set(editedFilePath, promptIndex);
//             else
//                 parents[findUnitRoot(parents, promptIndex)] = findUnitRoot(parents, firstPrompt);
//         }
//     }
//     return parents;
// }
//
// // A unit is the prompt file numbers that share files, directly or through a chain. Units are in order of their first prompt file.
// function buildUnits(editedFilePathLists: string[][]): number[][] {
//     const parents = joinPromptsThatShareFiles(editedFilePathLists);
//     const unitsByRoot = new Map<number, number[]>();
//     for (const promptIndex of parents.keys()) {
//         const rootIndex = findUnitRoot(parents, promptIndex);
//         unitsByRoot.set(rootIndex, [...(unitsByRoot.get(rootIndex) ?? []), promptIndex]);
//     }
//     return [...unitsByRoot.values()];
// }

interface PromptJob extends BatchableJob {
    promptIndex: number;
}

// A unit is the prompt file numbers that share files, directly or through a chain. Units are in order of their first prompt file.
function buildUnits(promptFilePaths: string[], editedFilePathLists: string[][]): number[][] {
    const jobs: PromptJob[] = [];
    for (const [promptIndex, editedFilePaths] of editedFilePathLists.entries())
        jobs.push({ sourcePath: promptFilePaths[promptIndex], fileSet: editedFilePaths, promptIndex });
    const units: number[][] = [];
    for (const jobGroup of listJobGroups(jobs)) {
        const unit: number[] = [];
        for (const job of jobGroup)
            unit.push(job.promptIndex);
        units.push(unit);
    }
    return units;
}

function findLargestUnit(units: number[][]): number[] {
    let largestUnit = units[0];
    for (const unit of units) {
        if (unit.length > largestUnit.length)
            largestUnit = unit;
    }
    return largestUnit;
}

function findSmallestGroupIndex(groupSizes: number[]): number {
    let smallestGroupIndex = 0;
    for (const [groupIndex, groupSize] of groupSizes.entries()) {
        if (groupSize < groupSizes[smallestGroupIndex])
            smallestGroupIndex = groupIndex;
    }
    return smallestGroupIndex;
}

// Largest unit first (the first one on a tie), each into the group with the fewest prompt files (the lowest number on a tie).
function computeGroupIndexOfEachPrompt(units: number[][], groupCount: number): number[] {
    const groupIndexByPrompt: number[] = [];
    const groupSizes: number[] = new Array(groupCount).fill(0);
    const unitsLeft = [...units];
    while (unitsLeft.length > 0) {
        const largestUnit = findLargestUnit(unitsLeft);
        unitsLeft.splice(unitsLeft.indexOf(largestUnit), 1);
        const groupIndex = findSmallestGroupIndex(groupSizes);
        groupSizes[groupIndex] += largestUnit.length;
        for (const promptIndex of largestUnit)
            groupIndexByPrompt[promptIndex] = groupIndex;
    }
    return groupIndexByPrompt;
}

function formatPromptGroups(groupIndexByPrompt: number[], groupCount: number, promptFilePaths: string[]): string {
    const groupTexts: string[] = [];
    for (let groupIndex = 0; groupIndex < groupCount; groupIndex++) {
        const lines = [`Group ${groupIndex + 1}:`];
        for (const [promptIndex, promptFilePath] of promptFilePaths.entries()) {
            if (groupIndexByPrompt[promptIndex] === groupIndex)
                lines.push(`- ${promptFilePath}`);
        }
        groupTexts.push(lines.join("\n"));
    }
    return groupTexts.join("\n\n");
}

export function listPromptGroups(helperCount: number | string, repoFolder: string, promptFilePaths: string[]): string {
    const helperCountNumber = validateHelperCount(helperCount);
    const editedFilePathLists: string[][] = [];
    for (const promptFilePath of promptFilePaths)
        editedFilePathLists.push(readEditedFilePaths(promptFilePath, repoFolder));
    const units = buildUnits(promptFilePaths, editedFilePathLists);
    const groupCount = Math.min(helperCountNumber, units.length);
    const groupIndexByPrompt = computeGroupIndexOfEachPrompt(units, groupCount);
    return formatPromptGroups(groupIndexByPrompt, groupCount, promptFilePaths);
}
