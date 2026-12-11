// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import { buildReplyWithList, fetchReplyCheck } from "./register.decisionsForYouSpecHelpers";

test("test_decisions_for_you_list_is_flagged", { timeout: 60000 }, () => {
    // Step 1: write a done reply that ends with a Decisions for you list, no question mark.
    const reply = buildReplyWithList("**Decisions for you:**");
    // Step 2: ask real Haiku the question-or-choice check.
    const { phrase } = fetchReplyCheck(reply);
    // Step 3: the mod must flag the reply.
    expect(phrase).not.toBe("");
});

test("test_choices_for_you_list_is_flagged", { timeout: 60000 }, () => {
    // Step 1: write a done reply that ends with a Choices for you list, no question mark.
    const reply = buildReplyWithList("Choices for you:");
    // Step 2: ask real Haiku the question-or-choice check.
    const { phrase } = fetchReplyCheck(reply);
    // Step 3: the mod must flag the reply.
    expect(phrase).not.toBe("");
});

test("test_lowercase_decisions_for_you_list_is_flagged", { timeout: 60000 }, () => {
    // Step 1: write a reply that ends with an all lowercase decisions for you list, no question mark.
    const reply = buildReplyWithList("decisions for you:");
    // Step 2: ask real Haiku the question-or-choice check.
    const { phrase } = fetchReplyCheck(reply);
    // Step 3: the mod must flag the reply.
    expect(phrase).not.toBe("");
});

test("test_plain_done_reply_is_not_flagged", { timeout: 60000 }, () => {
    // Step 1: write a plain reply with no question and no choice.
    const reply = "Done. The test passes.";
    // Step 2: ask real Haiku the question-or-choice check.
    const { phrase } = fetchReplyCheck(reply);
    // Step 3: the mod must not flag the reply.
    expect(phrase).toBe("");
});
