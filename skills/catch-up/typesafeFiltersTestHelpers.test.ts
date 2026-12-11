// #!/usr/bin/env bun
/* Disabled: every test of this file is disabled.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildFakeClient } from "./typesafeFiltersTestHelpers.ts";
import type { FakeRequest } from "./typesafeFiltersTestHelpers.ts";
import type { TypeSafeClient } from "@typesafe-ai/sdk";

interface FakeAnswer { type: string; choice: string; confidence: number; probabilities: Record<string, number> }
interface FakeSystemOneClient { systemOne(request: FakeRequest): Promise<{ answers: Record<string, FakeAnswer> }> }

function createRequest(instructionsByName: Record<string, string>): FakeRequest {
    const questions: FakeRequest["questions"] = {};
    for (const name of Object.keys(instructionsByName))
        questions[name] = { instructions: instructionsByName[name], criteria: {} };
    return { questions, state: {} };
}

async function sendFakeClientRequest(client: TypeSafeClient, request: FakeRequest) {
    const fakeClient = client as unknown as FakeSystemOneClient;
    return fakeClient.systemOne(request);
}

function getYesDecision(): { choice: string; probability: number } {
    return { choice: "yes", probability: 0.8 };
}

function getDecisionByName(name: string): { choice: string; probability: number } {
    if (name === "item_0")
        return { choice: "task_1", probability: 0.9 };
    return { choice: "none", probability: 0.99 };
}

// async function test_store_every_request_in_call_order() {
//     // Scenario: each systemOne call adds its request to the requests list, first call first.
//     const { client, requests } = buildFakeClient(getYesDecision);
//     // Send two different requests.
//     const firstRequest = createRequest({ item_0: "first" });
//     const secondRequest = createRequest({ item_1: "second" });
//     await sendFakeClientRequest(client, firstRequest);
//     await sendFakeClientRequest(client, secondRequest);
//     // The list holds both requests in the order they were sent.
//     assert.deepEqual(requests, [firstRequest, secondRequest]);
// }

// async function test_build_one_answer_for_each_question() {
//     // Scenario: the answers hold one entry per question name, in question order.
//     const { client } = buildFakeClient(getYesDecision);
//     // Send a request with two questions.
//     const response = await sendFakeClientRequest(client, createRequest({ item_0: "a", item_1: "b" }));
//     // The answers carry both question names.
//     assert.deepEqual(Object.keys(response.answers), ["item_0", "item_1"]);
// }

// async function test_build_answer_with_choice_confidence_and_probability() {
//     // Scenario: an answer repeats the decision as a choice answer with one probability entry.
//     const { client } = buildFakeClient(getYesDecision);
//     // Send a request with one question.
//     const response = await sendFakeClientRequest(client, createRequest({ item_0: "a" }));
//     // The answer holds the choice, the confidence and the probability of that choice.
//     assert.deepEqual(response.answers.item_0, { type: "choice", choice: "yes", confidence: 0.8, probabilities: { yes: 0.8 } });
// }

// async function test_build_empty_answers_for_request_without_questions() {
//     // Scenario: a request with no questions gets an empty answers object.
//     const { client } = buildFakeClient(getYesDecision);
//     // Send a request with zero questions.
//     const response = await sendFakeClientRequest(client, createRequest({}));
//     // The answers object has no keys.
//     assert.deepEqual(response.answers, {});
// }

// async function test_store_request_without_questions() {
//     // Scenario: a request with no questions is still stored in the requests list.
//     const { client, requests } = buildFakeClient(getYesDecision);
//     // Send a request with zero questions.
//     await sendFakeClientRequest(client, createRequest({}));
//     // The list holds that one request.
//     assert.equal(requests.length, 1);
// }

// async function test_send_question_name_and_instructions_to_decide() {
//     // Scenario: the decide function gets the question name and the question instructions.
//     const calls: string[][] = [];
//     function storeCall(name: string, instructions: string) {
//         calls.push([name, instructions]);
//         return getYesDecision();
//     }
//     // Send a request with one question.
//     const { client } = buildFakeClient(storeCall);
//     await sendFakeClientRequest(client, createRequest({ item_0: "read this" }));
//     // The decide function was called once with the name and the instructions.
//     assert.deepEqual(calls, [["item_0", "read this"]]);
// }

// async function test_build_each_answer_from_its_own_decision() {
//     // Scenario: two questions with different decisions get two different choices.
//     const { client } = buildFakeClient(getDecisionByName);
//     // Send a request with two questions.
//     const response = await sendFakeClientRequest(client, createRequest({ item_0: "a", item_1: "b" }));
//     // The first answer holds task_1 and the second answer holds none.
//     assert.deepEqual([response.answers.item_0.choice, response.answers.item_1.choice], ["task_1", "none"]);
// }

function main(): void {
//     test("buildFakeClient stores every request in call order", test_store_every_request_in_call_order);
//     test("buildFakeClient builds one answer for each question", test_build_one_answer_for_each_question);
//     test("buildFakeClient builds an answer with choice, confidence and probability", test_build_answer_with_choice_confidence_and_probability);
//     test("buildFakeClient builds empty answers for a request without questions", test_build_empty_answers_for_request_without_questions);
//     test("buildFakeClient stores a request without questions", test_store_request_without_questions);
//     test("buildFakeClient sends the question name and instructions to decide", test_send_question_name_and_instructions_to_decide);
//     test("buildFakeClient builds each answer from its own decision", test_build_each_answer_from_its_own_decision);
}

if (import.meta.main) {
    main();
}
*/
