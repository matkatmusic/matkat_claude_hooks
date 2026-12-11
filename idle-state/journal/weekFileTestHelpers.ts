// test-helpers
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EntryKind } from "./journalEntry.ts";
import type { Journal, JournalAddition, JournalDay, JournalEntry } from "./journalEntry.ts";
import { updateJournalFiles } from "./updateJournal.ts";

// 2029-12-31 is a Monday. 2030-01-01 and 2030-01-02 are in the same week.
export function getTestWeek(): string {
    return "2029-12-31";
}

// 1360 entries draw more arrows than the limit of one week file.
function getBigEntryCount(): number {
    return 1360;
}

export function getFirstNoticePath(): string {
    return `.claude_hooks/journal/journal-${getTestWeek()}-2.mmd`;
}

export function createEntries(count: number, firstNumber: number): JournalEntry[] {
    const entries: JournalEntry[] = [];
    for (let number = firstNumber; number < firstNumber + count; number += 1)
        entries.push({ time: "12:00", sentence: `Entry ${number}.`, kind: EntryKind.Work, proof: "abc1234" });
    return entries;
}

export function createAddition(date: string, letter: string, startTime: string, items: JournalEntry[]): JournalAddition {
    const sessionId = `${letter.repeat(8)}-1111`;
    return { date, session: { sessionId, sessionName: `chat ${letter}`, startTime, items } };
}

export function createSmallAddition(date: string, letter: string, startTime: string, number: number): JournalAddition {
    return createAddition(date, letter, startTime, createEntries(1, number));
}

export function createBigAddition(date: string): JournalAddition {
    return createAddition(date, "a", "09:00", createEntries(getBigEntryCount(), 1));
}

export function createProject(): string {
    return mkdtempSync(join(tmpdir(), "journal-project-"));
}

export function getJournalFolder(projectRoot: string): string {
    return join(projectRoot, ".claude_hooks", "journal");
}

export function writeInput(projectRoot: string, addition: unknown, inputName: string): string {
    const inputFile = join(projectRoot, inputName);
    writeFileSync(inputFile, JSON.stringify(addition));
    return inputFile;
}

export function addAll(projectRoot: string, additions: JournalAddition[]): void {
    for (const addition of additions)
        updateJournalFiles(projectRoot, writeInput(projectRoot, addition, "input.json"));
}

export function readWeekJournal(projectRoot: string, number: number): Journal {
    const file = join(getJournalFolder(projectRoot), `journal-${getTestWeek()}-${number}.json`);
    return JSON.parse(readFileSync(file, "utf8"));
}

export function readWeekDiagram(projectRoot: string, number: number): string {
    return readFileSync(join(getJournalFolder(projectRoot), `journal-${getTestWeek()}-${number}.mmd`), "utf8");
}

// The week files, without the lock file.
export function listJournalFileNames(projectRoot: string): string[] {
    const names: string[] = [];
    for (const name of readdirSync(getJournalFolder(projectRoot))) {
        const isJournalFile = name.startsWith("journal-");
        if (isJournalFile)
            names.push(name);
    }
    return names.sort();
}

export function listDates(days: JournalDay[]): string[] {
    const dates: string[] = [];
    for (const day of days)
        dates.push(day.date);
    return dates;
}

// One line for each session: "<date> <chat name> <number of entries>".
export function listSessions(journal: Journal): string[] {
    const lines: string[] = [];
    for (const day of journal.days) {
        for (const session of day.sessions)
            lines.push(`${day.date} ${session.sessionName} ${session.items.length}`);
    }
    return lines;
}

export function createSplitDaysProject(): string {
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2029-12-31", "b", "08:00", 1), createBigAddition("2030-01-01")]);
    addAll(projectRoot, [createSmallAddition("2030-01-02", "c", "08:00", 2)]);
    return projectRoot;
}

export function createSplitChatProject(): string {
    const projectRoot = createProject();
    addAll(projectRoot, [createBigAddition("2030-01-01"), createSmallAddition("2030-01-01", "a", "09:00", 9000)]);
    return projectRoot;
}
