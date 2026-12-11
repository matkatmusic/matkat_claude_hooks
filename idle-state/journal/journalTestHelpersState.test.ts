import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { LogLine } from "./journalTypes.ts";
import { buildLogText, createEntry, createState, createTwoDateLog, getSessionId } from "./journalTestHelpers.ts";

// function test_createEntryKeepsThePromptStart(): void {
//     // call the function
//     const entry = createEntry("fix the page");
//     // the prompt start is the same text
//     assert.equal(entry.promptStart, "fix the page");
// }

// function test_createEntryUsesAFixedSentenceKindAndProof(): void {
//     // call the function
//     const entry = createEntry("fix the page");
//     // the other fields are fixed
//     assert.equal(entry.sentence, "Did a thing.");
//     assert.equal(entry.kind, "work");
//     assert.equal(entry.proof, "abc1234");
// }

// function test_createStateHoldsTheFixedSessionId(): void {
//     // call the function
//     const state = createState(["one"]);
//     // the session id is the fixed id
//     assert.equal(state.sessionId, getSessionId());
// }

// function test_createStateMakesOneEntryForEachPromptStartInOrder(): void {
//     // call the function with three prompt starts
//     const state = createState(["one", "two", "three"]);
//     // the journal has three entries in the same order
//     const promptStarts: string[] = [];
//     for (const entry of state.journal!)
//         promptStarts.push(entry.promptStart);
//     assert.deepEqual(promptStarts, ["one", "two", "three"]);
// }

// function test_createStateMakesAnEmptyJournalForNoPromptStarts(): void {
//     // call the function with an empty list
//     const state = createState([]);
//     // the journal is an empty list, not missing
//     assert.deepEqual(state.journal, []);
// }

// function test_buildLogTextReturnsAnEmptyTextForNoLines(): void {
//     // call the function with no lines
//     const logText = buildLogText([]);
//     // the text is empty
//     assert.equal(logText, "");
// }

// function test_buildLogTextEndsOneLineWithANewline(): void {
//     // call the function with one line
//     const logText = buildLogText([{ a: 1 }]);
//     // the text is the JSON of the line and one newline
//     assert.equal(logText, '{"a":1}\n');
// }

// function test_buildLogTextPutsEachLineOnItsOwnRowInOrder(): void {
//     // call the function with two lines
//     const logText = buildLogText([{ a: 1 }, { b: 2 }]);
//     // the text has the two JSON rows in order
//     assert.equal(logText, '{"a":1}\n{"b":2}\n');
// }

// function test_buildLogTextKeepsANewlineInsideAValueOnOneRow(): void {
//     // call the function with a value that holds a newline
//     const logText = buildLogText([{ a: "x\ny" }]);
//     // the newline is escaped, so the text has one row
//     assert.equal(logText.split("\n").length, 2);
// }

// function test_createTwoDateLogHoldsATitleAndTwoPrompts(): void {
//     // call the function
//     const lines = createTwoDateLog();
//     // the log has three lines
//     assert.equal(lines.length, 3);
// }

// function test_createTwoDateLogStartsWithATitleLine(): void {
//     // call the function
//     const lines = createTwoDateLog() as LogLine[];
//     // the first line is the title line
//     assert.equal(lines[0].type, "custom-title");
// }

// function test_createTwoDateLogPutsThePromptsOnBothSidesOfMidnight(): void {
//     // call the function
//     const lines = createTwoDateLog() as LogLine[];
//     const lateMoment = new Date(lines[1].timestamp!);
//     const earlyMoment = new Date(lines[2].timestamp!);
//     // the first prompt is at 23:50 on day 1 and the second is at 00:20 on day 2
//     assert.deepEqual([lateMoment.getDate(), lateMoment.getHours(), lateMoment.getMinutes()], [1, 23, 50]);
//     assert.deepEqual([earlyMoment.getDate(), earlyMoment.getHours(), earlyMoment.getMinutes()], [2, 0, 20]);
// }

// function test_createTwoDateLogGivesThePromptsTheTextsLateWorkAndEarlyWork(): void {
//     // call the function
//     const lines = createTwoDateLog() as LogLine[];
//     // the two prompts hold the texts late work and early work
//     assert.equal(lines[1].message?.content, "late work");
//     assert.equal(lines[2].message?.content, "early work");
// }

// test("createEntry keeps the prompt start", test_createEntryKeepsThePromptStart);
// test("createEntry uses a fixed sentence, kind and proof", test_createEntryUsesAFixedSentenceKindAndProof);
// test("createState holds the fixed session id", test_createStateHoldsTheFixedSessionId);
// test("createState makes one entry for each prompt start in order", test_createStateMakesOneEntryForEachPromptStartInOrder);
// test("createState makes an empty journal for no prompt starts", test_createStateMakesAnEmptyJournalForNoPromptStarts);
// test("buildLogText returns an empty text for no lines", test_buildLogTextReturnsAnEmptyTextForNoLines);
// test("buildLogText ends one line with a newline", test_buildLogTextEndsOneLineWithANewline);
// test("buildLogText puts each line on its own row in order", test_buildLogTextPutsEachLineOnItsOwnRowInOrder);
// test("buildLogText keeps a newline inside a value on one row", test_buildLogTextKeepsANewlineInsideAValueOnOneRow);
// test("createTwoDateLog holds a title and two prompts", test_createTwoDateLogHoldsATitleAndTwoPrompts);
// test("createTwoDateLog starts with a title line", test_createTwoDateLogStartsWithATitleLine);
// test("createTwoDateLog puts the prompts on both sides of midnight", test_createTwoDateLogPutsThePromptsOnBothSidesOfMidnight);
// test("createTwoDateLog gives the prompts the texts late work and early work", test_createTwoDateLogGivesThePromptsTheTextsLateWorkAndEarlyWork);
