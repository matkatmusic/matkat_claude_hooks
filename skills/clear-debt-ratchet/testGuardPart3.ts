import type { ChangedFile, NameCounts } from "./testGuard.ts";
import { isDropped, isSplit, addName, isGained } from "./testGuardPart2.ts";
import type { LiveTest } from "./testNames.ts";

function listDroppedNames(file: ChangedFile, lostNames: NameCounts): string[] {
    const droppedNames: string[] = [];
    for (const name of lostNames.keys()) {
        const isLostHere = isDropped(file, name);
        if (isLostHere)
            droppedNames.push(name);
    }
    return droppedNames;
}

// export function listLostByFile(changedFiles: ChangedFile[], lostNames: NameCounts, newNames: NameCounts): Map<string, Set<string>> {
// views[index] is changedFiles[index] with the tests of its new paths.
export function listLostByFile(changedFiles: ChangedFile[], views: ChangedFile[], lostNames: NameCounts, newNames: NameCounts): Map<string, Set<string>> {
    const lostByFile = new Map<string, Set<string>>();
    // for (const file of changedFiles) {
    for (const [index, file] of changedFiles.entries()) {
        const lostHere = listDroppedNames(file, lostNames);
        const hasNoLoss = lostHere.length === 0;
        if (hasNoLoss)
            continue;
        // const isSplitHere = isSplit(file, lostHere, newNames);
        const isSplitHere = isSplit(file, views[index], lostHere, newNames);
        if (!isSplitHere)
            lostByFile.set(file.filePath, new Set(lostHere));
    }
    return lostByFile;
}

// A turned-on comment: mark the runner and the old holder.
function addTurnedOn(turnedOnByFile: Map<string, Set<string>>, file: ChangedFile, liveTest: LiveTest, changedFiles: ChangedFile[]): void {
    for (const holder of changedFiles) {
        const wasCommented = holder.commentedBefore.has(liveTest.title);
        if (!wasCommented)
            continue;
        addName(turnedOnByFile, file.filePath, liveTest.name);
        addName(turnedOnByFile, holder.filePath, liveTest.name);
    }
}

export function listTurnedOnByFile(changedFiles: ChangedFile[], newNames: NameCounts): Map<string, Set<string>> {
    const turnedOnByFile = new Map<string, Set<string>>();
    for (const file of changedFiles) {
        for (const liveTest of file.liveAfter) {
            const isNewHere = newNames.has(liveTest.name) && isGained(file, liveTest.name);
            if (isNewHere)
                addTurnedOn(turnedOnByFile, file, liveTest, changedFiles);
        }
    }
    return turnedOnByFile;
}

// function isReceiver(file: ChangedFile, restoredFiles: ChangedFile[]): boolean {
//     for (const restoredFile of restoredFiles) {
//         for (const name of restoredFile.before.keys()) {
//             const isMoved = isDropped(restoredFile, name) && isGained(file, name);
//             if (isMoved)
//                 return true;
//         }
//     }
//     return false;
// }

// No file is put back now, so no file takes or gives tests of a restored file.
// // The file took a restored file's test, live or off.
// function isTakerFrom(file: ChangedFile, restoredFile: ChangedFile): boolean {
//     for (const { name, title } of restoredFile.liveBefore) {
//         const isTaken = isGained(file, name) || file.newOffTitles.has(title);
//         const isMoved = isDropped(restoredFile, name) && isTaken;
//         if (isMoved)
//             return true;
//     }
//     return false;
// }
//
// // The restored file loses the test that it took, so the file that gave it goes back too.
// function isGiverTo(file: ChangedFile, restoredFile: ChangedFile): boolean {
//     for (const name of file.before.keys()) {
//         const isGiven = isDropped(file, name) && isGained(restoredFile, name);
//         if (isGiven)
//             return true;
//     }
//     return false;
// }
//
// function isReceiver(file: ChangedFile, restoredFiles: ChangedFile[]): boolean {
//     for (const restoredFile of restoredFiles) {
//         const isLinked = isTakerFrom(file, restoredFile) || isGiverTo(file, restoredFile);
//         if (isLinked)
//             return true;
//     }
//     return false;
// }
//
// // A file that took tests from a restored file, or gave tests to one, must go back too.
// export function listReceivers(changedFiles: ChangedFile[], causeFiles: ChangedFile[]): ChangedFile[] {
//     const restoredFiles = [...causeFiles];
//     const receivers: ChangedFile[] = [];
//     for (let index = 0; index < restoredFiles.length; index++) {
//         for (const file of changedFiles) {
//             const isNewReceiver = !restoredFiles.includes(file) && isReceiver(file, [restoredFiles[index]]);
//             if (!isNewReceiver)
//                 continue;
//             restoredFiles.push(file);
//             receivers.push(file);
//         }
//     }
//     return receivers;
// }

function formatCauseLine(filePath: string, action: string, names: Set<string> | undefined): string[] {
    if (names === undefined)
        return [];
    // return [`left for you: ${filePath}: a helper turned ${action} these tests, so the file is back to its old text: ${[...names].join(", ")}`];
    return [`${filePath}: test turned ${action}: ${[...names].join(", ")}`];
}

// The files that lost a test or turned one on, and one line for each action.
export function listCauses(changedFiles: ChangedFile[], lostByFile: Map<string, Set<string>>, turnedOnByFile: Map<string, Set<string>>): { causeFiles: ChangedFile[]; lines: string[] } {
    const causeFiles: ChangedFile[] = [];
    const lines: string[] = [];
    for (const file of changedFiles) {
        const fileLines = [...formatCauseLine(file.filePath, "off", lostByFile.get(file.filePath)), ...formatCauseLine(file.filePath, "on", turnedOnByFile.get(file.filePath))];
        const isCause = fileLines.length > 0;
        if (!isCause)
            continue;
        causeFiles.push(file);
        lines.push(...fileLines);
    }
    return { causeFiles, lines };
}
