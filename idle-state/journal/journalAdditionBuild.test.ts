import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
    buildJournal,
    createAddition,
    createEntry,
    createFirstAddition,
    createLaterEntryAddition,
    createSecondDateAddition,
    createSecondSessionAddition,
} from "./journalAdditionTestHelpers.ts";

// function test_buildJournalReturnsNoDaysForNoAdditions(): void {
//     // call the function with an empty list
//     const journal = buildJournal([]);
//     // the journal has no days
//     assert.deepEqual(journal, { days: [] });
// }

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

// function test_buildJournalDoesNotKeepAReferenceToTheGivenAddition(): void {
//     // call the function with one addition
//     const addition = createFirstAddition();
//     const journal = buildJournal([addition]);
//     // the stored session is a copy, not the object that was given
//     assert.notEqual(journal.days[0].sessions[0], addition.session);
// }

// function test_buildJournalLeavesTheGivenAdditionUnchanged(): void {
//     // keep a copy of an addition, then build a journal from the addition
//     const addition = createFirstAddition();
//     const copyBefore = structuredClone(addition);
//     buildJournal([addition]);
//     // the addition has not changed
//     assert.deepEqual(addition, copyBefore);
// }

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

// test("buildJournal returns no days for no additions", test_buildJournalReturnsNoDaysForNoAdditions);
test("buildJournal makes one day for one addition", test_buildJournalMakesOneDayForOneAddition);
test("buildJournal puts two sessions of one date in one day", test_buildJournalPutsTwoSessionsOfOneDateInOneDay);
test("buildJournal sorts days by date whatever the add order", test_buildJournalSortsDaysByDateWhateverTheAddOrder);
test("buildJournal sorts items of one session by time", test_buildJournalSortsItemsOfOneSessionByTime);
// test("buildJournal does not keep a reference to the given addition", test_buildJournalDoesNotKeepAReferenceToTheGivenAddition);
// test("buildJournal leaves the given addition unchanged", test_buildJournalLeavesTheGivenAdditionUnchanged);
test("buildJournal keeps one item when the same addition comes twice", test_buildJournalKeepsOneItemWhenTheSameAdditionComesTwice);
test("buildJournal throws for two session ids with the same first eight characters", test_buildJournalThrowsForTwoSessionIdsWithTheSameFirstEightCharacters);
