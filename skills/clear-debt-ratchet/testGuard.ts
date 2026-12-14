// Undoes a lap change that turns a test off or on. A snapshot holds the file texts from before.
import { type LiveTest } from "./testNames.ts";
// import { countOffTests, listCommentedTitles, listLiveTests, listOffTitles } from "./testNamesPart2.ts";

export type FileTexts = Record<string, string>;

export interface TestChanges {
    filePaths: string[];
    lines: string[];
}

export type NameCounts = Map<string, number>;

export interface ChangedFile {
    filePath: string;
    before: NameCounts;
    after: NameCounts;
    liveBefore: LiveTest[];
    liveAfter: LiveTest[];
    commentedBefore: Set<string>;
    commentedAfter: Set<string>;
    hasMoreOffTests: boolean;
    hasFewerOffTests: boolean;
    newOffTitles: Set<string>;
    offTitlesBefore: string[];
    offTitlesAfter: string[];
}

export function readCount(counts: NameCounts, name: string): number {
    return counts.get(name) ?? 0;
}

// A name with no count left leaves the map: has() then means "there is at least one".
export function removeCount(counts: NameCounts, name: string, amount: number): void {
    const count = readCount(counts, name) - amount;
    if (count > 0)
        counts.set(name, count);
    else
        counts.delete(name);
}

export function countNames(liveTests: LiveTest[]): NameCounts {
    const counts: NameCounts = new Map();
    for (const liveTest of liveTests)
        counts.set(liveTest.name, readCount(counts, liveTest.name) + 1);
    return counts;
}

// Out of use: testGuardChangedFiles.ts reads the changed files now, for TypeScript and Python.
// function readChangedFile(filePath: string, before: FileTexts, after: FileTexts): ChangedFile {
//     const oldText = before[filePath] ?? "";
//     const liveBefore = listLiveTests(oldText);
//     const newText = after[filePath] ?? "";
//     const liveAfter = listLiveTests(newText);
//     const counts = { before: countNames(liveBefore), after: countNames(liveAfter), liveBefore, liveAfter };
//     const comments = { commentedBefore: new Set(listCommentedTitles(oldText)), commentedAfter: new Set(listCommentedTitles(newText)) };
//     const offTests = { hasMoreOffTests: countOffTests(newText) > countOffTests(oldText), hasFewerOffTests: countOffTests(newText) < countOffTests(oldText) };
//     return { filePath, ...counts, ...comments, ...offTests, newOffTitles: listNewOffTitles(oldText, newText) };
// }
//
// function listNewOffTitles(oldText: string, newText: string): Set<string> {
//     const newOffTitles = new Set(listOffTitles(newText));
//     for (const title of listOffTitles(oldText))
//         newOffTitles.delete(title);
//     return newOffTitles;
// }
//
// export function listChangedFiles(before: FileTexts, after: FileTexts): ChangedFile[] {
//     const changedFiles: ChangedFile[] = [];
//     for (const filePath of new Set([...Object.keys(before), ...Object.keys(after)])) {
//         const isChanged = before[filePath] !== after[filePath];
//         if (isChanged)
//             changedFiles.push(readChangedFile(filePath, before, after));
//     }
//     return changedFiles;
// }

// // How many more times each name runs in the first side than in the second, over all changed files.
// function countSurplus(changedFiles: ChangedFile[], first: "before" | "after", second: "before" | "after"): NameCounts {
//     const totals: NameCounts = new Map();
//     for (const file of changedFiles) {
//         for (const name of new Set([...file.before.keys(), ...file.after.keys()]))
//             totals.set(name, readCount(totals, name) + readCount(file[first], name) - readCount(file[second], name));
//     }
//     const surplus: NameCounts = new Map();
//     for (const [name, total] of totals) {
//         if (total > 0)
//             surplus.set(name, total);
//     }
//     return surplus;
// }

// How many more times each name runs in the first side than in the second, summed file by file.
export function countSurplus(changedFiles: ChangedFile[], first: "before" | "after", second: "before" | "after"): NameCounts {
    const totals: NameCounts = new Map();
    for (const file of changedFiles) {
        for (const [name, count] of file[first]) {
            const surplus = count - readCount(file[second], name);
            if (surplus > 0)
                totals.set(name, readCount(totals, name) + surplus);
        }
    }
    return totals;
}

// function listNewFiles(changedFiles: ChangedFile[]): ChangedFile[] {
//     ... the files with isNew
// }
//
// // Only a new file can take a moved test. The same name in an old file is another test.
// function findUnmovedNames(changedFiles: ChangedFile[]): { lostNames: NameCounts; newNames: NameCounts } {
//     const lostNames = countSurplus(changedFiles, "before", "after");
//     const newNames = countSurplus(changedFiles, "after", "before");
//     for (const [name, count] of countSurplus(listNewFiles(changedFiles), "after", "before")) {
//         const movedCount = Math.min(count, readCount(lostNames, name));
//         removeCount(lostNames, name, movedCount);
//         removeCount(newNames, name, movedCount);
//     }
//     return { lostNames, newNames };
// }

// New live names of a file. A comment or off test already held them.
export function countTakenNames(file: ChangedFile): NameCounts {
    const takenNames: NameCounts = new Map();
    if (file.hasFewerOffTests)
        return takenNames;
    for (const liveTest of file.liveAfter) {
        const isHeld = file.before.has(liveTest.name) || file.commentedBefore.has(liveTest.title);
        if (!isHeld)
            takenNames.set(liveTest.name, readCount(takenNames, liveTest.name) + 1);
    }
    return takenNames;
}
