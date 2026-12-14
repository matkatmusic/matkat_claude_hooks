import { basename, dirname, join } from "node:path";
import { type ChangedFile, type NameCounts, readCount, removeCount } from "./testGuard.ts";
import { listNewOffTitles } from "./testGuardChangedFiles.ts";
import { isDropped, findNewName } from "./testGuardPart2.ts";
import { isGained } from "./testGuardPart2.ts";

// A shared name is in more than one file, so it cannot link an old file to a new one.
function isTakenFrom(newFile: ChangedFile, oldFile: ChangedFile, sharedNames: Set<string>): boolean {
    for (const name of oldFile.before.keys()) {
        const isOwnName = !sharedNames.has(name);
        const isMovedOut = isDropped(oldFile, name);
        const isHere = isGained(newFile, name);
        const isTaken = isOwnName && isMovedOut && isHere;
        if (isTaken)
            return true;
    }
    return false;
}

// Two paths with one key differ only in case and separator characters, as after a rename.
function formatPathKey(filePath: string): string {
    const lowerName = basename(filePath).toLowerCase();
    const fileName = lowerName.replace(/[^a-z0-9]/g, "");
    return join(dirname(filePath), fileName);
}

function isNewPathOf(file: ChangedFile, oldFile: ChangedFile, sharedNames: Set<string>): boolean {
    const isNewFile = file.liveBefore.length === 0;
    const isOtherFile = file !== oldFile;
    const isCandidate = isNewFile && isOtherFile;
    if (!isCandidate)
        return false;
    const isSameKey = formatPathKey(file.filePath) === formatPathKey(oldFile.filePath);
    const isTaker = isTakenFrom(file, oldFile, sharedNames);
    return isSameKey || isTaker;
}

function addTests(view: ChangedFile, holder: ChangedFile): void {
    for (const [name, count] of holder.after)
        view.after.set(name, readCount(view.after, name) + count);
    for (const title of holder.commentedAfter)
        view.commentedAfter.add(title);
    view.offTitlesAfter.push(...holder.offTitlesAfter);
}

// An off test from before stays off in a new path, so it is compared with the old file.
function setOffTests(view: ChangedFile): void {
    view.newOffTitles = listNewOffTitles(view.offTitlesBefore, view.offTitlesAfter);
    view.hasMoreOffTests = view.offTitlesAfter.length > view.offTitlesBefore.length;
}

// The view is the file with the tests of its new paths counted as its own. It shares the before counts.
function createView(file: ChangedFile, changedFiles: ChangedFile[], sharedNames: Set<string>): ChangedFile {
    const view: ChangedFile = { ...file, after: new Map(), commentedAfter: new Set(), offTitlesAfter: [] };
    addTests(view, file);
    for (const other of changedFiles) {
        const isNewPath = isNewPathOf(other, file, sharedNames);
        if (isNewPath)
            addTests(view, other);
    }
    setOffTests(view);
    return view;
}

export function listViews(changedFiles: ChangedFile[], sharedNames: Set<string>): ChangedFile[] {
    const views: ChangedFile[] = [];
    for (const file of changedFiles)
        views.push(createView(file, changedFiles, sharedNames));
    return views;
}

// For a split or a loop name, only a file with no test left counts its new paths.
export function listGoneViews(changedFiles: ChangedFile[], views: ChangedFile[]): ChangedFile[] {
    const goneViews: ChangedFile[] = [];
    for (const [index, file] of changedFiles.entries()) {
        const isGone = file.liveAfter.length === 0;
        goneViews.push(isGone ? views[index] : file);
    }
    return goneViews;
}

function isSkippedNow(view: ChangedFile, name: string): boolean {
    for (const liveTest of view.liveBefore) {
        const isSameName = liveTest.name === name;
        const isNewOff = view.newOffTitles.has(liveTest.title);
        const isSkipped = isSameName && isNewOff;
        if (isSkipped)
            return true;
    }
    return false;
}

// A commented copy from before is not a test that was turned off now.
function isNewlyCommented(view: ChangedFile, name: string): boolean {
    for (const liveTest of view.liveBefore) {
        const isSameName = liveTest.name === name;
        const isCommentedAfter = view.commentedAfter.has(liveTest.title);
        const wasCommented = view.commentedBefore.has(liveTest.title);
        const isCommented = isSameName && isCommentedAfter && !wasCommented;
        if (isCommented)
            return true;
    }
    return false;
}

// A test that is turned off is not renamed.
function isRenameSpot(view: ChangedFile, name: string, lostNames: NameCounts): boolean {
    const isLost = lostNames.has(name);
    const isDroppedHere = isDropped(view, name);
    const isCommented = isNewlyCommented(view, name);
    const isSkipped = isSkippedNow(view, name);
    // More off tests also covers a test that is turned off under a new title.
    const isTurnedOff = isCommented || isSkipped || view.hasMoreOffTests;
    return isLost && isDroppedHere && !isTurnedOff;
}

// The file is taken off the list of files that lost the name.
function removeRenamedCounts(view: ChangedFile, name: string, newName: string, lostNames: NameCounts, newNames: NameCounts): void {
    removeCount(newNames, newName, 1);
    removeCount(lostNames, name, 1);
    const droppedCount = readCount(view.before, name) - readCount(view.after, name);
    removeCount(view.before, name, droppedCount);
}

// A dropped shared name is a rename when its view gained a new name.
export function removeRenames(views: ChangedFile[], sharedNames: Set<string>, lostNames: NameCounts, newNames: NameCounts): void {
    for (const name of sharedNames) {
        for (const view of views) {
            const isSpot = isRenameSpot(view, name, lostNames);
            if (!isSpot)
                continue;
            const newName = findNewName(view, newNames);
            if (newName !== undefined)
                removeRenamedCounts(view, name, newName, lostNames, newNames);
        }
    }
}
