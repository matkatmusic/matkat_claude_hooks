#!/usr/bin/env bun
// No test, because the function calls code the script could not trace: - executeInParallel
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeFakeAgent, getAnswersFolder } from "./loopWorkflowFakes.ts";
import { createTracker, getStartPrompt } from "./loopWorkflowTestHelper.ts";

// async function assertAgentCallIsRecorded(): Promise<void> {
//     // Run one agent call with a label and a prompt.
//     const tracker = createTracker();
//     const options = { label: "fix:a.ts" };
//     await executeFakeAgent(tracker, {}, {}, "the prompt", options);
//     // The label, the prompt and the options are in the tracker.
//     assert.deepEqual(tracker.calls, ["fix:a.ts"]);
//     assert.equal(tracker.promptsByLabel["fix:a.ts"], "the prompt");
//     assert.equal(tracker.optionsByLabel["fix:a.ts"], options);
// }

// async function assertAgentCallsAtTheSameTimeRaiseMaxInFlight(): Promise<void> {
//     // Start two agent calls before either one ends.
//     const tracker = createTracker();
//     const first = executeFakeAgent(tracker, {}, {}, "one", { label: "one" });
//     const second = executeFakeAgent(tracker, {}, {}, "two", { label: "two" });
//     await Promise.all([first, second]);
//     // Both were in flight together, and none is in flight now.
//     assert.equal(tracker.maxInFlight, 2);
//     assert.equal(tracker.inFlight, 0);
// }

// async function assertSequentialAgentCallsKeepMaxInFlightAtOne(): Promise<void> {
//     // Run two agent calls one after the other.
//     const tracker = createTracker();
//     await executeFakeAgent(tracker, {}, {}, "one", { label: "one" });
//     await executeFakeAgent(tracker, {}, {}, "two", { label: "two" });
//     // Only one call was in flight at a time.
//     assert.equal(tracker.maxInFlight, 1);
// }

// async function assertAgentReturnsTheQueuedAnswersInOrder(): Promise<void> {
//     // A label has two answers in its queue.
//     const answersByLabel = { "fix:a.ts": ["first", "second"] };
//     const tracker = createTracker();
//     // Call the agent twice with that label.
//     const firstAnswer = await executeFakeAgent(tracker, answersByLabel, {}, "p", { label: "fix:a.ts" });
//     const secondAnswer = await executeFakeAgent(tracker, answersByLabel, {}, "p", { label: "fix:a.ts" });
//     // The answers come back in queue order and the queue is empty.
//     assert.deepEqual([firstAnswer, secondAnswer], ["first", "second"]);
//     assert.deepEqual(answersByLabel["fix:a.ts"], []);
// }

// async function assertAgentThrowsAQueuedError(): Promise<void> {
//     // The queue of a label holds an error.
//     const answersByLabel = { "fix:a.ts": [new Error("queued fault")] };
//     // The agent call with that label throws that error.
//     await assert.rejects(executeFakeAgent(createTracker(), answersByLabel, {}, "p", { label: "fix:a.ts" }), { message: "queued fault" });
// }

// async function assertAgentWithoutAnswerReturnsDone(): Promise<void> {
//     // Call the agent with a label that has no queue and no program prefix.
//     const answer = await executeFakeAgent(createTracker(), {}, {}, "p", { label: "fix:a.ts" });
//     // The default answer is "done".
//     assert.equal(answer, "done");
// }

// async function assertProgramWithoutAnswerThrows(): Promise<void> {
//     // Call the agent with a program label that has no queue.
//     const call = executeFakeAgent(createTracker(), {}, {}, "p", { label: "program:checkLap" });
//     // The call throws, because the test gave no answer.
//     await assert.rejects(call, { message: "The test gave no answer for program:checkLap" });
// }

// async function assertClearAnswersWithoutAnswerReturnsNoFailure(): Promise<void> {
//     // Call the agent with the clear label and no queue.
//     const answer = await executeFakeAgent(createTracker(), {}, {}, "p", { label: "program:clearAnswers" });
//     // The program has not failed.
//     assert.deepEqual(answer, { hasProgramFailed: false });
// }

// async function assertRecordTypeBaselineWithoutAnswerReturnsZeroErrors(): Promise<void> {
//     // Call the agent with the baseline label and no queue.
//     const resultsByPath: Record<string, unknown> = {};
//     const answer = await executeFakeAgent(createTracker(), {}, resultsByPath, 'bun "runProgramOnce.ts" 7 x', { label: "program:recordTypeBaseline" });
//     // The program succeeds, and the answer file records zero type errors before the run.
//     assert.deepEqual(answer, { hasProgramFailed: false, programError: "" });
//     assert.deepEqual(resultsByPath["/repo/.claude_hooks/clear-debt-ratchet/answers/7.workflow.js"], { typeErrorsBeforeRunCount: 0 });
// }

// function registerAgentTests(): void {
//     test("test_agent_call_is_recorded", assertAgentCallIsRecorded);
//     test("test_agent_calls_at_the_same_time_raise_max_in_flight", assertAgentCallsAtTheSameTimeRaiseMaxInFlight);
//     test("test_sequential_agent_calls_keep_max_in_flight_at_one", assertSequentialAgentCallsKeepMaxInFlightAtOne);
//     test("test_agent_returns_the_queued_answers_in_order", assertAgentReturnsTheQueuedAnswersInOrder);
//     test("test_agent_throws_a_queued_error", assertAgentThrowsAQueuedError);
//     test("test_agent_without_answer_returns_done", assertAgentWithoutAnswerReturnsDone);
//     test("test_program_without_answer_throws", assertProgramWithoutAnswerThrows);
//     test("test_clear_answers_without_answer_returns_no_failure", assertClearAnswersWithoutAnswerReturnsNoFailure);
//     test("test_record_type_baseline_without_answer_returns_zero_errors", assertRecordTypeBaselineWithoutAnswerReturnsZeroErrors);
// }

// function main(): void {
//     registerAgentTests();
// }

// if (import.meta.main) {
//     main();
// }

test("test_one_prompt_with_two_programs_stores_two_answers", async () => {
    const resultsByPath: Record<string, unknown> = {};
    const answers = { "program:recordTypeBaseline": [{ missingTools: ["one"] }], "program:startSketchLap": [{ block: "two" }] };
    await executeFakeAgent(createTracker(), answers, resultsByPath, getStartPrompt(), { label: "program:start" });
    assert.deepEqual(resultsByPath[`${getAnswersFolder()}/1.workflow.js`], { missingTools: ["one"] });
    assert.deepEqual(resultsByPath[`${getAnswersFolder()}/2.workflow.js`], { block: "two" });
});

test("test_a_then_program_does_not_run_when_the_first_needs_an_agent", async () => {
    const tracker = createTracker();
    const prompt = `bun "/skill/runProgramOnce.ts" 1 "/skill/splitLongFiles.ts" 150 --then 2 "/skill/startSketchLap.ts" 2 1 '[]' 2`;
    await executeFakeAgent(tracker, { "program:splitLongFiles": [{ needsAgent: true }] }, {}, prompt, { label: "program:splitLongFiles" });
    assert.deepEqual(tracker.programs, ["splitLongFiles"]);
});

test("test_a_scan_command_with_no_call_number_throws", async () => {
    const prompt = `bun "/skill/runProgramOnce.ts" 3 "/skill/startSketchLap.ts" 2 1 '[]'`;
    const call = executeFakeAgent(createTracker(), { "program:startSketchLap": [{}] }, {}, prompt, { label: "program:startSketchLap" });
    await assert.rejects(call, /call number 3/);
});

// Turned off: the outcome "complete" of the test agent is off.
// test("test_a_complete_outcome_runs_only_the_first_program", async () => {
//     const tracker = createTracker();
//     const answers = { "test-run": [{ outcome: "complete" }], "program:recordTypeBaseline": [{}], "program:startSketchLap": [{}] };
//     await executeFakeAgent(tracker, answers, {}, getStartPrompt(), { label: "test-run" });
//     assert.deepEqual(tracker.programs, ["recordTypeBaseline"]);
// });

test("test_a_schema_with_an_empty_number_range_starts_no_agent", async () => {
    // the range with no number is deep in the schema
    const schema = { type: "object", properties: { numbers: { type: "array", items: { type: "integer", minimum: 1, maximum: 0 } } }, required: ["numbers"] };
    const tracker = createTracker();
    const call = executeFakeAgent(tracker, {}, {}, "p", { label: "rename-leftovers", schema: schema as never });
    await assert.rejects(call, /admits no number/);
    assert.deepEqual(tracker.calls, []);
});
