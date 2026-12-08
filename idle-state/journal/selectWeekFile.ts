import { containsEntry, findDay, findSession } from "./addToJournal.ts";
import type { Journal, JournalAddition, JournalDay, JournalEntry } from "./journalEntry.ts";
import { getLastDay, renderJournal } from "./renderJournal.ts";
import { createWeekFile, getWeekFileName } from "./weekFileStore.ts";
import type { WeekFile } from "./weekFileStore.ts";

// The Mermaid Editor stops at 1500 arrows. The gap leaves room for one more addition.
function getArrowLimit(): number {
    return 1350;
}

function containsStoredEntry(files: WeekFile[], addition: JournalAddition, entry: JournalEntry): boolean {
    for (const file of files) {
        const day = findDay(file.journal, addition.date);
        const session = day ? findSession(day, addition.session.sessionId) : undefined;
        if (session) {
            const isStored = containsEntry(session, entry);
            if (isStored)
                return true;
        }
    }
    return false;
}

export function filterNewEntries(files: WeekFile[], addition: JournalAddition): JournalEntry[] {
    const newEntries: JournalEntry[] = [];
    for (const entry of addition.session.items) {
        const isStored = containsStoredEntry(files, addition, entry);
        if (!isStored)
            newEntries.push(entry);
    }
    return newEntries;
}

// The newest file that holds the date, or else the newest file.
function findTargetFile(files: WeekFile[], date: string): WeekFile | undefined {
    for (let index = files.length - 1; index >= 0; index -= 1) {
        const day = findDay(files[index].journal, date);
        if (day)
            return files[index];
    }
    return files[files.length - 1];
}

function countArrows(journal: Journal): number {
    let numberOfArrows = 0;
    for (const line of renderJournal(journal).split("\n")) {
        const isArrow = /^ {2}\w+ --> \w+$/.test(line);
        if (isArrow)
            numberOfArrows += 1;
    }
    return numberOfArrows;
}

// A late entry for an older day never starts a new file.
function isSplitNeeded(newestFile: WeekFile, targetFile: WeekFile, date: string): boolean {
    if (targetFile !== newestFile)
        return false;
    const lastDay = getLastDay(newestFile.journal);
    if (date < lastDay.date)
        return false;
    return countArrows(newestFile.journal) > getArrowLimit();
}

// Moves the last day, or else the newest chat of the only day. A one chat file moves nothing.
function moveLastPart(oldJournal: Journal): JournalDay[] {
    if (oldJournal.days.length > 1)
        return oldJournal.days.splice(-1);
    const onlyDay = getLastDay(oldJournal);
    if (onlyDay.sessions.length > 1)
        return [{ date: onlyDay.date, sessions: onlyDay.sessions.splice(-1) }];
    return [];
}

// The notice names the first day of the new file. An empty new file starts with the added date.
function splitWeekFile(files: WeekFile[], oldFile: WeekFile, week: string, addedDate: string): WeekFile {
    const newFile = createWeekFile(files);
    newFile.journal.days = moveLastPart(oldFile.journal);
    const noticeDate = newFile.journal.days[0]?.date ?? addedDate;
    const diagramPath = `.claude_hooks/journal/${getWeekFileName(week, newFile.number, "mmd")}`;
    oldFile.journal.notice = { date: noticeDate, diagramPath };
    oldFile.isChanged = true;
    return newFile;
}

export function selectWeekFile(files: WeekFile[], week: string, date: string): WeekFile {
    const targetFile = findTargetFile(files, date);
    if (!targetFile)
        return createWeekFile(files);
    const isSplit = isSplitNeeded(files[files.length - 1], targetFile, date);
    if (isSplit)
        return splitWeekFile(files, targetFile, week, date);
    return targetFile;
}
