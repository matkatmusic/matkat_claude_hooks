import type { On } from 'claude-code';
import { test, expect, type Engine } from 'claude-code/testing';
import { getDispatchText, getNudgePath,executeTurnAndWait, readNudgeFile, setUpCheckerStubs } from './checkerTestHelpers';

async function assertQuestionOrChoiceYesSubmitsOnePrompt($: Engine, on: On) {
    const { submittedTexts } = setUpCheckerStubs(on, ['yes', 'no', 'no']);
    await executeTurnAndWait($);
    expect(submittedTexts).toHaveLength(1);
}

async function assertUnfinishedWorkYesSubmitsOnePrompt($: Engine, on: On) {
    const { submittedTexts } = setUpCheckerStubs(on, ['no', 'yes', 'no']);
    await executeTurnAndWait($);
    expect(submittedTexts).toHaveLength(1);
}

async function assertBugReportYesSubmitsOnePrompt($: Engine, on: On) {
    const { submittedTexts } = setUpCheckerStubs(on, ['no', 'no', 'yes']);
    await executeTurnAndWait($);
    expect(submittedTexts).toHaveLength(1);
}

async function assertThreeYesAnswersSubmitOneCombinedPrompt($: Engine, on: On) {
    const { submittedTexts } = setUpCheckerStubs(on, ['yes', 'yes', 'yes']);
    await executeTurnAndWait($);
    expect(submittedTexts).toHaveLength(1);
}

async function assertYesWithASentenceInTheReplyWritesTheFileAndSubmitsTheShortText($: Engine, on: On) {
    const { submittedTexts, fileWrites } = setUpCheckerStubs(on, ['yes', 'no', 'yes']);
    await executeTurnAndWait($, 'What next? There is a crash.');
    const nudgeFile = readNudgeFile(fileWrites);
    expect(nudgeFile).toHaveLength(2);
    const proofs: string[] = [];
    for (const item of nudgeFile)
        proofs.push(item.proof);
    expect(proofs).toEqual(['What next? There is a crash.', 'What next? There is a crash.']);
    expect(submittedTexts).toHaveLength(1);
    expect(submittedTexts[0]).toContain(getNudgePath());
}

async function assertYesWithASentenceNotInTheReplySubmitsNothing($: Engine, on: On) {
    const { submittedTexts, fileWrites } = setUpCheckerStubs(on, ['yes-sentence-not-in-reply', 'yes-sentence-not-in-reply', 'yes-sentence-not-in-reply']);
    await executeTurnAndWait($);
    expect(submittedTexts).toHaveLength(0);
    expect(fileWrites).toHaveLength(0);
}

async function assertModelWithNoAnswerMakesTheHookThrowAndSubmitsNoPrompt($: Engine, on: On) {
    const { submittedTexts, modelCalls } = setUpCheckerStubs(on, [], getDispatchText(), undefined, false);
    await executeTurnAndWait($);
    expect(modelCalls.count).toBeGreaterThan(0);
    expect(submittedTexts).toHaveLength(0);
}

test('test_question_or_choice_yes_submits_one_prompt', assertQuestionOrChoiceYesSubmitsOnePrompt);

test('test_unfinished_work_yes_submits_one_prompt', assertUnfinishedWorkYesSubmitsOnePrompt);

test('test_bug_report_yes_submits_one_prompt', assertBugReportYesSubmitsOnePrompt);

test('test_three_yes_answers_submit_one_combined_prompt', assertThreeYesAnswersSubmitOneCombinedPrompt);

test('test_yes_with_a_sentence_in_the_reply_writes_the_file_and_submits_the_short_text', assertYesWithASentenceInTheReplyWritesTheFileAndSubmitsTheShortText);

test('test_yes_with_a_sentence_not_in_the_reply_submits_nothing', assertYesWithASentenceNotInTheReplySubmitsNothing);

// The engine skips a hook that throws, so a thrown error shows as no prompt submitted.
test('test_model_with_no_answer_makes_the_hook_throw_and_submits_no_prompt', assertModelWithNoAnswerMakesTheHookThrowAndSubmitsNoPrompt);
