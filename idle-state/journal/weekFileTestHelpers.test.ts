import { test } from "node:test";
import { strict as assert } from "node:assert";
import { EntryKind } from "./journalEntry.ts";
import type { JournalEntry } from "./journalEntry.ts";
import {
    createAddition,
    createBigAddition,
    createEntries,
    createSmallAddition,
    getFirstNoticePath,
    getTestWeek,
} from "./weekFileTestHelpers.ts";

// function getSentences(entries: JournalEntry[]): string[] {
//     const sentences: string[] = [];
//     for (const entry of entries)
//         sentences.push(entry.sentence);
//     return sentences;
// }

// function test_getTestWeekReturnsTheMondayDate(): void {
//     // call the function
//     const week = getTestWeek();
//     // the week is the Monday 2029-12-31
//     assert.equal(week, "2029-12-31");
// }

// function test_getFirstNoticePathNamesTheSecondWeekFileDiagram(): void {
//     // call the function
//     const path = getFirstNoticePath();
//     // the path points to the diagram of week file number 2
//     assert.equal(path, ".claude_hooks/journal/journal-2029-12-31-2.mmd");
// }

// function test_createEntriesReturnsTheRequestedCount(): void {
//     // ask for 3 entries
//     const entries = createEntries(3, 5);
//     // 3 entries come back
//     assert.equal(entries.length, 3);
// }

// function test_createEntriesNumbersSentencesFromTheFirstNumber(): void {
//     // ask for 3 entries that start at number 5
//     const entries = createEntries(3, 5);
//     // the sentences are numbered 5, 6, 7
//     assert.deepEqual(getSentences(entries), ["Entry 5.", "Entry 6.", "Entry 7."]);
// }

// function test_createEntriesWithCountZeroReturnsNoEntries(): void {
//     // ask for 0 entries
//     const entries = createEntries(0, 1);
//     // the list is empty
//     assert.deepEqual(entries, []);
// }

// function test_createEntriesGivesEachEntryWorkKindAndProof(): void {
//     // ask for 1 entry
//     const [entry] = createEntries(1, 1);
//     // the entry has the fixed time, kind and proof
//     assert.deepEqual(entry, { time: "12:00", sentence: "Entry 1.", kind: EntryKind.Work, proof: "abc1234" });
// }

// function test_createAdditionNamesTheSessionFromTheLetter(): void {
//     // make an addition with the letter "q"
//     const addition = createAddition("2030-01-01", "q", "09:30", []);
//     // the session id repeats the letter 8 times and the name has the letter
//     assert.equal(addition.session.sessionId, "qqqqqqqq-1111");
//     assert.equal(addition.session.sessionName, "chat q");
// }

// function test_createAdditionKeepsDateStartTimeAndItems(): void {
//     // make an addition with one entry
//     const items = createEntries(1, 1);
//     const addition = createAddition("2030-01-01", "q", "09:30", items);
//     // the date, start time and items are the ones given
//     assert.equal(addition.date, "2030-01-01");
//     assert.equal(addition.session.startTime, "09:30");
//     assert.equal(addition.session.items, items);
// }

// function test_createSmallAdditionHoldsExactlyOneEntry(): void {
//     // make a small addition numbered 42
//     const addition = createSmallAddition("2030-01-01", "a", "09:00", 42);
//     // it holds one entry with the number 42
//     assert.deepEqual(getSentences(addition.session.items), ["Entry 42."]);
// }

// function test_createBigAdditionHolds1360Entries(): void {
//     // make a big addition
//     const addition = createBigAddition("2030-01-01");
//     // it holds 1360 entries, from Entry 1 to Entry 1360
//     assert.equal(addition.session.items.length, 1360);
//     assert.equal(addition.session.items[0].sentence, "Entry 1.");
//     assert.equal(addition.session.items[1359].sentence, "Entry 1360.");
// }

// function test_createBigAdditionUsesChatAAtNineOClock(): void {
//     // make a big addition
//     const addition = createBigAddition("2030-01-01");
//     // the session is chat a at 09:00
//     assert.equal(addition.session.sessionName, "chat a");
//     assert.equal(addition.session.startTime, "09:00");
// }

// test("getTestWeek returns the Monday date", test_getTestWeekReturnsTheMondayDate);
// test("getFirstNoticePath names the diagram of week file 2", test_getFirstNoticePathNamesTheSecondWeekFileDiagram);
// test("createEntries returns the requested count", test_createEntriesReturnsTheRequestedCount);
// test("createEntries numbers sentences from the first number", test_createEntriesNumbersSentencesFromTheFirstNumber);
// test("createEntries with count 0 returns no entries", test_createEntriesWithCountZeroReturnsNoEntries);
// test("createEntries gives each entry the work kind and proof", test_createEntriesGivesEachEntryWorkKindAndProof);
// test("createAddition names the session from the letter", test_createAdditionNamesTheSessionFromTheLetter);
// test("createAddition keeps the date, start time and items", test_createAdditionKeepsDateStartTimeAndItems);
// test("createSmallAddition holds exactly one entry", test_createSmallAdditionHoldsExactlyOneEntry);
// test("createBigAddition holds 1360 entries", test_createBigAdditionHolds1360Entries);
// test("createBigAddition uses chat a at 09:00", test_createBigAdditionUsesChatAAtNineOClock);
