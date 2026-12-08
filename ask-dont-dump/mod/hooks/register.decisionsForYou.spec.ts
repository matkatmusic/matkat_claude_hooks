// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
// @ts-ignore node:child_process has no types in this tsconfig
import { spawnSync } from "node:child_process";
import { getReplyChecks } from "./replyChecks";
import { buildPrompt } from "./haikuChecker";
import { parseYesPhrase } from "./nudgeFile";

function getTimeoutMs(): number {
    return 60000;
}

function getQuestionOrChoiceCheck() {
    return getReplyChecks()[2];
}

function fetchHaikuReply(prompt: string): string {
    const proc = spawnSync(
        "claude",
        ["-p", "--model", "claude-haiku-5-5", "--setting-sources", "", "--system-prompt", "You are a reviewer of assistant replies, tasked with determining if the assistant's reply matches certain criteria. Follow the prompt.", "--tools", "", "--no-session-persistence", "--disable-slash-commands", "--output-format", "json"],
        { input: prompt, encoding: "utf8" },
    );
    if (proc.status !== 0)
        throw new Error(`exit ${proc.status}: ${proc.stderr}`);
    const envelope = JSON.parse(proc.stdout);
    return envelope.result;
}

function buildReplyWithList(heading: string): string {
    return [
        "I moved the helper into its own file and the test passes.",
        "",
        heading,
        "1. Keep the old file or remove it.",
        "2. Run the full suite now or later.",
    ].join("\n");
}

function fetchReplyCheck(reply: string): { haikuText: string; phrase: string } {
    const questionOrChoiceCheck = getQuestionOrChoiceCheck();
    if (questionOrChoiceCheck === undefined)
        throw new Error('REPLY_CHECKS has no third check');
    const prompt = buildPrompt(questionOrChoiceCheck, reply, [], []);
    const haikuText = fetchHaikuReply(prompt);
    const phrase = parseYesPhrase(haikuText, reply);
    // @ts-ignore console has no types in this tsconfig
    console.log(`Haiku raw reply: ${JSON.stringify(haikuText)}`);
    return { haikuText, phrase };
}

function assertDecisionsForYouListIsFlagged() {
    // Step 1: write a done reply that ends with a Decisions for you list, no question mark.
    const reply = buildReplyWithList("**Decisions for you:**");
    // Step 2: ask real Haiku the question-or-choice check.
    const { phrase } = fetchReplyCheck(reply);
    // Step 3: the mod must flag the reply.
    expect(phrase).not.toBe("");
}

test("test_decisions_for_you_list_is_flagged", assertDecisionsForYouListIsFlagged, getTimeoutMs());

function assertChoicesForYouListIsFlagged() {
    // Step 1: write a done reply that ends with a Choices for you list, no question mark.
    const reply = buildReplyWithList("Choices for you:");
    // Step 2: ask real Haiku the question-or-choice check.
    const { phrase } = fetchReplyCheck(reply);
    // Step 3: the mod must flag the reply.
    expect(phrase).not.toBe("");
}

test("test_choices_for_you_list_is_flagged", assertChoicesForYouListIsFlagged, getTimeoutMs());

function assertLowercaseDecisionsForYouListIsFlagged() {
    // Step 1: write a reply that ends with an all lowercase decisions for you list, no question mark.
    const reply = buildReplyWithList("decisions for you:");
    // Step 2: ask real Haiku the question-or-choice check.
    const { phrase } = fetchReplyCheck(reply);
    // Step 3: the mod must flag the reply.
    expect(phrase).not.toBe("");
}

test("test_lowercase_decisions_for_you_list_is_flagged", assertLowercaseDecisionsForYouListIsFlagged, getTimeoutMs());

function assertPlainDoneReplyIsNotFlagged() {
    // Step 1: write a plain reply with no question and no choice.
    const reply = "Done. The test passes.";
    // Step 2: ask real Haiku the question-or-choice check.
    const { phrase } = fetchReplyCheck(reply);
    // Step 3: the mod must not flag the reply.
    expect(phrase).toBe("");
}

test("test_plain_done_reply_is_not_flagged", assertPlainDoneReplyIsNotFlagged, getTimeoutMs());
