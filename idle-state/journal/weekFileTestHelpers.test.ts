import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EntryKind } from "./journalEntry.ts";
import type { JournalEntry } from "./journalEntry.ts";
import {
    addAll,
    createAddition,
    createBigAddition,
    createEntries,
    createProject,
    createSmallAddition,
    createSplitChatProject,
    createSplitDaysProject,
    getFirstNoticePath,
    getJournalFolder,
    getTestWeek,
    listDates,
    listJournalFileNames,
    listSessions,
    readWeekDiagram,
    readWeekJournal,
    writeInput,
} from "./weekFileTestHelpers.ts";

function getSentence(entry: JournalEntry): string {
    return entry.sentence;
}

function test_getTestWeekReturnsTheMondayDate(): void {
    // call the function
    const week = getTestWeek();
    // the week is the Monday 2029-12-31
    assert.equal(week, "2029-12-31");
}

function test_getFirstNoticePathNamesTheSecondWeekFileDiagram(): void {
    // call the function
    const path = getFirstNoticePath();
    // the path points to the diagram of week file number 2
    assert.equal(path, ".claude_hooks/journal/journal-2029-12-31-2.mmd");
}

function test_createEntriesReturnsTheRequestedCount(): void {
    // ask for 3 entries
    const entries = createEntries(3, 5);
    // 3 entries come back
    assert.equal(entries.length, 3);
}

function test_createEntriesNumbersSentencesFromTheFirstNumber(): void {
    // ask for 3 entries that start at number 5
    const entries = createEntries(3, 5);
    // the sentences are numbered 5, 6, 7
    assert.deepEqual(entries.map(getSentence), ["Entry 5.", "Entry 6.", "Entry 7."]);
}

function test_createEntriesWithCountZeroReturnsNoEntries(): void {
    // ask for 0 entries
    const entries = createEntries(0, 1);
    // the list is empty
    assert.deepEqual(entries, []);
}

function test_createEntriesGivesEachEntryWorkKindAndProof(): void {
    // ask for 1 entry
    const [entry] = createEntries(1, 1);
    // the entry has the fixed time, kind and proof
    assert.deepEqual(entry, { time: "12:00", sentence: "Entry 1.", kind: EntryKind.Work, proof: "abc1234" });
}

function test_createAdditionNamesTheSessionFromTheLetter(): void {
    // make an addition with the letter "q"
    const addition = createAddition("2030-01-01", "q", "09:30", []);
    // the session id repeats the letter 8 times and the name has the letter
    assert.equal(addition.session.sessionId, "qqqqqqqq-1111");
    assert.equal(addition.session.sessionName, "chat q");
}

function test_createAdditionKeepsDateStartTimeAndItems(): void {
    // make an addition with one entry
    const items = createEntries(1, 1);
    const addition = createAddition("2030-01-01", "q", "09:30", items);
    // the date, start time and items are the ones given
    assert.equal(addition.date, "2030-01-01");
    assert.equal(addition.session.startTime, "09:30");
    assert.equal(addition.session.items, items);
}

function test_createSmallAdditionHoldsExactlyOneEntry(): void {
    // make a small addition numbered 42
    const addition = createSmallAddition("2030-01-01", "a", "09:00", 42);
    // it holds one entry with the number 42
    assert.deepEqual(addition.session.items.map(getSentence), ["Entry 42."]);
}

function test_createBigAdditionHolds1360Entries(): void {
    // make a big addition
    const addition = createBigAddition("2030-01-01");
    // it holds 1360 entries, from Entry 1 to Entry 1360
    assert.equal(addition.session.items.length, 1360);
    assert.equal(addition.session.items[0].sentence, "Entry 1.");
    assert.equal(addition.session.items[1359].sentence, "Entry 1360.");
}

function test_createBigAdditionUsesChatAAtNineOClock(): void {
    // make a big addition
    const addition = createBigAddition("2030-01-01");
    // the session is chat a at 09:00
    assert.equal(addition.session.sessionName, "chat a");
    assert.equal(addition.session.startTime, "09:00");
}

function test_createProjectMakesAnExistingFolder(): void {
    // make a project
    const projectRoot = createProject();
    // the folder exists
    assert.equal(existsSync(projectRoot), true);
}

function test_createProjectMakesADifferentFolderEachCall(): void {
    // make two projects
    const first = createProject();
    const second = createProject();
    // the folders differ
    assert.notEqual(first, second);
}

function test_getJournalFolderJoinsTheProjectRootWithTheJournalPath(): void {
    // ask for the journal folder of a project
    const folder = getJournalFolder("/work/p");
    // the folder is under .claude_hooks/journal
    assert.equal(folder, "/work/p/.claude_hooks/journal");
}

function test_writeInputWritesTheAdditionAsJson(): void {
    // write an addition into a project
    const projectRoot = createProject();
    const addition = createSmallAddition("2030-01-01", "a", "09:00", 1);
    const inputFile = writeInput(projectRoot, addition, "input.json");
    // the file holds the addition as JSON
    assert.deepEqual(JSON.parse(readFileSync(inputFile, "utf8")), addition);
}

function test_writeInputReturnsThePathInsideTheProject(): void {
    // write an input file with a chosen name
    const projectRoot = createProject();
    const inputFile = writeInput(projectRoot, {}, "named.json");
    // the returned path is the project folder plus the name
    assert.equal(inputFile, join(projectRoot, "named.json"));
}

function test_addAllWithNoAdditionsWritesNoJournalFiles(): void {
    // add an empty list to a project
    const projectRoot = createProject();
    addAll(projectRoot, []);
    // the journal folder has no files
    assert.equal(existsSync(getJournalFolder(projectRoot)), false);
}

function test_addAllWritesTheWeekFilesForTheAdditions(): void {
    // add one addition to a project
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
    // the first week file pair exists
    assert.deepEqual(listJournalFileNames(projectRoot), ["journal-2029-12-31-1.json", "journal-2029-12-31-1.mmd"]);
}

function test_readWeekJournalReturnsTheSessionsOfTheWeekFile(): void {
    // add two additions on two days
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1), createSmallAddition("2030-01-02", "b", "10:00", 2)]);
    // the journal of week file 1 holds both days
    assert.deepEqual(listDates(readWeekJournal(projectRoot, 1).days), ["2030-01-01", "2030-01-02"]);
}

function test_readWeekJournalThrowsForAMissingWeekFile(): void {
    // add one addition: only week file 1 exists
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
    // reading week file 7 throws
    assert.throws(readWeekJournal.bind(null, projectRoot, 7));
}

function test_readWeekDiagramReturnsTheDiagramText(): void {
    // add one addition
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
    // the diagram text holds the entry sentence
    assert.equal(readWeekDiagram(projectRoot, 1).includes("Entry 1."), true);
}

function test_readWeekDiagramThrowsForAMissingWeekFile(): void {
    // add one addition: only week file 1 exists
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
    // reading the diagram of week file 7 throws
    assert.throws(readWeekDiagram.bind(null, projectRoot, 7));
}

function test_listJournalFileNamesIgnoresFilesThatDoNotStartWithJournal(): void {
    // add one addition, then put a lock file in the journal folder
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
    writeFileSync(join(getJournalFolder(projectRoot), "other.lock"), "");
    // the lock file is not listed
    assert.deepEqual(listJournalFileNames(projectRoot), ["journal-2029-12-31-1.json", "journal-2029-12-31-1.mmd"]);
}

function test_listJournalFileNamesReturnsNamesInSortedOrder(): void {
    // make a project whose days split into two week files
    const projectRoot = createSplitDaysProject();
    // the four names are sorted
    assert.deepEqual(listJournalFileNames(projectRoot), [
        "journal-2029-12-31-1.json",
        "journal-2029-12-31-1.mmd",
        "journal-2029-12-31-2.json",
        "journal-2029-12-31-2.mmd",
    ]);
}

function test_listDatesWithNoDaysReturnsAnEmptyList(): void {
    // list the dates of no days
    const dates = listDates([]);
    // the list is empty
    assert.deepEqual(dates, []);
}

function test_listDatesReturnsTheDatesInOrder(): void {
    // add two additions on two days
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1), createSmallAddition("2030-01-02", "b", "10:00", 2)]);
    // the dates come back in the order of the days
    assert.deepEqual(listDates(readWeekJournal(projectRoot, 1).days), ["2030-01-01", "2030-01-02"]);
}

function test_listSessionsWithNoDaysReturnsAnEmptyList(): void {
    // list the sessions of a journal with no days
    const lines = listSessions({ days: [] });
    // the list is empty
    assert.deepEqual(lines, []);
}

function test_listSessionsWritesDateNameAndEntryCount(): void {
    // add one session with 3 entries
    const projectRoot = createProject();
    addAll(projectRoot, [createAddition("2030-01-01", "a", "09:00", createEntries(3, 1))]);
    // the line holds the date, the chat name and the count
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 1)), ["2030-01-01 chat a 3"]);
}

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

test("getTestWeek returns the Monday date", test_getTestWeekReturnsTheMondayDate);
test("getFirstNoticePath names the diagram of week file 2", test_getFirstNoticePathNamesTheSecondWeekFileDiagram);
test("createEntries returns the requested count", test_createEntriesReturnsTheRequestedCount);
test("createEntries numbers sentences from the first number", test_createEntriesNumbersSentencesFromTheFirstNumber);
test("createEntries with count 0 returns no entries", test_createEntriesWithCountZeroReturnsNoEntries);
test("createEntries gives each entry the work kind and proof", test_createEntriesGivesEachEntryWorkKindAndProof);
test("createAddition names the session from the letter", test_createAdditionNamesTheSessionFromTheLetter);
test("createAddition keeps the date, start time and items", test_createAdditionKeepsDateStartTimeAndItems);
test("createSmallAddition holds exactly one entry", test_createSmallAdditionHoldsExactlyOneEntry);
test("createBigAddition holds 1360 entries", test_createBigAdditionHolds1360Entries);
test("createBigAddition uses chat a at 09:00", test_createBigAdditionUsesChatAAtNineOClock);
test("createProject makes an existing folder", test_createProjectMakesAnExistingFolder);
test("createProject makes a different folder each call", test_createProjectMakesADifferentFolderEachCall);
test("getJournalFolder joins the project root with the journal path", test_getJournalFolderJoinsTheProjectRootWithTheJournalPath);
test("writeInput writes the addition as JSON", test_writeInputWritesTheAdditionAsJson);
test("writeInput returns the path inside the project", test_writeInputReturnsThePathInsideTheProject);
test("addAll with no additions writes no journal files", test_addAllWithNoAdditionsWritesNoJournalFiles);
test("addAll writes the week files for the additions", test_addAllWritesTheWeekFilesForTheAdditions);
test("readWeekJournal returns the sessions of the week file", test_readWeekJournalReturnsTheSessionsOfTheWeekFile);
test("readWeekJournal throws for a missing week file", test_readWeekJournalThrowsForAMissingWeekFile);
test("readWeekDiagram returns the diagram text", test_readWeekDiagramReturnsTheDiagramText);
test("readWeekDiagram throws for a missing week file", test_readWeekDiagramThrowsForAMissingWeekFile);
test("listJournalFileNames ignores files that do not start with journal", test_listJournalFileNamesIgnoresFilesThatDoNotStartWithJournal);
test("listJournalFileNames returns names in sorted order", test_listJournalFileNamesReturnsNamesInSortedOrder);
test("listDates with no days returns an empty list", test_listDatesWithNoDaysReturnsAnEmptyList);
test("listDates returns the dates in order", test_listDatesReturnsTheDatesInOrder);
test("listSessions with no days returns an empty list", test_listSessionsWithNoDaysReturnsAnEmptyList);
test("listSessions writes the date, name and entry count", test_listSessionsWritesDateNameAndEntryCount);
test("createSplitDaysProject puts the first day in week file 1", test_createSplitDaysProjectPutsTheFirstDayInWeekFileOne);
test("createSplitDaysProject puts the later days in week file 2", test_createSplitDaysProjectPutsTheLaterDaysInWeekFileTwo);
test("createSplitChatProject splits the chat across two week files", test_createSplitChatProjectSplitsTheChatAcrossTwoWeekFiles);
