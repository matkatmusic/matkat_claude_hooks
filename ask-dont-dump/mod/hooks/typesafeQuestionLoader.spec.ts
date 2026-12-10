// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import { readEnabledQuestions, validateEnabledQuestions } from "./typesafeQuestionLoader";

async function assertReadEnabledQuestionsLeavesOutDisabledQuestion() {
    // Write a questions file with one enabled question and one disabled question.
    const alpha = { config: { enabled: true }, question: { type: "noul" } };
    const beta = { config: { enabled: false }, question: { type: "noul" } };
    // Give the function an engine that reads that file.
    const engine = { fs: { read: async () => JSON.stringify({ alpha, beta }) } };
    const enabledEntries = await readEnabledQuestions(engine as never, "/questions.json");
    // Check that only the enabled question comes back.
    expect(enabledEntries).toEqual({ alpha });
}
test("test_readEnabledQuestions_leaves_out_disabled_question", assertReadEnabledQuestionsLeavesOutDisabledQuestion);

function assertValidateEnabledQuestionsThrowsWhenChoiceHasNoFlagChoices() {
    // Write a choice question with no flagChoices array.
    const config = { enabled: true, activationThreshold: 0.7, did: "did alpha", do: "do alpha" };
    const entries = { alpha: { config, question: { type: "choice" } } };
    function validateEntries() {
        validateEnabledQuestions(entries);
    }
    // Check that the function throws and names the missing array.
    expect(validateEntries).toThrow("flagChoices");
}
test("test_validateEnabledQuestions_throws_when_choice_has_no_flagChoices", assertValidateEnabledQuestionsThrowsWhenChoiceHasNoFlagChoices);
