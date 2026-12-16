// import { readFileSync, mkdirSync, writeFileSync, rmSync, existsSync, copyFileSync } from "node:fs";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
// import { dirname, relative } from "node:path";
import { dirname } from "node:path";
import { isPythonFile } from "../../debt-ratchet/debtPython.ts";
import { listFilesToScan } from "../../debt-ratchet/debtRatchetReportScan.ts";
// import { getTestSnapshotPath, addPutBackFiles } from "./lapState.ts";
import { getTestSnapshotPath } from "./lapState.ts";
// import { type ChangedFile, type FileTexts, type TestChanges, listChangedFiles } from "./testGuard.ts";
import { type ChangedFile, type FileTexts, type NameCounts, type TestChanges, removeCount } from "./testGuard.ts";
import { readTestFacts } from "./testFacts.ts";
import { listChangedFiles } from "./testGuardChangedFiles.ts";
// import { findUnmovedNames, removeLoopNames, removeRenames, listSharedNames } from "./testGuardPart2.ts";
import { findUnmovedNames, removeLoopNames, listSharedNames } from "./testGuardPart2.ts";
// import { removeRenames } from "./testGuardPart5.ts";
import { removeRenames, listViews, listGoneViews } from "./testGuardPart5.ts";
// import { listCauses, listLostByFile, listTurnedOnByFile, listReceivers } from "./testGuardPart3.ts";
import { listCauses, listLostByFile, listTurnedOnByFile } from "./testGuardPart3.ts";

function listPaths(changedFiles: ChangedFile[]): string[] {
    const filePaths: string[] = [];
    for (const file of changedFiles)
        filePaths.push(file.filePath);
    return filePaths;
}

// function addReceivers(filePaths: string[], lines: string[], receivers: ChangedFile[]): void {
//     for (const file of receivers) {
//         filePaths.push(file.filePath);
//         // lines.push(`left for you: ${file.filePath}: it took tests from a restored file, so it is back to its old text.`);
//         lines.push(`left for you: ${file.filePath}: it took or gave tests of a restored file, so it is back to its old text.`);
//     }
// }

// The names that a file of both texts holds live in both. The other copy of a duplicate stays there.
function listKeptNames(before: FileTexts, after: FileTexts): Set<string> {
    const keptNames = new Set<string>();
    const beforeFacts = readTestFacts(before);
    const afterFacts = readTestFacts(after);
    for (const filePath of Object.keys(afterFacts)) {
        const isInBefore = filePath in beforeFacts;
        if (!isInBefore)
            continue;
        const namesBefore = new Set<string>();
        for (const liveTest of beforeFacts[filePath].liveTests)
            namesBefore.add(liveTest.name);
        for (const liveTest of afterFacts[filePath].liveTests) {
            const isHeldInBoth = namesBefore.has(liveTest.name);
            if (isHeldInBoth)
                keptNames.add(liveTest.name);
        }
    }
    return keptNames;
}

// A removed file that held a duplicate loses nothing when the other copy is still live in its own file.
// A view with more off tests stays: its duplicate may be turned off in a new path.
function removeDuplicatesOfRemovedFiles(before: FileTexts, after: FileTexts, views: ChangedFile[], lostNames: NameCounts): void {
    const hasLostNames = lostNames.size > 0;
    if (!hasLostNames)
        return;
    const keptNames = listKeptNames(before, after);
    for (const view of views) {
        const isRemoved = !(view.filePath in after);
        if (!isRemoved)
            continue;
        if (view.hasMoreOffTests)
            continue;
        for (const [name, count] of view.before) {
            const isKept = keptNames.has(name);
            if (isKept)
                removeCount(lostNames, name, count);
        }
    }
}

export function findTestChanges(before: FileTexts, after: FileTexts): TestChanges {
    const changedFiles = listChangedFiles(before, after);
    const { lostNames, newNames } = findUnmovedNames(changedFiles);
    // removeLoopNames(changedFiles, lostNames, newNames);
    // removeRenames(changedFiles, listSharedNames(before, lostNames), lostNames, newNames);
    // const { causeFiles, lines } = listCauses(changedFiles, listLostByFile(changedFiles, lostNames, newNames), listTurnedOnByFile(changedFiles, newNames));
    const sharedNames = listSharedNames(before, lostNames);
    const views = listViews(changedFiles, sharedNames);
    const goneViews = listGoneViews(changedFiles, views);
    removeDuplicatesOfRemovedFiles(before, after, goneViews, lostNames);
    removeLoopNames(goneViews, lostNames, newNames);
    // removeRenames(views, sharedNames, lostNames, newNames);
    removeRenames(goneViews, sharedNames, lostNames, newNames);
    const { causeFiles, lines } = listCauses(changedFiles, listLostByFile(changedFiles, goneViews, lostNames, newNames), listTurnedOnByFile(changedFiles, newNames));
    const filePaths = listPaths(causeFiles);
    // The receiver loop moved to addReceivers.
    // addReceivers(filePaths, lines, listReceivers(changedFiles, causeFiles));
    return { filePaths: filePaths.sort(), lines };
}

export function readFileTexts(repoRoot: string): FileTexts {
    const texts: FileTexts = {};
    for (const filePath of listFilesToScan(repoRoot)) {
        // const isCode = filePath.endsWith(".ts");
        const isCode = filePath.endsWith(".ts") || isPythonFile(filePath);
        if (isCode)
            texts[filePath] = readFileSync(filePath, "utf8");
    }
    return texts;
}

export function writeTestSnapshot(repoRoot: string): void {
    const snapshotPath = getTestSnapshotPath(repoRoot);
    mkdirSync(dirname(snapshotPath), { recursive: true });
    writeFileSync(snapshotPath, JSON.stringify(readFileTexts(repoRoot)));
}

// checkDebt.ts reports a lost test, so no file is put back now.
// // A file that is not in the snapshot is new, so the undo removes it.
// function resetFile(filePath: string, oldText: string | undefined): void {
//     if (oldText === undefined) {
//         rmSync(filePath);
//         return;
//     }
//     mkdirSync(dirname(filePath), { recursive: true });
//     writeFileSync(filePath, oldText);
// }
//
// // Keeps the undone text. No runner or scan reads .rejected files.
// function saveRejectedText(repoRoot: string, filePath: string): string {
//     const isOnDisk = existsSync(filePath);
//     if (!isOnDisk)
//         return "No rejected text: the helper removed the file.";
//     const copyStem = `${dirname(getTestSnapshotPath(repoRoot))}/rejected/${relative(repoRoot, filePath)}`;
//     let copyNumber = 1;
//     while (existsSync(`${copyStem}.${copyNumber}.rejected`))
//         copyNumber++;
//     const copyPath = `${copyStem}.${copyNumber}.rejected`;
//     mkdirSync(dirname(copyPath), { recursive: true });
//     copyFileSync(filePath, copyPath);
//     return `Rejected text: ${copyPath}`;
// }
//
// function addRejectedNote(lines: string[], filePath: string, note: string): void {
//     for (let index = 0; index < lines.length; index++) {
//         const isLineOfFile = lines[index].startsWith(`left for you: ${filePath}:`);
//         if (isLineOfFile)
//             lines[index] = `${lines[index]}. ${note}`;
//     }
// }
//
// // The snapshot moves forward after the check, so the next change is compared with a checked state.
// export function resetTestChanges(repoRoot: string): string[] {
//     const before = JSON.parse(readFileSync(getTestSnapshotPath(repoRoot), "utf8")) as FileTexts;
//     const { filePaths, lines } = findTestChanges(before, readFileTexts(repoRoot));
//     for (const filePath of filePaths) {
//         addRejectedNote(lines, filePath, saveRejectedText(repoRoot, filePath));
//         resetFile(filePath, before[filePath]);
//     }
//     addPutBackFiles(repoRoot, filePaths);
//     writeTestSnapshot(repoRoot);
//     return lines;
// }
