import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { createEntry, createHandoff } from "./proofTestHelpers.ts";

// function test_createHandoffReturnsAPathToAFileNamedHandoffJson(): void {
//     // call the function
//     const handoffPath = createHandoff([]);
//     // the file exists and has the name handoff.json
//     assert.equal(basename(handoffPath), "handoff.json");
//     assert.equal(existsSync(handoffPath), true);
// }

// function test_createHandoffWritesTheFileInANewFolderEachCall(): void {
//     // call the function two times
//     const first = createHandoff([]);
//     const second = createHandoff([]);
//     // the two folders differ
//     assert.notEqual(dirname(first), dirname(second));
// }

// function test_createHandoffWritesTheFixedSessionIdAndTheGivenJournal(): void {
//     // call the function with one entry
//     const entry = createEntry("abc1234");
//     const handoffPath = createHandoff([entry]);
//     // the file holds the fixed session id and that entry
//     const state = JSON.parse(readFileSync(handoffPath, "utf8"));
//     assert.equal(state.sessionId, "abcdef12-0000-0000-0000-000000000000");
//     assert.deepEqual(state.journal, [entry]);
// }

// function test_createHandoffWritesAnEmptyJournalForNoEntries(): void {
//     // call the function with an empty list
//     const handoffPath = createHandoff([]);
//     // the journal is an empty list in the file
//     assert.deepEqual(JSON.parse(readFileSync(handoffPath, "utf8")).journal, []);
// }

// function test_createHandoffKeepsAnEntryThatHasOnlySomeKeys(): void {
//     // call the function with an entry that has only a proof
//     const handoffPath = createHandoff([{ proof: "none" }]);
//     // the file holds the entry as it is
//     assert.deepEqual(JSON.parse(readFileSync(handoffPath, "utf8")).journal, [{ proof: "none" }]);
// }

// function test_createEntryKeepsTheProof(): void {
//     // call the function
//     const entry = createEntry("abc1234");
//     // the proof is the same text
//     assert.equal(entry.proof, "abc1234");
// }

// function test_createEntryUsesTheKindFinishedByDefault(): void {
//     // call the function with no kind
//     const entry = createEntry("abc1234");
//     // the kind is finished
//     assert.equal(entry.kind, "finished");
// }

// function test_createEntryKeepsAGivenKind(): void {
//     // call the function with the kind distraction
//     const entry = createEntry("none", "distraction");
//     // the kind is distraction
//     assert.equal(entry.kind, "distraction");
// }

// function test_createEntryKeepsAnEmptyProof(): void {
//     // call the function with an empty proof
//     const entry = createEntry("");
//     // the proof stays empty
//     assert.equal(entry.proof, "");
// }

// function test_createEntryUsesAFixedPromptStartAndSentence(): void {
//     // call the function
//     const entry = createEntry("abc1234");
//     // the other fields are fixed
//     assert.equal(entry.promptStart, "do it");
//     assert.equal(entry.sentence, "Did a thing.");
// }

// test("createHandoff returns a path to a file named handoff.json", test_createHandoffReturnsAPathToAFileNamedHandoffJson);
// test("createHandoff writes the file in a new folder each call", test_createHandoffWritesTheFileInANewFolderEachCall);
// test("createHandoff writes the fixed session id and the given journal", test_createHandoffWritesTheFixedSessionIdAndTheGivenJournal);
// test("createHandoff writes an empty journal for no entries", test_createHandoffWritesAnEmptyJournalForNoEntries);
// test("createHandoff keeps an entry that has only some keys", test_createHandoffKeepsAnEntryThatHasOnlySomeKeys);
// test("createEntry keeps the proof", test_createEntryKeepsTheProof);
// test("createEntry uses the kind finished by default", test_createEntryUsesTheKindFinishedByDefault);
// test("createEntry keeps a given kind", test_createEntryKeepsAGivenKind);
// test("createEntry keeps an empty proof", test_createEntryKeepsAnEmptyProof);
// test("createEntry uses a fixed prompt start and sentence", test_createEntryUsesAFixedPromptStartAndSentence);
