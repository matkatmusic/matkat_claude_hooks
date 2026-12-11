#!/usr/bin/env bun
// No test, because the function calls code the script could not trace: - executeInParallel
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeFakeAgent } from "./loopWorkflowFakes.ts";
import { createTracker, getAnswersFolder } from "./loopWorkflowTestHelper.ts";

// async function assertProgramAnswerIsStoredInTheAnswerFileOfItsCallNumber(): Promise<void> {
//     // A program call with call number 7 has an answer in its queue.
//     const answersByLabel = { "program:checkLap": [{ lapCount: 3 }] };
//     const resultsByPath: Record<string, unknown> = {};
//     const prompt = 'bun "/x/runProgramOnce.ts" 7 checkLap';
//     // Run the program call.
//     const answer = await executeFakeAgent(createTracker(), answersByLabel, resultsByPath, prompt, { label: "program:checkLap" });
//     // The answer sits in the file of call number 7 and the call returns no failure.
//     assert.deepEqual(resultsByPath[`${getAnswersFolder()}/7.workflow.js`], { lapCount: 3 });
//     assert.deepEqual(answer, { hasProgramFailed: false, programError: "" });
// }

// async function assertProgramAnswerDoesNotReplaceAnExistingAnswerFile(): Promise<void> {
//     // The answer file of call number 7 holds an answer already.
//     const resultsByPath: Record<string, unknown> = { [`${getAnswersFolder()}/7.workflow.js`]: "old" };
//     const answersByLabel = { "program:checkLap": ["new"] };
//     // Run a program call with call number 7.
//     await executeFakeAgent(createTracker(), answersByLabel, resultsByPath, 'bun "/x/runProgramOnce.ts" 7 checkLap', { label: "program:checkLap" });
//     // The old answer stays.
//     assert.equal(resultsByPath[`${getAnswersFolder()}/7.workflow.js`], "old");
// }

// async function assertFailedProgramAnswerIsReturnedAndNotStored(): Promise<void> {
//     // The queue holds a failed program answer.
//     const failure = { hasProgramFailed: true, programError: "boom" };
//     const resultsByPath: Record<string, unknown> = {};
//     // Run the program call.
//     const answer = await executeFakeAgent(createTracker(), { "program:checkLap": [failure] }, resultsByPath, 'bun "/x/runProgramOnce.ts" 7 checkLap', { label: "program:checkLap" });
//     // The failure comes back as it is and no file holds it.
//     assert.equal(answer, failure);
//     assert.deepEqual(resultsByPath, {});
// }

// async function assertNullProgramAnswerIsReturnedAndNotStored(): Promise<void> {
//     // The queue holds a null answer.
//     const resultsByPath: Record<string, unknown> = {};
//     // Run the program call.
//     const answer = await executeFakeAgent(createTracker(), { "program:checkLap": [null] }, resultsByPath, 'bun "/x/runProgramOnce.ts" 7 checkLap', { label: "program:checkLap" });
//     // Null comes back and no file holds it.
//     assert.equal(answer, null);
//     assert.deepEqual(resultsByPath, {});
// }

// async function assertClearAnswersRemovesOnlyTheAnswerFiles(): Promise<void> {
//     // The results hold one answer file and one other file.
//     const otherPath = "/repo/other.workflow.js";
//     const resultsByPath: Record<string, unknown> = { [`${getAnswersFolder()}/1.workflow.js`]: "a", [otherPath]: "b" };
//     // Run the clear call.
//     await executeFakeAgent(createTracker(), { "program:clearAnswers": [{ hasProgramFailed: false }] }, resultsByPath, "p", { label: "program:clearAnswers" });
//     // Only the other file is left.
//     assert.deepEqual(Object.keys(resultsByPath), [otherPath]);
// }

// async function assertFailedClearAnswersKeepsTheAnswerFiles(): Promise<void> {
//     // The results hold one answer file.
//     const resultsByPath: Record<string, unknown> = { [`${getAnswersFolder()}/1.workflow.js`]: "a" };
//     // Run a clear call that failed.
//     await executeFakeAgent(createTracker(), { "program:clearAnswers": [{ hasProgramFailed: true }] }, resultsByPath, "p", { label: "program:clearAnswers" });
//     // The answer file stays.
//     assert.deepEqual(Object.keys(resultsByPath), [`${getAnswersFolder()}/1.workflow.js`]);
// }

// function main(): void {
//     test("test_program_answer_is_stored_in_the_answer_file_of_its_call_number", assertProgramAnswerIsStoredInTheAnswerFileOfItsCallNumber);
//     test("test_program_answer_does_not_replace_an_existing_answer_file", assertProgramAnswerDoesNotReplaceAnExistingAnswerFile);
//     test("test_failed_program_answer_is_returned_and_not_stored", assertFailedProgramAnswerIsReturnedAndNotStored);
//     test("test_null_program_answer_is_returned_and_not_stored", assertNullProgramAnswerIsReturnedAndNotStored);
//     test("test_clear_answers_removes_only_the_answer_files", assertClearAnswersRemovesOnlyTheAnswerFiles);
//     test("test_failed_clear_answers_keeps_the_answer_files", assertFailedClearAnswersKeepsTheAnswerFiles);
// }

// if (import.meta.main) {
//     main();
// }
