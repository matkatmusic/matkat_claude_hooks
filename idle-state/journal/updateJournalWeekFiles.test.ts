import { test } from "node:test";
import { Database } from "bun:sqlite";
import { strict as assert } from "node:assert";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { EntryKind, getWeekStart, updateJournalFiles } from "./updateJournal.ts";
import type { Journal, JournalAddition, JournalDay, JournalEntry } from "./updateJournal.ts";

// 2029-12-31 is a Monday. 2030-01-01 and 2030-01-02 are in the same week.
function getTestWeek(): string {
    return "2029-12-31";
}

// 1360 entries draw more arrows than the limit of one week file.
function getBigEntryCount(): number {
    return 1360;
}

function getFirstNoticePath(): string {
    return `.claude_hooks/journal/journal-${getTestWeek()}-2.mmd`;
}

function createEntries(count: number, firstNumber: number): JournalEntry[] {
    const entries: JournalEntry[] = [];
    for (let number = firstNumber; number < firstNumber + count; number += 1)
        entries.push({ time: "12:00", sentence: `Entry ${number}.`, kind: EntryKind.Work, proof: "abc1234" });
    return entries;
}

function createAddition(date: string, letter: string, startTime: string, items: JournalEntry[]): JournalAddition {
    const sessionId = `${letter.repeat(8)}-1111`;
    return { date, session: { sessionId, sessionName: `chat ${letter}`, startTime, items } };
}

function createSmallAddition(date: string, letter: string, startTime: string, number: number): JournalAddition {
    return createAddition(date, letter, startTime, createEntries(1, number));
}

function createBigAddition(date: string): JournalAddition {
    return createAddition(date, "a", "09:00", createEntries(getBigEntryCount(), 1));
}

function createProject(): string {
    return mkdtempSync(join(tmpdir(), "journal-project-"));
}

function getJournalFolder(projectRoot: string): string {
    return join(projectRoot, ".claude_hooks", "journal");
}

function writeInput(projectRoot: string, addition: unknown, inputName: string): string {
    const inputFile = join(projectRoot, inputName);
    writeFileSync(inputFile, JSON.stringify(addition));
    return inputFile;
}

function addAll(projectRoot: string, additions: JournalAddition[]): void {
    for (const addition of additions)
        updateJournalFiles(projectRoot, writeInput(projectRoot, addition, "input.json"));
}

function readWeekJournal(projectRoot: string, number: number): Journal {
    const file = join(getJournalFolder(projectRoot), `journal-${getTestWeek()}-${number}.json`);
    return JSON.parse(readFileSync(file, "utf8"));
}

function readWeekDiagram(projectRoot: string, number: number): string {
    return readFileSync(join(getJournalFolder(projectRoot), `journal-${getTestWeek()}-${number}.mmd`), "utf8");
}

// The week files, without the lock file.
function listJournalFileNames(projectRoot: string): string[] {
    const names: string[] = [];
    for (const name of readdirSync(getJournalFolder(projectRoot))) {
        const isJournalFile = name.startsWith("journal-");
        if (isJournalFile)
            names.push(name);
    }
    return names.sort();
}

function listDates(days: JournalDay[]): string[] {
    const dates: string[] = [];
    for (const day of days)
        dates.push(day.date);
    return dates;
}

// One line for each session: "<date> <chat name> <number of entries>".
function listSessions(journal: Journal): string[] {
    const lines: string[] = [];
    for (const day of journal.days) {
        for (const session of day.sessions)
            lines.push(`${day.date} ${session.sessionName} ${session.items.length}`);
    }
    return lines;
}

function createSplitDaysProject(): string {
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2029-12-31", "b", "08:00", 1), createBigAddition("2030-01-01")]);
    addAll(projectRoot, [createSmallAddition("2030-01-02", "c", "08:00", 2)]);
    return projectRoot;
}

function createSplitChatProject(): string {
    const projectRoot = createProject();
    addAll(projectRoot, [createBigAddition("2030-01-01"), createSmallAddition("2030-01-01", "a", "09:00", 9000)]);
    return projectRoot;
}

function test_getWeekStartReturnsTheMondayBeforeSunday(): void {
    assert.equal(getWeekStart("2026-11-29"), "2026-11-23");
}

function test_getWeekStartReturnsMondayItself(): void {
    assert.equal(getWeekStart("2026-11-30"), "2026-11-30");
}

function test_updateNamesWeekFilesByMonday(): void {
    const projectRoot = createProject();
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
    assert.deepEqual(listJournalFileNames(projectRoot), [`journal-${getTestWeek()}-1.json`, `journal-${getTestWeek()}-1.mmd`]);
}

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

function test_updateShowsTheNewChatNameInEveryWeekFile(): void {
    const projectRoot = createSplitChatProject();
    const renamed = createSmallAddition("2030-01-01", "a", "09:00", 9001);
    renamed.session.sessionName = "new name";
    addAll(projectRoot, [renamed]);
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 1)), ["2030-01-01 new name 1360"]);
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 2)), ["2030-01-01 new name 2"]);
}

function test_updateWithRelativeProjectRootThrows(): void {
    const projectRoot = createProject();
    const inputFile = writeInput(projectRoot, createSmallAddition("2030-01-01", "a", "09:00", 1), "input.json");
    const update = updateJournalFiles.bind(null, "relative/folder", inputFile);
    assert.throws(update, /project root/);
    assert.equal(existsSync("relative/folder"), false);
}

// User ruling 2026-11-29: the database lock keeps its file, so there is no lock to remove.
// function test_updateRemovesTheLock(): void {
//     const projectRoot = createProject();
//     addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
//     assert.equal(existsSync(join(getJournalFolder(projectRoot), "lock")), false);
// }

function spawnUpdate(projectRoot: string, inputFile: string) {
    const script = join(import.meta.dirname, "updateJournal.ts");
    return spawn("bun", [script, projectRoot, inputFile], { stdio: "inherit" });
}

function getLockFile(projectRoot: string): string {
    mkdirSync(getJournalFolder(projectRoot), { recursive: true });
    return join(getJournalFolder(projectRoot), "lock.sqlite");
}

async function test_updateWaitsWhileTheLockIsHeld(): Promise<void> {
    const projectRoot = createProject();
    const heldLock = new Database(getLockFile(projectRoot));
    heldLock.run("BEGIN EXCLUSIVE");
    const run = spawnUpdate(projectRoot, writeInput(projectRoot, createSmallAddition("2030-01-01", "a", "09:00", 1), "input.json"));
    const exit = once(run, "exit");
    await sleep(1000);
    assert.deepEqual(listJournalFileNames(projectRoot), []);
    heldLock.close();
    assert.deepEqual(await exit, [0, null]);
    assert.equal(readWeekJournal(projectRoot, 1).days.length, 1);
}

// The holder takes the lock, tells the test, and then stays until the test kills it.
function spawnLockHolder(lockFile: string) {
    const holderCode = `
        const { Database } = require("bun:sqlite");
        const lock = new Database(${JSON.stringify(lockFile)});
        lock.run("BEGIN EXCLUSIVE");
        console.log("held");
        setInterval(String, 1000);
    `;
    return spawn("bun", ["-e", holderCode], { stdio: ["ignore", "pipe", "inherit"] });
}

async function test_updateRunsAfterAKilledRunHeldTheLock(): Promise<void> {
    const projectRoot = createProject();
    const holder = spawnLockHolder(getLockFile(projectRoot));
    await once(holder.stdout, "data");
    holder.kill("SIGKILL");
    await once(holder, "exit");
    addAll(projectRoot, [createSmallAddition("2030-01-01", "a", "09:00", 1)]);
    assert.equal(readWeekJournal(projectRoot, 1).days.length, 1);
}

async function test_updateAtOneMomentLosesNoEntry(): Promise<void> {
    const projectRoot = createProject();
    const exits = [];
    for (let number = 1; number <= 12; number += 1) {
        const inputFile = writeInput(projectRoot, createSmallAddition("2030-01-01", "a", "09:00", number), `input${number}.json`);
        exits.push(once(spawnUpdate(projectRoot, inputFile), "exit"));
    }
    await Promise.all(exits);
    assert.deepEqual(listSessions(readWeekJournal(projectRoot, 1)), ["2030-01-01 chat a 12"]);
}

test("the week of a Sunday starts on the Monday before", test_getWeekStartReturnsTheMondayBeforeSunday);
test("the week of a Monday starts on that day", test_getWeekStartReturnsMondayItself);
test("week files carry the Monday date and a number", test_updateNamesWeekFilesByMonday);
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
test("a renamed chat shows the new name in every week file", test_updateShowsTheNewChatNameInEveryWeekFile);
test("a relative project root is refused", test_updateWithRelativeProjectRootThrows);
// test("the lock is gone after a run", test_updateRemovesTheLock);
test("a run waits while the lock is held", test_updateWaitsWhileTheLockIsHeld);
test("a killed run frees the lock", test_updateRunsAfterAKilledRunHeldTheLock);
test("runs at one moment lose no entry", test_updateAtOneMomentLosesNoEntry);
