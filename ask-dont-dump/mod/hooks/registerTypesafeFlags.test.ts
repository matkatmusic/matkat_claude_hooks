import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { executeTurnAndWait, readNudgeFile } from './checkerTestHelpers';
import { buildAnswersText, buildChoiceEntry, buildNoulEntry, buildQuestionsText, readFailureLog, setUpTypesafeStubs } from './typesafeTestHelpers';

async function assertNoulBelowTheThresholdFlagsNothing($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha') });
    const { submittedTexts, fileWrites } = setUpTypesafeStubs(on, { questionsText, fetchText: buildAnswersText({ alpha: { type: 'noul', noul: 0.69 } }) });
    await executeTurnAndWait($);
    expect(submittedTexts).toHaveLength(0);
    expect(fileWrites).toHaveLength(0);
}

test('test_noul_below_the_threshold_flags_nothing', assertNoulBelowTheThresholdFlagsNothing);

async function assertNoulAtTheThresholdFlagsTheQuestion($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { activationThreshold: 0.5 }) });
    const { fileWrites } = setUpTypesafeStubs(on, { questionsText, fetchText: buildAnswersText({ alpha: { type: 'noul', noul: 0.5 } }) });
    await executeTurnAndWait($);
    expect(readNudgeFile(fileWrites)).toHaveLength(1);
}

test('test_noul_at_the_threshold_flags_the_question', assertNoulAtTheThresholdFlagsTheQuestion);

async function assertFlaggedQuestionsAreWrittenInFileOrder($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { activationThreshold: 0.5 }), beta: buildNoulEntry('beta', { activationThreshold: 0.5 }) });
    const fetchText = buildAnswersText({ beta: { type: 'noul', noul: 0.9 }, alpha: { type: 'noul', noul: 0.9 } });
    const { fileWrites } = setUpTypesafeStubs(on, { questionsText, fetchText });
    await executeTurnAndWait($);
    const writtenDidTexts: string[] = [];
    for (const item of readNudgeFile(fileWrites))
        writtenDidTexts.push(item.did);
    expect(writtenDidTexts).toEqual(['did alpha', 'did beta']);
}

test('test_flagged_questions_are_written_in_file_order', assertFlaggedQuestionsAreWrittenInFileOrder);

async function assertChoiceFlagsFromProbabilitiesNotConfidence($: Engine, on: On) {
    const questionsText = buildQuestionsText({ gamma: buildChoiceEntry('gamma', 0.6, ['bad']) });
    const fetchText = buildAnswersText({ gamma: { type: 'choice', choice: 'ok', confidence: 0.99, probabilities: { ok: 0.99, bad: 0.01 } } });
    const { fileWrites, submittedTexts } = setUpTypesafeStubs(on, { questionsText, fetchText });
    await executeTurnAndWait($);
    expect(submittedTexts).toHaveLength(0);
    expect(fileWrites).toHaveLength(0);
}

test('test_choice_flags_from_probabilities_not_confidence', assertChoiceFlagsFromProbabilitiesNotConfidence);

async function assertChoiceFlagsWhenAFlagChoiceProbabilityReachesTheThreshold($: Engine, on: On) {
    const questionsText = buildQuestionsText({ gamma: buildChoiceEntry('gamma', 0.6, ['bad', 'worse']) });
    const fetchText = buildAnswersText({ gamma: { type: 'choice', choice: 'ok', confidence: 0.1, probabilities: { ok: 0.1, bad: 0.2, worse: 0.7 } } });
    const { fileWrites } = setUpTypesafeStubs(on, { questionsText, fetchText });
    await executeTurnAndWait($);
    expect(readNudgeFile(fileWrites)).toEqual([{ did: 'did gamma', do: 'do gamma', proof: '' }]);
}

test('test_choice_flags_when_a_flag_choice_probability_reaches_the_threshold', assertChoiceFlagsWhenAFlagChoiceProbabilityReachesTheThreshold);

async function assertChoiceWithAFlagChoiceMissingFromProbabilitiesThrows($: Engine, on: On) {
    const questionsText = buildQuestionsText({ gamma: buildChoiceEntry('gamma', 0.6, ['bad']) });
    const fetchText = buildAnswersText({ gamma: { type: 'choice', choice: 'ok', confidence: 0.9, probabilities: { ok: 0.9 } } });
    const { fileWrites, submittedTexts } = setUpTypesafeStubs(on, { questionsText, fetchText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('bad');
    expect(submittedTexts).toHaveLength(0);
}

test('test_choice_with_a_flag_choice_missing_from_probabilities_throws', assertChoiceWithAFlagChoiceMissingFromProbabilitiesThrows);
