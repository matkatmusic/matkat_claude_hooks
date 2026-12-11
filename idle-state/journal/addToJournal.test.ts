import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertAdditionsThrow, assertHasLines, buildJournal, createAddition, createEntry, createFirstAddition, createLaterEntryAddition, createMarkedAddition, createSecondDateAddition, createSecondSessionAddition, renderAdditions } from "./journalAdditionTestHelpers.ts";
import type { JournalAddition } from "./journalEntry.ts";

test("a repeated entry with a new mark is stored one time", () => {
    const journal = buildJournal([createFirstAddition(), createMarkedAddition()]);
    assert.equal(journal.days[0].sessions[0].items.length, 1);
});

test("a repeated entry without its mark is stored one time", () => {
    const journal = buildJournal([createMarkedAddition(), createFirstAddition()]);
    assert.equal(journal.days[0].sessions[0].items.length, 1);
});

test("a second add to a session updates the entry count", () => {
    const diagram = renderAdditions([createFirstAddition(), createLaterEntryAddition("09:10")]);
    assertHasLines(diagram, [
        '  Q_CHOICE_2030_01_01_aaaaaaaa_Y["Yes: 2 entries"]',
        "  B_2030_01_01_aaaaaaaa_1 --> B_2030_01_01_aaaaaaaa_2",
    ]);
});

test("entries draw in time order", () => {
    const diagram = renderAdditions([createFirstAddition(), createLaterEntryAddition("09:01")]);
    assertHasLines(diagram, [
        '    B_2030_01_01_aaaaaaaa_1["09:01 Did more."]',
        '    B_2030_01_01_aaaaaaaa_2["09:05 Did the first thing."]',
    ]);
});

test("the add order does not change the diagram", () => {
    const inOrder = renderAdditions([createFirstAddition(), createSecondSessionAddition(), createSecondDateAddition()]);
    const outOfOrder = renderAdditions([createSecondDateAddition(), createSecondSessionAddition(), createFirstAddition()]);
    assert.equal(outOfOrder, inOrder);
});

test("sessions with the same start time sort by name", () => {
    function createSameTimeAddition(sessionId: string, sessionName: string): JournalAddition {
        const addition = createAddition("2030-01-01", sessionId, "09:00", createEntry("09:05", "Did work."));
        addition.session.sessionName = sessionName;
        return addition;
    }
    const lead = createSameTimeAddition("dddddddd-1111", "team 1");
    const secondHelper = createSameTimeAddition("eeeeeeee-2222", "team helper 2");
    const tenthHelper = createSameTimeAddition("ffffffff-3333", "team helper 10");
    const diagram = renderAdditions([tenthHelper, secondHelper, lead]);
    assertHasLines(diagram, ['  Q_CHOICE_2030_01_01_Y["Yes: 3 sessions<br/>#quot;team 1#quot;<br/>#quot;team helper 2#quot;<br/>#quot;team helper 10#quot;"]']);
});

// User ruling 2026-11-29: a repeated entry is skipped, and a renamed chat takes its new name.

test("a repeated entry is skipped", () => {
    const journal = buildJournal([createFirstAddition(), createFirstAddition()]);
    assert.equal(journal.days[0].sessions[0].items.length, 1);
});

test("a renamed session takes the new name", () => {
    const renamed = createLaterEntryAddition("09:10");
    renamed.session.sessionName = "other name";
    const journal = buildJournal([createFirstAddition(), renamed]);
    assert.equal(journal.days[0].sessions[0].sessionName, "other name");
});

test("two chats with the same short id throw", () => {
    const twin = createLaterEntryAddition("09:10");
    twin.session.sessionId = "aaaaaaaa-9999";
    assertAdditionsThrow([createFirstAddition(), twin], /sessionId/);
});
