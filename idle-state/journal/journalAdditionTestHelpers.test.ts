import { test } from "node:test";
import { strict as assert } from "node:assert";
import { EntryKind } from "./journalEntry.ts";
import { renderJournal } from "./renderJournal.ts";
import {
    assertAdditionsThrow,
    assertHasLines,
    assertLacksText,
    buildJournal,
    createAddition,
    createEntry,
    createFirstAddition,
    createLaterEntryAddition,
    createMarkedAddition,
    createSecondDateAddition,
    createSecondSessionAddition,
    renderAdditions,
} from "./journalAdditionTestHelpers.ts";

function test_createEntryKeepsTheTimeAndSentence(): void {
    // call the function with a time and a sentence
    const entry = createEntry("11:30", "Did a task.");
    // the entry holds the same time and sentence
    assert.equal(entry.time, "11:30");
    assert.equal(entry.sentence, "Did a task.");
}

function test_createEntryUsesTheWorkKindAndAFixedProof(): void {
    // call the function
    const entry = createEntry("11:30", "Did a task.");
    // the kind is work and the proof is the fixed commit hash
    assert.equal(entry.kind, EntryKind.Work);
    assert.equal(entry.proof, "abc1234");
}

function test_createEntryLeavesNotVerifiedUnset(): void {
    // call the function
    const entry = createEntry("11:30", "Did a task.");
    // the entry has no notVerified key
    assert.equal(entry.notVerified, undefined);
}

function test_createAdditionKeepsTheDateAndTheSessionFields(): void {
    // build an entry and an addition from it
    const entry = createEntry("09:05", "Did a task.");
    const addition = createAddition("2030-03-04", "dddddddd-4444", "09:00", entry);
    // the addition holds the date, the session id and the start time
    assert.equal(addition.date, "2030-03-04");
    assert.equal(addition.session.sessionId, "dddddddd-4444");
    assert.equal(addition.session.startTime, "09:00");
}

function test_createAdditionNamesTheSessionFromTheFirstCharacterOfTheId(): void {
    // build an addition with a session id that starts with the letter d
    const addition = createAddition("2030-03-04", "dddddddd-4444", "09:00", createEntry("09:05", "Did a task."));
    // the session name is chat d
    assert.equal(addition.session.sessionName, "chat d");
}

function test_createAdditionPutsTheGivenEntryAsTheOnlyItem(): void {
    // build an entry and an addition from it
    const entry = createEntry("09:05", "Did a task.");
    const addition = createAddition("2030-03-04", "dddddddd-4444", "09:00", entry);
    // the items list holds exactly that entry
    assert.deepEqual(addition.session.items, [entry]);
}

function test_createFirstAdditionHoldsTheFirstDateAndSession(): void {
    // call the function
    const addition = createFirstAddition();
    // the date, the session id and the start time are fixed
    assert.equal(addition.date, "2030-01-01");
    assert.equal(addition.session.sessionId, "aaaaaaaa-1111");
    assert.equal(addition.session.startTime, "09:00");
}

function test_createFirstAdditionHoldsOneEntryAtNineFive(): void {
    // call the function
    const addition = createFirstAddition();
    // there is one item and its time is 09:05
    assert.equal(addition.session.items.length, 1);
    assert.equal(addition.session.items[0].time, "09:05");
}

function test_createFirstAdditionReturnsANewObjectEachCall(): void {
    // call the function two times
    const first = createFirstAddition();
    const second = createFirstAddition();
    // the two results have the same data but are not the same object
    assert.deepEqual(first, second);
    assert.notEqual(first, second);
}

function test_createSecondSessionAdditionUsesTheDateOfTheFirstAddition(): void {
    // call both functions
    const first = createFirstAddition();
    const second = createSecondSessionAddition();
    // both additions have the same date
    assert.equal(second.date, first.date);
}

function test_createSecondSessionAdditionUsesAnotherSession(): void {
    // call both functions
    const first = createFirstAddition();
    const second = createSecondSessionAddition();
    // the session id differs and the session starts later
    assert.notEqual(second.session.sessionId, first.session.sessionId);
    assert.equal(second.session.startTime, "10:00");
}

function test_createSecondDateAdditionUsesTheNextDate(): void {
    // call the function
    const addition = createSecondDateAddition();
    // the date is the day after the first addition
    assert.equal(addition.date, "2030-01-02");
}

function test_createSecondDateAdditionUsesItsOwnSession(): void {
    // call both functions
    const first = createFirstAddition();
    const addition = createSecondDateAddition();
    // the session id differs from the first session and the start time is 08:00
    assert.notEqual(addition.session.sessionId, first.session.sessionId);
    assert.equal(addition.session.startTime, "08:00");
}

function test_createLaterEntryAdditionUsesTheGivenTimeForTheItem(): void {
    // call the function with a time
    const addition = createLaterEntryAddition("09:45");
    // the only item has that time
    assert.equal(addition.session.items[0].time, "09:45");
}

function test_createLaterEntryAdditionUsesTheSessionOfTheFirstAddition(): void {
    // call both functions
    const first = createFirstAddition();
    const later = createLaterEntryAddition("09:45");
    // the date, the session id and the start time are the same
    assert.equal(later.date, first.date);
    assert.equal(later.session.sessionId, first.session.sessionId);
    assert.equal(later.session.startTime, first.session.startTime);
}

function test_createLaterEntryAdditionKeepsAMidnightTime(): void {
    // call the function with the lowest time of the day
    const addition = createLaterEntryAddition("00:00");
    // the item keeps that time
    assert.equal(addition.session.items[0].time, "00:00");
}

function test_createMarkedAdditionSetsNotVerifiedOnTheFirstItem(): void {
    // call the function
    const addition = createMarkedAddition();
    // the first item has a notVerified text that is not empty
    const notVerified = addition.session.items[0].notVerified;
    assert.equal(typeof notVerified, "string");
    assert.notEqual(notVerified, "");
}

function test_createMarkedAdditionKeepsTheDataOfTheFirstAddition(): void {
    // call both functions
    const marked = createMarkedAddition();
    const first = createFirstAddition();
    // the date and the session id are the same
    assert.equal(marked.date, first.date);
    assert.equal(marked.session.sessionId, first.session.sessionId);
}

function test_buildJournalReturnsNoDaysForNoAdditions(): void {
    // call the function with an empty list
    const journal = buildJournal([]);
    // the journal has no days
    assert.deepEqual(journal, { days: [] });
}

function test_buildJournalMakesOneDayForOneAddition(): void {
    // call the function with one addition
    const journal = buildJournal([createFirstAddition()]);
    // one day, one session and one item
    assert.equal(journal.days.length, 1);
    assert.equal(journal.days[0].date, "2030-01-01");
    assert.equal(journal.days[0].sessions.length, 1);
    assert.equal(journal.days[0].sessions[0].items.length, 1);
}

function test_buildJournalPutsTwoSessionsOfOneDateInOneDay(): void {
    // call the function with two additions of the same date
    const journal = buildJournal([createFirstAddition(), createSecondSessionAddition()]);
    // one day that holds two sessions
    assert.equal(journal.days.length, 1);
    assert.equal(journal.days[0].sessions.length, 2);
}

function test_buildJournalSortsDaysByDateWhateverTheAddOrder(): void {
    // call the function with the later date first
    const journal = buildJournal([createSecondDateAddition(), createFirstAddition()]);
    // the days are in date order
    assert.equal(journal.days[0].date, "2030-01-01");
    assert.equal(journal.days[1].date, "2030-01-02");
}

function test_buildJournalSortsItemsOfOneSessionByTime(): void {
    // call the function with the later time first
    const journal = buildJournal([createLaterEntryAddition("09:45"), createFirstAddition()]);
    // the items are in time order
    const times = [journal.days[0].sessions[0].items[0].time, journal.days[0].sessions[0].items[1].time];
    assert.deepEqual(times, ["09:05", "09:45"]);
}

function test_buildJournalDoesNotKeepAReferenceToTheGivenAddition(): void {
    // call the function with one addition
    const addition = createFirstAddition();
    const journal = buildJournal([addition]);
    // the stored session is a copy, not the object that was given
    assert.notEqual(journal.days[0].sessions[0], addition.session);
}

function test_buildJournalLeavesTheGivenAdditionUnchanged(): void {
    // keep a copy of an addition, then build a journal from the addition
    const addition = createFirstAddition();
    const copyBefore = structuredClone(addition);
    buildJournal([addition]);
    // the addition has not changed
    assert.deepEqual(addition, copyBefore);
}

function test_buildJournalKeepsOneItemWhenTheSameAdditionComesTwice(): void {
    // call the function with the same addition two times
    const journal = buildJournal([createFirstAddition(), createFirstAddition()]);
    // the item is stored one time
    assert.equal(journal.days[0].sessions[0].items.length, 1);
}

function test_buildJournalThrowsForTwoSessionIdsWithTheSameFirstEightCharacters(): void {
    // two additions of one date whose session ids share the first 8 characters
    const entry = createEntry("09:05", "Did a task.");
    const first = createAddition("2030-01-01", "aaaaaaaa-1111", "09:00", entry);
    const clash = createAddition("2030-01-01", "aaaaaaaa-9999", "09:00", entry);
    // the function throws
    assert.throws(buildJournal.bind(null, [first, clash]));
}

function test_renderAdditionsReturnsTheRenderOfTheBuiltJournal(): void {
    // render two additions with the function
    const additions = [createFirstAddition(), createSecondDateAddition()];
    const diagram = renderAdditions(additions);
    // the result is the same text as the render of the journal built from the same additions
    assert.equal(diagram, renderJournal(buildJournal(additions)));
}

function test_renderAdditionsHoldsTheTimeAndSentenceOfAnEntry(): void {
    // render one addition
    const diagram = renderAdditions([createFirstAddition()]);
    // the diagram has the time and the sentence of the entry
    assert.ok(diagram.includes("09:05 Did the first thing."));
}

function test_renderAdditionsReturnsTextForNoAdditions(): void {
    // render an empty list
    const diagram = renderAdditions([]);
    // the result is text and has no entry box
    assert.equal(typeof diagram, "string");
    assert.equal(diagram.includes("Did the first thing."), false);
}

function test_assertHasLinesPassesWhenEveryWantedLineIsInTheDiagram(): void {
    // a diagram of three lines and two of them wanted
    const diagram = "one\ntwo\nthree";
    // the function does not throw
    assert.doesNotThrow(assertHasLines.bind(null, diagram, ["one", "three"]));
}

function test_assertHasLinesPassesForAnEmptyWantedList(): void {
    // no wanted lines
    // the function does not throw for any diagram
    assert.doesNotThrow(assertHasLines.bind(null, "one", []));
}

function test_assertHasLinesThrowsWhenAWantedLineIsMissing(): void {
    // a diagram that has no line four
    const diagram = "one\ntwo\nthree";
    // the function throws
    assert.throws(assertHasLines.bind(null, diagram, ["one", "four"]));
}

function test_assertHasLinesThrowsWhenTheWantedTextIsOnlyPartOfALine(): void {
    // a diagram whose only line is longer than the wanted text
    const diagram = "one two";
    // the function throws, because a whole line must match
    assert.throws(assertHasLines.bind(null, diagram, ["one"]));
}

function test_assertLacksTextPassesWhenTheTextIsNotInTheDiagram(): void {
    // a diagram that has no word apple
    // the function does not throw
    assert.doesNotThrow(assertLacksText.bind(null, "one two", "apple"));
}

function test_assertLacksTextThrowsWhenTheTextIsInTheDiagram(): void {
    // a diagram that has the word two
    // the function throws
    assert.throws(assertLacksText.bind(null, "one two", "two"));
}

function test_assertLacksTextThrowsForAnEmptyTextBecauseEveryDiagramHoldsIt(): void {
    // the empty text is part of every text
    // the function throws
    assert.throws(assertLacksText.bind(null, "one two", ""));
}

function test_assertAdditionsThrowPassesWhenTheBuildThrowsAMatchingError(): void {
    // two additions whose session ids share the first 8 characters
    const entry = createEntry("09:05", "Did a task.");
    const first = createAddition("2030-01-01", "aaaaaaaa-1111", "09:00", entry);
    const clash = createAddition("2030-01-01", "aaaaaaaa-9999", "09:00", entry);
    // the function does not throw when the pattern matches the error
    assert.doesNotThrow(assertAdditionsThrow.bind(null, [first, clash], /sessionId/));
}

function test_assertAdditionsThrowThrowsWhenTheBuildDoesNotThrow(): void {
    // one good addition builds without an error
    // the function throws, because it expected an error
    assert.throws(assertAdditionsThrow.bind(null, [createFirstAddition()], /sessionId/));
}

function test_assertAdditionsThrowThrowsWhenTheErrorDoesNotMatchThePattern(): void {
    // two additions that make an error
    const entry = createEntry("09:05", "Did a task.");
    const first = createAddition("2030-01-01", "aaaaaaaa-1111", "09:00", entry);
    const clash = createAddition("2030-01-01", "aaaaaaaa-9999", "09:00", entry);
    // the function throws, because the pattern does not match the error
    assert.throws(assertAdditionsThrow.bind(null, [first, clash], /^no error has this text$/));
}

test("createEntry keeps the time and sentence", test_createEntryKeepsTheTimeAndSentence);
test("createEntry uses the work kind and a fixed proof", test_createEntryUsesTheWorkKindAndAFixedProof);
test("createEntry leaves notVerified unset", test_createEntryLeavesNotVerifiedUnset);
test("createAddition keeps the date and session fields", test_createAdditionKeepsTheDateAndTheSessionFields);
test("createAddition names the session from the first character of the id", test_createAdditionNamesTheSessionFromTheFirstCharacterOfTheId);
test("createAddition puts the given entry as the only item", test_createAdditionPutsTheGivenEntryAsTheOnlyItem);
test("createFirstAddition holds the first date and session", test_createFirstAdditionHoldsTheFirstDateAndSession);
test("createFirstAddition holds one entry at 09:05", test_createFirstAdditionHoldsOneEntryAtNineFive);
test("createFirstAddition returns a new object each call", test_createFirstAdditionReturnsANewObjectEachCall);
test("createSecondSessionAddition uses the date of the first addition", test_createSecondSessionAdditionUsesTheDateOfTheFirstAddition);
test("createSecondSessionAddition uses another session", test_createSecondSessionAdditionUsesAnotherSession);
test("createSecondDateAddition uses the next date", test_createSecondDateAdditionUsesTheNextDate);
test("createSecondDateAddition uses its own session", test_createSecondDateAdditionUsesItsOwnSession);
test("createLaterEntryAddition uses the given time for the item", test_createLaterEntryAdditionUsesTheGivenTimeForTheItem);
test("createLaterEntryAddition uses the session of the first addition", test_createLaterEntryAdditionUsesTheSessionOfTheFirstAddition);
test("createLaterEntryAddition keeps a midnight time", test_createLaterEntryAdditionKeepsAMidnightTime);
test("createMarkedAddition sets notVerified on the first item", test_createMarkedAdditionSetsNotVerifiedOnTheFirstItem);
test("createMarkedAddition keeps the data of the first addition", test_createMarkedAdditionKeepsTheDataOfTheFirstAddition);
test("buildJournal returns no days for no additions", test_buildJournalReturnsNoDaysForNoAdditions);
test("buildJournal makes one day for one addition", test_buildJournalMakesOneDayForOneAddition);
test("buildJournal puts two sessions of one date in one day", test_buildJournalPutsTwoSessionsOfOneDateInOneDay);
test("buildJournal sorts days by date whatever the add order", test_buildJournalSortsDaysByDateWhateverTheAddOrder);
test("buildJournal sorts items of one session by time", test_buildJournalSortsItemsOfOneSessionByTime);
test("buildJournal does not keep a reference to the given addition", test_buildJournalDoesNotKeepAReferenceToTheGivenAddition);
test("buildJournal leaves the given addition unchanged", test_buildJournalLeavesTheGivenAdditionUnchanged);
test("buildJournal keeps one item when the same addition comes twice", test_buildJournalKeepsOneItemWhenTheSameAdditionComesTwice);
test("buildJournal throws for two session ids with the same first eight characters", test_buildJournalThrowsForTwoSessionIdsWithTheSameFirstEightCharacters);
test("renderAdditions returns the render of the built journal", test_renderAdditionsReturnsTheRenderOfTheBuiltJournal);
test("renderAdditions holds the time and sentence of an entry", test_renderAdditionsHoldsTheTimeAndSentenceOfAnEntry);
test("renderAdditions returns text for no additions", test_renderAdditionsReturnsTextForNoAdditions);
test("assertHasLines passes when every wanted line is in the diagram", test_assertHasLinesPassesWhenEveryWantedLineIsInTheDiagram);
test("assertHasLines passes for an empty wanted list", test_assertHasLinesPassesForAnEmptyWantedList);
test("assertHasLines throws when a wanted line is missing", test_assertHasLinesThrowsWhenAWantedLineIsMissing);
test("assertHasLines throws when the wanted text is only part of a line", test_assertHasLinesThrowsWhenTheWantedTextIsOnlyPartOfALine);
test("assertLacksText passes when the text is not in the diagram", test_assertLacksTextPassesWhenTheTextIsNotInTheDiagram);
test("assertLacksText throws when the text is in the diagram", test_assertLacksTextThrowsWhenTheTextIsInTheDiagram);
test("assertLacksText throws for an empty text", test_assertLacksTextThrowsForAnEmptyTextBecauseEveryDiagramHoldsIt);
test("assertAdditionsThrow passes when the build throws a matching error", test_assertAdditionsThrowPassesWhenTheBuildThrowsAMatchingError);
test("assertAdditionsThrow throws when the build does not throw", test_assertAdditionsThrowThrowsWhenTheBuildDoesNotThrow);
test("assertAdditionsThrow throws when the error does not match the pattern", test_assertAdditionsThrowThrowsWhenTheErrorDoesNotMatchThePattern);
