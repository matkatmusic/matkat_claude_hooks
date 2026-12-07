import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { addToJournal, EntryKind, renderJournal, updateJournalFiles } from "./updateJournal.ts";
import type { Journal, JournalAddition, JournalEntry } from "./updateJournal.ts";

function createEntry(time: string, sentence: string): JournalEntry {
    return { time, sentence, kind: EntryKind.Work, proof: "abc1234" };
}

function createAddition(date: string, sessionId: string, startTime: string, entry: JournalEntry): JournalAddition {
    const sessionName = `chat ${sessionId.slice(0, 1)}`;
    return { date, session: { sessionId, sessionName, startTime, items: [entry] } };
}

function createFirstAddition(): JournalAddition {
    const entry = createEntry("09:05", "Did the first thing.");
    return createAddition("2030-01-01", "aaaaaaaa-1111", "09:00", entry);
}

function createSecondSessionAddition(): JournalAddition {
    const entry = createEntry("10:05", "Second chat work.");
    return createAddition("2030-01-01", "bbbbbbbb-2222", "10:00", entry);
}

function createSecondDateAddition(): JournalAddition {
    const entry = createEntry("08:05", "Next date work.");
    return createAddition("2030-01-02", "cccccccc-3333", "08:00", entry);
}

function createLaterEntryAddition(time: string): JournalAddition {
    const entry = createEntry(time, "Did more.");
    return createAddition("2030-01-01", "aaaaaaaa-1111", "09:00", entry);
}

function buildJournal(additions: JournalAddition[]): Journal {
    const journal: Journal = { days: [] };
    for (const addition of additions) {
        const copy = structuredClone(addition);
        addToJournal(journal, copy);
    }
    return journal;
}

function renderAdditions(additions: JournalAddition[]): string {
    const journal = buildJournal(additions);
    return renderJournal(journal);
}

function assertHasLines(diagram: string, wantedLines: string[]): void {
    const lines = diagram.split("\n");
    for (const wantedLine of wantedLines) {
        const hasLine = lines.includes(wantedLine);
        assert.ok(hasLine, `missing line: ${wantedLine}`);
    }
}

function assertLacksText(diagram: string, text: string): void {
    const hasText = diagram.includes(text);
    assert.equal(hasText, false, `unwanted text: ${text}`);
}

function assertAdditionsThrow(additions: JournalAddition[], message: RegExp): void {
    const build = buildJournal.bind(null, additions);
    assert.throws(build, message);
}

function test_addDrawsDateQuestionWithSessionTitles(): void {
    const diagram = renderAdditions([createFirstAddition()]);
    assertHasLines(diagram, [
        '  Q_2030_01_01{{"2030-01-01: View?"}}',
        '  Q_CHOICE_2030_01_01_Y["Yes: 1 session<br/>#quot;chat a#quot;"]',
        '  Q_CHOICE_2030_01_01_N["No"]',
    ]);
}

function test_addDrawsSessionQuestion(): void {
    const diagram = renderAdditions([createFirstAddition()]);
    assertHasLines(diagram, [
        '  Q_2030_01_01_aaaaaaaa{{"09:00 #quot;chat a#quot;: View?"}}',
        '  Q_CHOICE_2030_01_01_aaaaaaaa_Y["Yes: 1 entry"]',
        '  Q_CHOICE_2030_01_01_aaaaaaaa_N["No"]',
    ]);
}

function test_addDrawsSubgraphWithEntryBoxAndNote(): void {
    const diagram = renderAdditions([createFirstAddition()]);
    assertHasLines(diagram, [
        '  subgraph B_2030_01_01_aaaaaaaa["09:00 chat a"]',
        '    %% ==props==: {"blockId":"B_2030_01_01_aaaaaaaa_1","note":"date: 2030-01-01<br/>proof: abc1234","alignment":"center","justification":"left"}',
        '    B_2030_01_01_aaaaaaaa_1["09:05 Did the first thing."]',
        "  end",
        "  Q_CHOICE_2030_01_01_aaaaaaaa_Y --> B_2030_01_01_aaaaaaaa_1",
    ]);
}

function test_addWritesUncertainKindInNote(): void {
    const addition = createFirstAddition();
    addition.session.items[0].kindUncertain = true;
    const diagram = renderAdditions([addition]);
    const hasNote = diagram.includes("proof: abc1234<br/>(kind uncertain)");
    assert.ok(hasNote);
}

function test_addToSameSessionUpdatesEntryCount(): void {
    const diagram = renderAdditions([createFirstAddition(), createLaterEntryAddition("09:10")]);
    assertHasLines(diagram, [
        '  Q_CHOICE_2030_01_01_aaaaaaaa_Y["Yes: 2 entries"]',
        "  B_2030_01_01_aaaaaaaa_1 --> B_2030_01_01_aaaaaaaa_2",
    ]);
}

function test_addSortsEntriesByTime(): void {
    const diagram = renderAdditions([createFirstAddition(), createLaterEntryAddition("09:01")]);
    assertHasLines(diagram, [
        '    B_2030_01_01_aaaaaaaa_1["09:01 Did more."]',
        '    B_2030_01_01_aaaaaaaa_2["09:05 Did the first thing."]',
    ]);
}

function test_addOrderDoesNotChangeDiagram(): void {
    const inOrder = renderAdditions([createFirstAddition(), createSecondSessionAddition(), createSecondDateAddition()]);
    const outOfOrder = renderAdditions([createSecondDateAddition(), createSecondSessionAddition(), createFirstAddition()]);
    assert.equal(outOfOrder, inOrder);
}

function createSameTimeAddition(sessionId: string, sessionName: string): JournalAddition {
    const addition = createAddition("2030-01-01", sessionId, "09:00", createEntry("09:05", "Did work."));
    addition.session.sessionName = sessionName;
    return addition;
}

function test_addSortsSessionsWithSameStartTimeByName(): void {
    const lead = createSameTimeAddition("dddddddd-1111", "team 1");
    const secondHelper = createSameTimeAddition("eeeeeeee-2222", "team helper 2");
    const tenthHelper = createSameTimeAddition("ffffffff-3333", "team helper 10");
    const diagram = renderAdditions([tenthHelper, secondHelper, lead]);
    assertHasLines(diagram, ['  Q_CHOICE_2030_01_01_Y["Yes: 3 sessions<br/>#quot;team 1#quot;<br/>#quot;team helper 2#quot;<br/>#quot;team helper 10#quot;"]']);
}

function test_addSecondSessionAddsTitleToDateYesBox(): void {
    const diagram = renderAdditions([createFirstAddition(), createSecondSessionAddition()]);
    assertHasLines(diagram, ['  Q_CHOICE_2030_01_01_Y["Yes: 2 sessions<br/>#quot;chat a#quot;<br/>#quot;chat b#quot;"]']);
}

function test_addSecondSessionAsksNextSession(): void {
    const diagram = renderAdditions([createFirstAddition(), createSecondSessionAddition()]);
    assertHasLines(diagram, [
        '  Q_2030_01_01_aaaaaaaa_NEXT{{"Go to next session?"}}',
        "  B_2030_01_01_aaaaaaaa_1 --> Q_2030_01_01_aaaaaaaa_NEXT",
        "  Q_CHOICE_2030_01_01_aaaaaaaa_NEXT_Y --> Q_2030_01_01_bbbbbbbb",
        "  Q_CHOICE_2030_01_01_aaaaaaaa_N --> Q_2030_01_01_bbbbbbbb",
    ]);
}

function test_addSecondDateAsksNextDay(): void {
    const diagram = renderAdditions([createFirstAddition(), createSecondDateAddition()]);
    assertHasLines(diagram, [
        '  Q_2030_01_01_NEXT_DAY{{"go to next day?"}}',
        '  Q_CHOICE_2030_01_01_NEXT_DAY_Y["Yes: 2030-01-02"]',
        "  B_2030_01_01_aaaaaaaa_1 --> Q_2030_01_01_NEXT_DAY",
        "  Q_CHOICE_2030_01_01_aaaaaaaa_N --> Q_2030_01_01_NEXT_DAY",
        "  Q_CHOICE_2030_01_01_NEXT_DAY_Y --> Q_2030_01_02",
        "  Q_CHOICE_2030_01_01_N --> Q_2030_01_02",
    ]);
}

function test_renderGivesLastSessionOfLastDateNoNextQuestion(): void {
    const diagram = renderAdditions([createFirstAddition()]);
    assertLacksText(diagram, "_NEXT");
    assertLacksText(diagram, "Q_CHOICE_2030_01_01_N -->");
    assertLacksText(diagram, "Q_CHOICE_2030_01_01_aaaaaaaa_N -->");
}

function test_renderGivesEachBoxItsClass(): void {
    const diagram = renderAdditions([createFirstAddition()]);
    assertHasLines(diagram, [
        "  class Q_2030_01_01 dateDark",
        "  class Q_CHOICE_2030_01_01_Y dateLight",
        "  class Q_2030_01_01_aaaaaaaa sessionDark",
        "  class Q_CHOICE_2030_01_01_aaaaaaaa_Y sessionLight",
        "  class Q_CHOICE_2030_01_01_N,Q_CHOICE_2030_01_01_aaaaaaaa_N No-path",
        "  class B_2030_01_01_aaaaaaaa_1 work",
    ]);
}

function test_renderGivesNextQuestionsTheirClasses(): void {
    const diagram = renderAdditions([createFirstAddition(), createSecondSessionAddition(), createSecondDateAddition()]);
    assertHasLines(diagram, [
        "  class Q_2030_01_01_aaaaaaaa_NEXT nextSession",
        "  class Q_2030_01_01_NEXT_DAY nextDay",
        "  class Q_CHOICE_2030_01_01_aaaaaaaa_NEXT_Y Yes-path",
    ]);
}

function test_renderEncodesMarksAndLineBreaks(): void {
    const entry = createEntry("09:05", "Said \"no\" to `x` in <a>\nfile.");
    const addition = createAddition("2030-01-01", "aaaaaaaa-1111", "09:00", entry);
    const diagram = renderAdditions([addition]);
    assertHasLines(diagram, ['    B_2030_01_01_aaaaaaaa_1["09:05 Said #quot;no#quot; to #96;x#96; in #lt;a#gt; file."]']);
}

function test_assertUnknownKindThrows(): void {
    const addition = createFirstAddition();
    addition.session.items[0].kind = "other" as EntryKind;
    assertAdditionsThrow([addition], /kind/);
}

function test_assertWrongDateFormatThrows(): void {
    const addition = createFirstAddition();
    addition.date = "01/01/2030";
    assertAdditionsThrow([addition], /date/);
}

function test_assertWrongEntryTimeThrows(): void {
    const addition = createFirstAddition();
    addition.session.items[0].time = "9:05";
    assertAdditionsThrow([addition], /time/);
}

function test_assertWrongStartTimeThrows(): void {
    const addition = createFirstAddition();
    addition.session.startTime = "25:00";
    assertAdditionsThrow([addition], /startTime/);
}

function test_assertWrongSessionIdThrows(): void {
    const addition = createFirstAddition();
    addition.session.sessionId = "not an id";
    assertAdditionsThrow([addition], /sessionId/);
}

function test_assertSessionWithNoEntriesThrows(): void {
    const addition = createFirstAddition();
    addition.session.items = [];
    assertAdditionsThrow([addition], /items/);
}

function test_assertEmptyProofThrows(): void {
    const addition = createFirstAddition();
    addition.session.items[0].proof = "";
    assertAdditionsThrow([addition], /proof/);
}

// User ruling 2026-11-29: a repeated entry is skipped, and a renamed chat takes its new name.
// function test_assertRepeatedEntryThrows(): void {
//     assertAdditionsThrow([createFirstAddition(), createFirstAddition()], /already/);
// }

// function test_assertChangedSessionNameThrows(): void {
//     const renamed = createLaterEntryAddition("09:10");
//     renamed.session.sessionName = "other name";
//     assertAdditionsThrow([createFirstAddition(), renamed], /sessionName/);
// }

function test_addSkipsRepeatedEntry(): void {
    const journal = buildJournal([createFirstAddition(), createFirstAddition()]);
    assert.equal(journal.days[0].sessions[0].items.length, 1);
}

function test_addTakesTheNewSessionName(): void {
    const renamed = createLaterEntryAddition("09:10");
    renamed.session.sessionName = "other name";
    const journal = buildJournal([createFirstAddition(), renamed]);
    assert.equal(journal.days[0].sessions[0].sessionName, "other name");
}

function test_assertTwoChatsWithSameShortIdThrow(): void {
    const twin = createLaterEntryAddition("09:10");
    twin.session.sessionId = "aaaaaaaa-9999";
    assertAdditionsThrow([createFirstAddition(), twin], /sessionId/);
}

// 2030-01-01 is a Tuesday, so its week starts on 2029-12-31.
function createJournalFiles(input: unknown) {
    const projectRoot = mkdtempSync(join(tmpdir(), "journal-"));
    const folder = join(projectRoot, ".claude_hooks", "journal");
    const files = {
        projectRoot,
        journalFile: join(folder, "journal-2029-12-31-1.json"),
        diagramFile: join(folder, "journal-2029-12-31-1.mmd"),
        inputFile: join(projectRoot, "input.json"),
    };
    writeFileSync(files.inputFile, JSON.stringify(input));
    return files;
}

function test_updateWritesDataFileAndDiagram(): void {
    const files = createJournalFiles(createFirstAddition());
    updateJournalFiles(files.projectRoot, files.inputFile);
    const journal: Journal = JSON.parse(readFileSync(files.journalFile, "utf8"));
    assert.deepEqual(journal, buildJournal([createFirstAddition()]));
    assert.equal(readFileSync(files.diagramFile, "utf8"), renderJournal(journal));
}

function test_updateWithBadInputWritesNoFile(): void {
    const files = createJournalFiles({ date: "bad" });
    const update = updateJournalFiles.bind(null, files.projectRoot, files.inputFile);
    assert.throws(update, /date/);
    assert.equal(existsSync(join(files.projectRoot, ".claude_hooks")), false);
}

function test_updateRunsFromCommandLine(): void {
    const files = createJournalFiles(createFirstAddition());
    const script = join(import.meta.dirname, "updateJournal.ts");
    const run = spawnSync("bun", [script, files.projectRoot, files.inputFile], { encoding: "utf8" });
    assert.equal(run.status, 0, run.stderr);
    assert.ok(existsSync(files.diagramFile));
}

test("a new date gets a date question with session titles", test_addDrawsDateQuestionWithSessionTitles);
test("a new session gets a session question", test_addDrawsSessionQuestion);
test("a new session gets a subgraph with an entry box and a note", test_addDrawsSubgraphWithEntryBoxAndNote);
function createMarkedAddition(): JournalAddition {
    const addition = createFirstAddition();
    addition.session.items[0].notVerified = "no commit with this hash";
    return addition;
}

function test_assertMarkedEntryShowsTheReasonInItsNote(): void {
    const diagram = renderAdditions([createMarkedAddition()]);
    assert.ok(diagram.includes("proof: abc1234<br/>not verified: no commit with this hash"));
}

// the reason is enough: a marked entry with no proof shows no empty proof text
function test_assertMarkedEntryWithAnEmptyProofIsDrawn(): void {
    const addition = createMarkedAddition();
    addition.session.items[0].proof = "";
    const diagram = renderAdditions([addition]);
    assert.ok(diagram.includes("date: 2030-01-01<br/>not verified:"));
}

function test_assertMarkedEntryWithoutAProofKeyIsDrawn(): void {
    const addition = createMarkedAddition();
    delete (addition.session.items[0] as Partial<JournalEntry>).proof;
    const diagram = renderAdditions([addition]);
    assert.ok(diagram.includes("date: 2030-01-01<br/>not verified:"));
}

function test_assertMarkedEntryLabelStartsWithNotVerified(): void {
    const diagram = renderAdditions([createMarkedAddition()]);
    assertHasLines(diagram, ['    B_2030_01_01_aaaaaaaa_1["NOT VERIFIED 09:05 Did the first thing."]']);
}

function test_assertMarkedEntryKeepsItsKindColorAndGetsARedBorder(): void {
    const diagram = renderAdditions([createMarkedAddition()]);
    assertHasLines(diagram, [
        "    style B_2030_01_01_aaaaaaaa_1 stroke:#ff0000,stroke-width:6px",
        "  class B_2030_01_01_aaaaaaaa_1 work",
    ]);
}

function test_assertDiagramWithoutAMarkHasNoStyleLine(): void {
    assertLacksText(renderAdditions([createFirstAddition()]), "    style ");
}

function test_assertUnmarkedEntryWithAnEmptyProofThrows(): void {
    const addition = createFirstAddition();
    addition.session.items[0].proof = "";
    assertAdditionsThrow([addition], /proof/);
}

function test_assertMarkThatIsNotTextThrows(): void {
    const addition = createFirstAddition();
    (addition.session.items[0] as { notVerified: unknown }).notVerified = 5;
    assertAdditionsThrow([addition], /notVerified/);
}

function test_assertRepeatedEntryWithANewMarkIsStoredOneTime(): void {
    const journal = buildJournal([createFirstAddition(), createMarkedAddition()]);
    assert.equal(journal.days[0].sessions[0].items.length, 1);
}

function test_assertRepeatedEntryWithoutItsMarkIsStoredOneTime(): void {
    const journal = buildJournal([createMarkedAddition(), createFirstAddition()]);
    assert.equal(journal.days[0].sessions[0].items.length, 1);
}

test("a marked entry shows the reason in its note", test_assertMarkedEntryShowsTheReasonInItsNote);
test("a marked entry with an empty proof is drawn", test_assertMarkedEntryWithAnEmptyProofIsDrawn);
test("a marked entry without a proof key is drawn", test_assertMarkedEntryWithoutAProofKeyIsDrawn);
test("a marked entry label starts with NOT VERIFIED", test_assertMarkedEntryLabelStartsWithNotVerified);
test("a marked entry keeps its kind color and gets a red border", test_assertMarkedEntryKeepsItsKindColorAndGetsARedBorder);
test("a diagram without a mark has no style line", test_assertDiagramWithoutAMarkHasNoStyleLine);
test("an unmarked entry with an empty proof throws", test_assertUnmarkedEntryWithAnEmptyProofThrows);
test("a mark that is not text throws", test_assertMarkThatIsNotTextThrows);
test("a repeated entry with a new mark is stored one time", test_assertRepeatedEntryWithANewMarkIsStoredOneTime);
test("a repeated entry without its mark is stored one time", test_assertRepeatedEntryWithoutItsMarkIsStoredOneTime);
test("an uncertain kind shows in the note", test_addWritesUncertainKindInNote);
test("a second add to a session updates the entry count", test_addToSameSessionUpdatesEntryCount);
test("entries draw in time order", test_addSortsEntriesByTime);
test("the add order does not change the diagram", test_addOrderDoesNotChangeDiagram);
test("sessions with the same start time sort by name", test_addSortsSessionsWithSameStartTimeByName);
test("a second session adds its title to the date Yes box", test_addSecondSessionAddsTitleToDateYesBox);
test("a session before the last asks for the next session", test_addSecondSessionAsksNextSession);
test("the last session of a date asks for the next day", test_addSecondDateAsksNextDay);
test("the last session of the last date has no next question", test_renderGivesLastSessionOfLastDateNoNextQuestion);
test("each box gets its class", test_renderGivesEachBoxItsClass);
test("next questions get their classes", test_renderGivesNextQuestionsTheirClasses);
test("labels encode marks and line breaks", test_renderEncodesMarksAndLineBreaks);
test("an unknown kind throws", test_assertUnknownKindThrows);
test("a wrong date format throws", test_assertWrongDateFormatThrows);
test("a wrong entry time throws", test_assertWrongEntryTimeThrows);
test("a wrong start time throws", test_assertWrongStartTimeThrows);
test("a wrong session id throws", test_assertWrongSessionIdThrows);
test("a session with no entries throws", test_assertSessionWithNoEntriesThrows);
test("an empty proof throws", test_assertEmptyProofThrows);
// test("a repeated entry throws", test_assertRepeatedEntryThrows);
// test("a changed session name throws", test_assertChangedSessionNameThrows);
test("a repeated entry is skipped", test_addSkipsRepeatedEntry);
test("a renamed session takes the new name", test_addTakesTheNewSessionName);
test("two chats with the same short id throw", test_assertTwoChatsWithSameShortIdThrow);
test("an update writes the data file and the diagram", test_updateWritesDataFileAndDiagram);
test("an update with bad input writes no file", test_updateWithBadInputWritesNoFile);
test("the command line run writes the diagram", test_updateRunsFromCommandLine);
