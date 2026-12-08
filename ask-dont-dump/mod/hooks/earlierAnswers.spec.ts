// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import type { EngineInterface } from "claude-code";
import { formatEarlierAnswers, loadEarlierAnswers } from "./earlierAnswers";

interface FakeToolUse { tool: string; result?: unknown }

function createFakeEngine(messages: { toolUses: FakeToolUse[] }[]): EngineInterface {
    async function getMessages() {
        return messages;
    }
    return { session: { messages: getMessages } } as unknown as EngineInterface;
}

async function assertLoadEarlierAnswersReturnsNothingForNoMessages() {
    // Create a chat with no messages.
    const fakeEngine = createFakeEngine([]);
    // Load the earlier answers.
    const earlierAnswers = await loadEarlierAnswers(fakeEngine);
    // Check that the list is empty.
    expect(earlierAnswers).toEqual([]);
}
test("test_loadEarlierAnswers_returns_nothing_for_no_messages", assertLoadEarlierAnswersReturnsNothingForNoMessages);

async function assertLoadEarlierAnswersReturnsNothingForMessageWithoutToolUses() {
    // Create a chat with one message that used no tool.
    const fakeEngine = createFakeEngine([{ toolUses: [] }]);
    // Load the earlier answers.
    const earlierAnswers = await loadEarlierAnswers(fakeEngine);
    // Check that the list is empty.
    expect(earlierAnswers).toEqual([]);
}
test("test_loadEarlierAnswers_returns_nothing_for_message_without_tool_uses", assertLoadEarlierAnswersReturnsNothingForMessageWithoutToolUses);

async function assertLoadEarlierAnswersReturnsQuestionAndAnswerOfAskUserQuestion() {
    // Create a chat with one AskUserQuestion tool use that holds one answer.
    const fakeEngine = createFakeEngine([{ toolUses: [{ tool: "AskUserQuestion", result: { answers: { "Keep it?": "Yes" } } }] }]);
    // Load the earlier answers.
    const earlierAnswers = await loadEarlierAnswers(fakeEngine);
    // Check that the question and the answer come back.
    expect(earlierAnswers).toEqual([{ question: "Keep it?", answer: "Yes" }]);
}
test("test_loadEarlierAnswers_returns_question_and_answer_of_ask_user_question", assertLoadEarlierAnswersReturnsQuestionAndAnswerOfAskUserQuestion);

async function assertLoadEarlierAnswersKeepsEveryAnswerOfOneToolUseInOrder() {
    // Create a chat with one AskUserQuestion tool use that holds two answers.
    const fakeEngine = createFakeEngine([{ toolUses: [{ tool: "AskUserQuestion", result: { answers: { "First?": "A", "Second?": "B" } } }] }]);
    // Load the earlier answers.
    const earlierAnswers = await loadEarlierAnswers(fakeEngine);
    // Check that both answers come back in the order they were written.
    expect(earlierAnswers).toEqual([{ question: "First?", answer: "A" }, { question: "Second?", answer: "B" }]);
}
test("test_loadEarlierAnswers_keeps_every_answer_of_one_tool_use_in_order", assertLoadEarlierAnswersKeepsEveryAnswerOfOneToolUseInOrder);

async function assertLoadEarlierAnswersKeepsAnswersOfManyMessagesInOrder() {
    // Create a chat with two messages that each hold one AskUserQuestion tool use.
    const firstMessage = { toolUses: [{ tool: "AskUserQuestion", result: { answers: { "First?": "A" } } }] };
    const secondMessage = { toolUses: [{ tool: "AskUserQuestion", result: { answers: { "Second?": "B" } } }] };
    const fakeEngine = createFakeEngine([firstMessage, secondMessage]);
    // Load the earlier answers.
    const earlierAnswers = await loadEarlierAnswers(fakeEngine);
    // Check that the answers come back in message order.
    expect(earlierAnswers).toEqual([{ question: "First?", answer: "A" }, { question: "Second?", answer: "B" }]);
}
test("test_loadEarlierAnswers_keeps_answers_of_many_messages_in_order", assertLoadEarlierAnswersKeepsAnswersOfManyMessagesInOrder);

async function assertLoadEarlierAnswersIgnoresOtherTools() {
    // Create a chat with a Read tool use that holds an answers field.
    const fakeEngine = createFakeEngine([{ toolUses: [{ tool: "Read", result: { answers: { "Keep it?": "Yes" } } }] }]);
    // Load the earlier answers.
    const earlierAnswers = await loadEarlierAnswers(fakeEngine);
    // Check that the list is empty.
    expect(earlierAnswers).toEqual([]);
}
test("test_loadEarlierAnswers_ignores_other_tools", assertLoadEarlierAnswersIgnoresOtherTools);

async function assertLoadEarlierAnswersIgnoresAskUserQuestionWithoutResult() {
    // Create a chat with an AskUserQuestion tool use that has no result yet.
    const fakeEngine = createFakeEngine([{ toolUses: [{ tool: "AskUserQuestion" }] }]);
    // Load the earlier answers.
    const earlierAnswers = await loadEarlierAnswers(fakeEngine);
    // Check that the list is empty.
    expect(earlierAnswers).toEqual([]);
}
test("test_loadEarlierAnswers_ignores_ask_user_question_without_result", assertLoadEarlierAnswersIgnoresAskUserQuestionWithoutResult);

async function assertLoadEarlierAnswersIgnoresResultWithoutAnswersField() {
    // Create a chat with an AskUserQuestion result that has no answers field.
    const fakeEngine = createFakeEngine([{ toolUses: [{ tool: "AskUserQuestion", result: { annotations: {} } }] }]);
    // Load the earlier answers.
    const earlierAnswers = await loadEarlierAnswers(fakeEngine);
    // Check that the list is empty.
    expect(earlierAnswers).toEqual([]);
}
test("test_loadEarlierAnswers_ignores_result_without_answers_field", assertLoadEarlierAnswersIgnoresResultWithoutAnswersField);

async function assertLoadEarlierAnswersReturnsNothingForEmptyAnswersObject() {
    // Create a chat with an AskUserQuestion result whose answers object is empty.
    const fakeEngine = createFakeEngine([{ toolUses: [{ tool: "AskUserQuestion", result: { answers: {} } }] }]);
    // Load the earlier answers.
    const earlierAnswers = await loadEarlierAnswers(fakeEngine);
    // Check that the list is empty.
    expect(earlierAnswers).toEqual([]);
}
test("test_loadEarlierAnswers_returns_nothing_for_empty_answers_object", assertLoadEarlierAnswersReturnsNothingForEmptyAnswersObject);

function assertFormatEarlierAnswersReturnsEmptyTextForNoAnswers() {
    // Format an empty list.
    const formattedText = formatEarlierAnswers([]);
    // Check that the text is empty.
    expect(formattedText).toBe("");
}
test("test_formatEarlierAnswers_returns_empty_text_for_no_answers", assertFormatEarlierAnswersReturnsEmptyTextForNoAnswers);

function assertFormatEarlierAnswersJoinsQuestionAndAnswerWithArrow() {
    // Format a list of one answer.
    const formattedText = formatEarlierAnswers([{ question: "Keep it?", answer: "Yes" }]);
    // Check that the line is the question, an arrow, and the answer.
    expect(formattedText).toBe("Keep it? -> Yes");
}
test("test_formatEarlierAnswers_joins_question_and_answer_with_arrow", assertFormatEarlierAnswersJoinsQuestionAndAnswerWithArrow);

function assertFormatEarlierAnswersPutsEachAnswerOnItsOwnLine() {
    // Format a list of two answers.
    const formattedText = formatEarlierAnswers([{ question: "First?", answer: "A" }, { question: "Second?", answer: "B" }]);
    // Check that the lines are joined by one line break with no trailing line break.
    expect(formattedText).toBe("First? -> A\nSecond? -> B");
}
test("test_formatEarlierAnswers_puts_each_answer_on_its_own_line", assertFormatEarlierAnswersPutsEachAnswerOnItsOwnLine);
