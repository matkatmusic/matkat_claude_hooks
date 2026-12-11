// test-helpers
import { strict as assert } from "node:assert";
import { addToJournal } from "./addToJournal.ts";
import { EntryKind } from "./journalEntry.ts";
import type { Journal, JournalAddition, JournalEntry } from "./journalEntry.ts";
import { renderJournal } from "./renderJournal.ts";

export function createEntry(time: string, sentence: string): JournalEntry {
    return { time, sentence, kind: EntryKind.Work, proof: "abc1234" };
}

export function createAddition(date: string, sessionId: string, startTime: string, entry: JournalEntry): JournalAddition {
    const sessionName = `chat ${sessionId.slice(0, 1)}`;
    return { date, session: { sessionId, sessionName, startTime, items: [entry] } };
}

export function createFirstAddition(): JournalAddition {
    const entry = createEntry("09:05", "Did the first thing.");
    return createAddition("2030-01-01", "aaaaaaaa-1111", "09:00", entry);
}

export function createSecondSessionAddition(): JournalAddition {
    const entry = createEntry("10:05", "Second chat work.");
    return createAddition("2030-01-01", "bbbbbbbb-2222", "10:00", entry);
}

export function createSecondDateAddition(): JournalAddition {
    const entry = createEntry("08:05", "Next date work.");
    return createAddition("2030-01-02", "cccccccc-3333", "08:00", entry);
}

export function createLaterEntryAddition(time: string): JournalAddition {
    const entry = createEntry(time, "Did more.");
    return createAddition("2030-01-01", "aaaaaaaa-1111", "09:00", entry);
}

export function createMarkedAddition(): JournalAddition {
    const addition = createFirstAddition();
    addition.session.items[0].notVerified = "no commit with this hash";
    return addition;
}

export function buildJournal(additions: JournalAddition[]): Journal {
    const journal: Journal = { days: [] };
    for (const addition of additions) {
        const copy = structuredClone(addition);
        addToJournal(journal, copy);
    }
    return journal;
}

export function renderAdditions(additions: JournalAddition[]): string {
    const journal = buildJournal(additions);
    return renderJournal(journal);
}

export function assertHasLines(diagram: string, wantedLines: string[]): void {
    const lines = diagram.split("\n");
    for (const wantedLine of wantedLines) {
        const hasLine = lines.includes(wantedLine);
        assert.ok(hasLine, `missing line: ${wantedLine}`);
    }
}

export function assertLacksText(diagram: string, text: string): void {
    const hasText = diagram.includes(text);
    assert.equal(hasText, false, `unwanted text: ${text}`);
}

export function assertAdditionsThrow(additions: JournalAddition[], message: RegExp): void {
    const build = buildJournal.bind(null, additions);
    assert.throws(build, message);
}
