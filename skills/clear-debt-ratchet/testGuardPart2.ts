import { type ChangedFile, type NameCounts, countSurplus, countTakenNames, readCount, removeCount, type FileTexts, countNames } from "./testGuard.ts";
import { readTestFacts } from "./testFacts.ts";
import type { LiveTest } from "./testNames.ts";
// import { listLiveTests } from "./testNamesPart2.ts";

// A name that one file lost and another file took is a moved test.
export function findUnmovedNames(changedFiles: ChangedFile[]): { lostNames: NameCounts; newNames: NameCounts } {
    const lostNames = countSurplus(changedFiles, "before", "after");
    const newNames = countSurplus(changedFiles, "after", "before");
    for (const file of changedFiles) {
        for (const [name, count] of countTakenNames(file)) {
            const movedCount = Math.min(count, readCount(lostNames, name));
            removeCount(lostNames, name, movedCount);
            removeCount(newNames, name, movedCount);
        }
    }
    return { lostNames, newNames };
}

// The names that two or more tests of the repo had before the change.
export function listSharedNames(before: FileTexts, lostNames: NameCounts): Set<string> {
    const sharedNames = new Set<string>();
    const hasLostNames = lostNames.size > 0;
    if (!hasLostNames)
        return sharedNames;
    const liveTests: LiveTest[] = [];
    // for (const text of Object.values(before))
    //     liveTests.push(...listLiveTests(text));
    for (const facts of Object.values(readTestFacts(before)))
        liveTests.push(...facts.liveTests);
    for (const [name, count] of countNames(liveTests)) {
        if (count > 1)
            sharedNames.add(name);
    }
    return sharedNames;
}

export function isDropped(file: ChangedFile, name: string): boolean {
    return readCount(file.before, name) > readCount(file.after, name);
}

export function isGained(file: ChangedFile, name: string): boolean {
    return readCount(file.after, name) > readCount(file.before, name);
}

// function findNewName(file: ChangedFile, newNames: NameCounts): string | undefined {
export function findNewName(file: ChangedFile, newNames: NameCounts): string | undefined {
    for (const newName of newNames.keys()) {
        const isNewHere = isGained(file, newName);
        if (isNewHere)
            return newName;
    }
    return undefined;
}

function listGainingFiles(changedFiles: ChangedFile[], newNames: NameCounts): ChangedFile[] {
    const gainingFiles: ChangedFile[] = [];
    for (const file of changedFiles) {
        const newName = findNewName(file, newNames);
        if (newName !== undefined)
            gainingFiles.push(file);
    }
    return gainingFiles;
}

// A loop-made name holds ${}. Its loop can become other tests.
// Run this before removeRenames, which removes new names.
export function removeLoopNames(changedFiles: ChangedFile[], lostNames: NameCounts, newNames: NameCounts): void {
    const gainingFiles = listGainingFiles(changedFiles, newNames);
    for (const name of [...lostNames.keys()]) {
        const isLoopName = name.includes("${");
        if (!isLoopName)
            continue;
        for (const file of gainingFiles) {
            const isLostHere = isDropped(file, name);
            if (isLostHere)
                lostNames.delete(name);
        }
    }
}

// removeRenames is now in testGuardPart5.ts.
// A new name for a shared name repairs a same name message.
// export function removeRenames(changedFiles: ChangedFile[], sharedNames: Set<string>, lostNames: NameCounts, newNames: NameCounts): void {
//     for (const name of sharedNames) {
//         for (const file of changedFiles) {
//             const isRenameSpot = lostNames.has(name) && isDropped(file, name);
//             if (!isRenameSpot)
//                 continue;
//             const newName = findNewName(file, newNames);
//             if (newName === undefined)
//                 continue;
//             newNames.delete(newName);
//             lostNames.delete(name);
//         }
//     }
// }

export function addName(namesByFile: Map<string, Set<string>>, filePath: string, name: string): void {
    const names = namesByFile.get(filePath) ?? new Set<string>();
    names.add(name);
    namesByFile.set(filePath, names);
}

// function isCommentedNow(file: ChangedFile, lostName: string): boolean {
export function isCommentedNow(file: ChangedFile, lostName: string): boolean {
    for (const liveTest of file.liveBefore) {
        const isCommented = liveTest.name === lostName && file.commentedAfter.has(liveTest.title);
        if (isCommented)
            return true;
    }
    return false;
}

function countGainedTests(file: ChangedFile, newNames: NameCounts): number {
    let gainedCount = 0;
    for (const name of newNames.keys()) {
        const isGainedHere = isGained(file, name);
        if (isGainedHere)
            gainedCount += readCount(file.after, name) - readCount(file.before, name);
    }
    return gainedCount;
}

// A split: two or more new live tests in this file or its new paths for each test that the file lost.
// export function isSplit(file: ChangedFile, lostHere: string[], newNames: NameCounts): boolean {
export function isSplit(file: ChangedFile, view: ChangedFile, lostHere: string[], newNames: NameCounts): boolean {
    // if (file.hasMoreOffTests)
    if (view.hasMoreOffTests)
        return false;
    let lostCount = 0;
    for (const name of lostHere) {
        // const isCommented = isCommentedNow(file, name);
        const isCommented = isCommentedNow(view, name);
        if (isCommented)
            return false;
        lostCount += readCount(file.before, name) - readCount(file.after, name);
    }
    // return countGainedTests(file, newNames) >= 2 * lostCount;
    return countGainedTests(view, newNames) >= 2 * lostCount;
}
