import { test } from "node:test";
import { strict as assert } from "node:assert";
import { addAll, createAddition, createBigAddition, createEntries, createProject, createSmallAddition, createSplitChatProject, createSplitDaysProject, getFirstNoticePath, listDates, listJournalFileNames, listSessions, readWeekDiagram, readWeekJournal } from "./weekFileTestHelpers.ts";

function test_updateKeepsOneFileUnderTheArrowLimit(): void {
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1), createSmallAddition("2030-01-02", "b", "09:00", 2)]);
    assert.deepEqual(listDates(readWeekJournal(projectRoot, 1).days), ["2030-01-01", "2030-01-02"]);
    assert.equal(listJournalFileNames(projectRoot).length, 2);
}

function test_updateMovesTheLastDayPastTheArrowLimit(): void {
    const projectRoot = createSplitDaysProject();
    assert.deepEqual(listDates(readWeekJournal(projectRoot, 1).days), ["2029-12-31"]);
    assert.deepEqual(listDates(readWeekJournal(projectRoot, 2).days), ["2030-01-01", "2030-01-02"]);
}

function test_updateGivesTheOldFileANotice(): void {
    const projectRoot = createSplitDaysProject();
    assert.deepEqual(readWeekJournal(projectRoot, 1).notice, { date: "2030-01-01", diagramPath: getFirstNoticePath() });
}

function test_updateDrawsTheNoticeBox(): void {
    const lines = readWeekDiagram(createSplitDaysProject(), 1).split("\n");
    assert.ok(lines.includes(`  B_NOTICE["view ${getFirstNoticePath()} for journal starting on 2030-01-01"]`));
    assert.ok(lines.includes("  B_2029_12_31_bbbbbbbb_1 --> B_NOTICE"));
    assert.ok(lines.includes("  Q_CHOICE_2029_12_31_bbbbbbbb_N --> B_NOTICE"));
    assert.ok(lines.includes("  Q_CHOICE_2029_12_31_N --> B_NOTICE"));
}

function test_updateMovesTheNewestChatOfAOneDayFile(): void {
    const projectRoot = createProject();
    addAll(projectRoot, [createBigAddition("2030-01-01"), createSmallAddition("2030-01-01", "b", "10:00", 1)]);
    addAll(projectRoot, [createSmallAddition("2030-01-01", "c", "11:00", 2)]);
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 1)), ["2030-01-01 chat a 1360"]);
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 2)), ["2030-01-01 chat b 1", "2030-01-01 chat c 1"]);
}

function test_updateStartsAnEmptyFileForAOneChatFile(): void {
    const projectRoot = createSplitChatProject();
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 1)), ["2030-01-01 chat a 1360"]);
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 2)), ["2030-01-01 chat a 1"]);
    assert.equal(readWeekJournal(projectRoot, 1).notice?.date, "2030-01-01");
}

function test_updateNoticeNamesTheFirstDayOfAnEmptyStartedFile(): void {
    const projectRoot = createProject();
    addAll(projectRoot, [createBigAddition("2030-01-01"), createSmallAddition("2030-01-02", "b", "09:00", 1)]);
    assert.equal(readWeekJournal(projectRoot, 1).notice?.date, "2030-01-02");
}

function test_updateAddsALateEntryToTheFileWithItsDay(): void {
    const projectRoot = createSplitDaysProject();
    addAll(projectRoot, [createSmallAddition("2029-12-31", "b", "08:00", 3)]);
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 1)), ["2029-12-31 chat b 2"]);
    assert.equal(listJournalFileNames(projectRoot).length, 4);
}

function test_updateSkipsAnEntryThatAnOlderFileHolds(): void {
    const projectRoot = createSplitChatProject();
    addAll(projectRoot, [createAddition("2030-01-01", "a", "09:00", [...createEntries(1, 1), ...createEntries(1, 9001)])]);
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 2)), ["2030-01-01 chat a 2"]);
}

function test_updateWithOnlyRepeatedEntriesStartsNoFile(): void {
    const projectRoot = createProject();
    addAll(projectRoot, [createBigAddition("2030-01-01"), createBigAddition("2030-01-01")]);
    assert.equal(listJournalFileNames(projectRoot).length, 2);
}

test("a week file under the arrow limit takes new days", test_updateKeepsOneFileUnderTheArrowLimit);
test("past the arrow limit the last day moves to a new file", test_updateMovesTheLastDayPastTheArrowLimit);
test("the old file gets a notice", test_updateGivesTheOldFileANotice);
test("the notice draws as the last box", test_updateDrawsTheNoticeBox);
test("a one day file moves its newest chat", test_updateMovesTheNewestChatOfAOneDayFile);
test("a one chat file starts an empty next file", test_updateStartsAnEmptyFileForAOneChatFile);
test("the notice names the first day of a file that starts empty", test_updateNoticeNamesTheFirstDayOfAnEmptyStartedFile);
test("a late entry goes to the file with its day", test_updateAddsALateEntryToTheFileWithItsDay);
test("an entry that an older file holds is skipped", test_updateSkipsAnEntryThatAnOlderFileHolds);
test("only repeated entries start no file", test_updateWithOnlyRepeatedEntriesStartsNoFile);
