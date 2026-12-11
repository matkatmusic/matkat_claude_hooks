import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
    createFirstAddition,
    createLaterEntryAddition,
    createMarkedAddition,
    createSecondDateAddition,
    createSecondSessionAddition,
} from "./journalAdditionTestHelpers.ts";

// function test_createSecondSessionAdditionUsesTheDateOfTheFirstAddition(): void {
//     // call both functions
//     const first = createFirstAddition();
//     const second = createSecondSessionAddition();
//     // both additions have the same date
//     assert.equal(second.date, first.date);
// }

// function test_createSecondSessionAdditionUsesAnotherSession(): void {
//     // call both functions
//     const first = createFirstAddition();
//     const second = createSecondSessionAddition();
//     // the session id differs and the session starts later
//     assert.notEqual(second.session.sessionId, first.session.sessionId);
//     assert.equal(second.session.startTime, "10:00");
// }

// function test_createSecondDateAdditionUsesTheNextDate(): void {
//     // call the function
//     const addition = createSecondDateAddition();
//     // the date is the day after the first addition
//     assert.equal(addition.date, "2030-01-02");
// }

// function test_createSecondDateAdditionUsesItsOwnSession(): void {
//     // call both functions
//     const first = createFirstAddition();
//     const addition = createSecondDateAddition();
//     // the session id differs from the first session and the start time is 08:00
//     assert.notEqual(addition.session.sessionId, first.session.sessionId);
//     assert.equal(addition.session.startTime, "08:00");
// }

// function test_createLaterEntryAdditionUsesTheGivenTimeForTheItem(): void {
//     // call the function with a time
//     const addition = createLaterEntryAddition("09:45");
//     // the only item has that time
//     assert.equal(addition.session.items[0].time, "09:45");
// }

// function test_createLaterEntryAdditionUsesTheSessionOfTheFirstAddition(): void {
//     // call both functions
//     const first = createFirstAddition();
//     const later = createLaterEntryAddition("09:45");
//     // the date, the session id and the start time are the same
//     assert.equal(later.date, first.date);
//     assert.equal(later.session.sessionId, first.session.sessionId);
//     assert.equal(later.session.startTime, first.session.startTime);
// }

// function test_createLaterEntryAdditionKeepsAMidnightTime(): void {
//     // call the function with the lowest time of the day
//     const addition = createLaterEntryAddition("00:00");
//     // the item keeps that time
//     assert.equal(addition.session.items[0].time, "00:00");
// }

// function test_createMarkedAdditionSetsNotVerifiedOnTheFirstItem(): void {
//     // call the function
//     const addition = createMarkedAddition();
//     // the first item has a notVerified text that is not empty
//     const notVerified = addition.session.items[0].notVerified;
//     assert.equal(typeof notVerified, "string");
//     assert.notEqual(notVerified, "");
// }

// function test_createMarkedAdditionKeepsTheDataOfTheFirstAddition(): void {
//     // call both functions
//     const marked = createMarkedAddition();
//     const first = createFirstAddition();
//     // the date and the session id are the same
//     assert.equal(marked.date, first.date);
//     assert.equal(marked.session.sessionId, first.session.sessionId);
// }

// test("createSecondSessionAddition uses the date of the first addition", test_createSecondSessionAdditionUsesTheDateOfTheFirstAddition);
// test("createSecondSessionAddition uses another session", test_createSecondSessionAdditionUsesAnotherSession);
// test("createSecondDateAddition uses the next date", test_createSecondDateAdditionUsesTheNextDate);
// test("createSecondDateAddition uses its own session", test_createSecondDateAdditionUsesItsOwnSession);
// test("createLaterEntryAddition uses the given time for the item", test_createLaterEntryAdditionUsesTheGivenTimeForTheItem);
// test("createLaterEntryAddition uses the session of the first addition", test_createLaterEntryAdditionUsesTheSessionOfTheFirstAddition);
// test("createLaterEntryAddition keeps a midnight time", test_createLaterEntryAdditionKeepsAMidnightTime);
// test("createMarkedAddition sets notVerified on the first item", test_createMarkedAdditionSetsNotVerifiedOnTheFirstItem);
// test("createMarkedAddition keeps the data of the first addition", test_createMarkedAdditionKeepsTheDataOfTheFirstAddition);
