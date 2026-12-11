import { test } from "node:test";
import { strict as assert } from "node:assert";
import { EntryKind } from "./journalEntry.ts";
import {
    createAddition,
    createEntry,
    createFirstAddition,
} from "./journalAdditionTestHelpers.ts";

// function test_createEntryKeepsTheTimeAndSentence(): void {
//     // call the function with a time and a sentence
//     const entry = createEntry("11:30", "Did a task.");
//     // the entry holds the same time and sentence
//     assert.equal(entry.time, "11:30");
//     assert.equal(entry.sentence, "Did a task.");
// }

// function test_createEntryUsesTheWorkKindAndAFixedProof(): void {
//     // call the function
//     const entry = createEntry("11:30", "Did a task.");
//     // the kind is work and the proof is the fixed commit hash
//     assert.equal(entry.kind, EntryKind.Work);
//     assert.equal(entry.proof, "abc1234");
// }

// function test_createEntryLeavesNotVerifiedUnset(): void {
//     // call the function
//     const entry = createEntry("11:30", "Did a task.");
//     // the entry has no notVerified key
//     assert.equal(entry.notVerified, undefined);
// }

// function test_createAdditionKeepsTheDateAndTheSessionFields(): void {
//     // build an entry and an addition from it
//     const entry = createEntry("09:05", "Did a task.");
//     const addition = createAddition("2030-03-04", "dddddddd-4444", "09:00", entry);
//     // the addition holds the date, the session id and the start time
//     assert.equal(addition.date, "2030-03-04");
//     assert.equal(addition.session.sessionId, "dddddddd-4444");
//     assert.equal(addition.session.startTime, "09:00");
// }

// function test_createAdditionNamesTheSessionFromTheFirstCharacterOfTheId(): void {
//     // build an addition with a session id that starts with the letter d
//     const addition = createAddition("2030-03-04", "dddddddd-4444", "09:00", createEntry("09:05", "Did a task."));
//     // the session name is chat d
//     assert.equal(addition.session.sessionName, "chat d");
// }

// function test_createAdditionPutsTheGivenEntryAsTheOnlyItem(): void {
//     // build an entry and an addition from it
//     const entry = createEntry("09:05", "Did a task.");
//     const addition = createAddition("2030-03-04", "dddddddd-4444", "09:00", entry);
//     // the items list holds exactly that entry
//     assert.deepEqual(addition.session.items, [entry]);
// }

// function test_createFirstAdditionHoldsTheFirstDateAndSession(): void {
//     // call the function
//     const addition = createFirstAddition();
//     // the date, the session id and the start time are fixed
//     assert.equal(addition.date, "2030-01-01");
//     assert.equal(addition.session.sessionId, "aaaaaaaa-1111");
//     assert.equal(addition.session.startTime, "09:00");
// }

// function test_createFirstAdditionHoldsOneEntryAtNineFive(): void {
//     // call the function
//     const addition = createFirstAddition();
//     // there is one item and its time is 09:05
//     assert.equal(addition.session.items.length, 1);
//     assert.equal(addition.session.items[0].time, "09:05");
// }

// function test_createFirstAdditionReturnsANewObjectEachCall(): void {
//     // call the function two times
//     const first = createFirstAddition();
//     const second = createFirstAddition();
//     // the two results have the same data but are not the same object
//     assert.deepEqual(first, second);
//     assert.notEqual(first, second);
// }

// test("createEntry keeps the time and sentence", test_createEntryKeepsTheTimeAndSentence);
// test("createEntry uses the work kind and a fixed proof", test_createEntryUsesTheWorkKindAndAFixedProof);
// test("createEntry leaves notVerified unset", test_createEntryLeavesNotVerifiedUnset);
// test("createAddition keeps the date and session fields", test_createAdditionKeepsTheDateAndTheSessionFields);
// test("createAddition names the session from the first character of the id", test_createAdditionNamesTheSessionFromTheFirstCharacterOfTheId);
// test("createAddition puts the given entry as the only item", test_createAdditionPutsTheGivenEntryAsTheOnlyItem);
// test("createFirstAddition holds the first date and session", test_createFirstAdditionHoldsTheFirstDateAndSession);
// test("createFirstAddition holds one entry at 09:05", test_createFirstAdditionHoldsOneEntryAtNineFive);
// test("createFirstAddition returns a new object each call", test_createFirstAdditionReturnsANewObjectEachCall);
