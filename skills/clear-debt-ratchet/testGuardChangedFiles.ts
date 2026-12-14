// Reads the tests of each file that a lap changed, before and after.
import { readTestFacts, type TestFacts } from "./testFacts.ts";
import { countNames, type ChangedFile, type FileTexts } from "./testGuard.ts";

// function listNewOffTitles(oldTitles: string[], newTitles: string[]): Set<string> {
export function listNewOffTitles(oldTitles: string[], newTitles: string[]): Set<string> {
    const newOffTitles = new Set(newTitles);
    for (const title of oldTitles)
        newOffTitles.delete(title);
    return newOffTitles;
}

function readChangedFile(filePath: string, oldFacts: TestFacts, newFacts: TestFacts): ChangedFile {
    const liveBefore = oldFacts.liveTests;
    const liveAfter = newFacts.liveTests;
    const counts = { before: countNames(liveBefore), after: countNames(liveAfter), liveBefore, liveAfter };
    const comments = { commentedBefore: new Set(oldFacts.commentedTitles), commentedAfter: new Set(newFacts.commentedTitles) };
    const offTests = { hasMoreOffTests: newFacts.offTitles.length > oldFacts.offTitles.length, hasFewerOffTests: newFacts.offTitles.length < oldFacts.offTitles.length };
    const offTitles = { offTitlesBefore: oldFacts.offTitles, offTitlesAfter: newFacts.offTitles };
    // return { filePath, ...counts, ...comments, ...offTests, newOffTitles: listNewOffTitles(oldFacts.offTitles, newFacts.offTitles) };
    return { filePath, ...counts, ...comments, ...offTests, ...offTitles, newOffTitles: listNewOffTitles(oldFacts.offTitles, newFacts.offTitles) };
}

// function listChangedPaths(before: FileTexts, after: FileTexts): string[] {
export function listChangedPaths(before: FileTexts, after: FileTexts): string[] {
    const changedPaths: string[] = [];
    for (const filePath of new Set([...Object.keys(before), ...Object.keys(after)])) {
        const isChanged = before[filePath] !== after[filePath];
        if (isChanged)
            changedPaths.push(filePath);
    }
    return changedPaths;
}

// A file that is new or removed has an empty text on the other side.
function selectTexts(texts: FileTexts, filePaths: string[]): FileTexts {
    const selectedTexts: FileTexts = {};
    for (const filePath of filePaths)
        selectedTexts[filePath] = texts[filePath] ?? "";
    return selectedTexts;
}

export function listChangedFiles(before: FileTexts, after: FileTexts): ChangedFile[] {
    const changedPaths = listChangedPaths(before, after);
    const oldFacts = readTestFacts(selectTexts(before, changedPaths));
    const newFacts = readTestFacts(selectTexts(after, changedPaths));
    const changedFiles: ChangedFile[] = [];
    for (const filePath of changedPaths)
        changedFiles.push(readChangedFile(filePath, oldFacts[filePath], newFacts[filePath]));
    return changedFiles;
}
