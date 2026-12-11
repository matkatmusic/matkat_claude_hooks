import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import {
    addAll,
    createAddition,
    createEntries,
    createProject,
    createSmallAddition,
    createSplitChatProject,
    createSplitDaysProject,
    getJournalFolder,
    listDates,
    listJournalFileNames,
    listSessions,
    readWeekJournal,
} from "./weekFileTestHelpers.ts";

// function test_listJournalFileNamesIgnoresFilesThatDoNotStartWithJournal(): void {
//     // add one addition, then put a lock file in the journal folder
//     const projectRoot = createProject();
//     addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
//     writeFileSync(join(getJournalFolder(projectRoot), "other.lock"), "");
//     // the lock file is not listed
//     assert.deepEqual(listJournalFileNames(projectRoot), ["journal-2029-12-31-1.json", "journal-2029-12-31-1.mmd"]);
// }

// function test_listJournalFileNamesReturnsNamesInSortedOrder(): void {
//     // make a project whose days split into two week files
//     const projectRoot = createSplitDaysProject();
//     // the four names are sorted
//     assert.deepEqual(listJournalFileNames(projectRoot), [
//         "journal-2029-12-31-1.json",
//         "journal-2029-12-31-1.mmd",
//         "journal-2029-12-31-2.json",
//         "journal-2029-12-31-2.mmd",
//     ]);
// }

// function test_listDatesWithNoDaysReturnsAnEmptyList(): void {
//     // list the dates of no days
//     const dates = listDates([]);
//     // the list is empty
//     assert.deepEqual(dates, []);
// }

// function test_listDatesReturnsTheDatesInOrder(): void {
//     // add two additions on two days
//     const projectRoot = createProject();
//     addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1), createSmallAddition("2030-01-02", "b", "10:00", 2)]);
//     // the dates come back in the order of the days
//     assert.deepEqual(listDates(readWeekJournal(projectRoot, 1).days), ["2030-01-01", "2030-01-02"]);
// }

// function test_listSessionsWithNoDaysReturnsAnEmptyList(): void {
//     // list the sessions of a journal with no days
//     const lines = listSessions({ days: [] });
//     // the list is empty
//     assert.deepEqual(lines, []);
// }

// function test_listSessionsWritesDateNameAndEntryCount(): void {
//     // add one session with 3 entries
//     const projectRoot = createProject();
//     addAll(projectRoot, [createAddition("2030-01-01", "a", "09:00", createEntries(3, 1))]);
//     // the line holds the date, the chat name and the count
//     assert.deepEqual(listSessions(readWeekJournal(projectRoot, 1)), ["2030-01-01 chat a 3"]);
// }

function test_createSplitDaysProjectPutsTheFirstDayInWeekFileOne(): void {
    // make the split days project
    const projectRoot = createSplitDaysProject();
    // week file 1 holds only 2029-12-31
    assert.deepEqual(listDates(readWeekJournal(projectRoot, 1).days), ["2029-12-31"]);
}

function test_createSplitDaysProjectPutsTheLaterDaysInWeekFileTwo(): void {
    // make the split days project
    const projectRoot = createSplitDaysProject();
    // week file 2 holds 2030-01-01 and 2030-01-02
    assert.deepEqual(listDates(readWeekJournal(projectRoot, 2).days), ["2030-01-01", "2030-01-02"]);
}

function test_createSplitChatProjectSplitsTheChatAcrossTwoWeekFiles(): void {
    // make the split chat project
    const projectRoot = createSplitChatProject();
    // week file 1 holds 1360 entries of chat a and week file 2 holds the rest
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 1)), ["2030-01-01 chat a 1360"]);
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 2)), ["2030-01-01 chat a 1"]);
}

// test("listJournalFileNames ignores files that do not start with journal", test_listJournalFileNamesIgnoresFilesThatDoNotStartWithJournal);
// test("listJournalFileNames returns names in sorted order", test_listJournalFileNamesReturnsNamesInSortedOrder);
// test("listDates with no days returns an empty list", test_listDatesWithNoDaysReturnsAnEmptyList);
// test("listDates returns the dates in order", test_listDatesReturnsTheDatesInOrder);
// test("listSessions with no days returns an empty list", test_listSessionsWithNoDaysReturnsAnEmptyList);
// test("listSessions writes the date, name and entry count", test_listSessionsWritesDateNameAndEntryCount);
test("createSplitDaysProject puts the first day in week file 1", test_createSplitDaysProjectPutsTheFirstDayInWeekFileOne);
test("createSplitDaysProject puts the later days in week file 2", test_createSplitDaysProjectPutsTheLaterDaysInWeekFileTwo);
test("createSplitChatProject splits the chat across two week files", test_createSplitChatProjectSplitsTheChatAcrossTwoWeekFiles);
