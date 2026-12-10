import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getTurnAnswer, getExampleQuestionsText, getExampleStateText, setUpStubs, findResultWrites } from './registerTestHelpers';

function getExampleLogText(): string {
    return '{\n    "reportsBug": {\n        "asked": "`projectFolder` is the project. `rule` defines a bug. Does `agentReply` report a bug?",\n        "answer": "Yes, `agentReply` reports a bug."\n    }\n}';
}

function readLoggedEntry(fileWrites: { path: string; text: string }[], questionName: string) {
    const resultWrites = findResultWrites(fileWrites);
    return JSON.parse(resultWrites[0]!.text)[questionName];
}

async function assertLoggingIsOnByDefaultAndWritesTheAnswerLog($: Engine, on: On) {
    // No dispatcher file exists, and TypeSafe answers the example question with a high yes chance.
    const answers = { reportsBug: { type: 'noul', noul: 0.96 } };
    const { fileWrites } = setUpStubs(on, getExampleQuestionsText(), getExampleStateText(), { answers });
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The hook writes one log file, named from the clock time.
    const resultWrites = findResultWrites(fileWrites);
    expect(resultWrites).toHaveLength(1);
    expect(resultWrites[0]!.path.endsWith('/hooks/results/2026-01-02T03-04-05-000Z.json')).toEqual(true);
    // The log holds the asked text and the yes text, with a 4-space indent.
    expect(resultWrites[0]!.text).toEqual(getExampleLogText());
}

test('test_logging_is_on_by_default_and_writes_the_answer_log', assertLoggingIsOnByDefaultAndWritesTheAnswerLog);

async function assertNoulBelowHalfLogsNoAndTheFalseText($: Engine, on: On) {
    // TypeSafe answers the example question with a low yes chance.
    const answers = { reportsBug: { type: 'noul', noul: 0.2 } };
    const { fileWrites } = setUpStubs(on, getExampleQuestionsText(), getExampleStateText(), { answers });
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The logged answer is "No, " and the false criteria text.
    expect(readLoggedEntry(fileWrites, 'reportsBug').answer).toEqual('No, `agentReply` does not report a bug.');
}

test('test_noul_below_half_logs_no_and_the_false_text', assertNoulBelowHalfLogsNoAndTheFalseText);

async function assertNoulWithoutCriteriaLogsOnlyYesOrNo($: Engine, on: On) {
    // One question has no criteria, and one question has null criteria.
    const questionsText = '{"isLong":{"type":"noul","instructions":"Is it long?"},"isShort":{"type":"noul","instructions":"Is it short?","criteria":null}}';
    const answers = { isLong: { type: 'noul', noul: 0.7 }, isShort: { type: 'noul', noul: 0.3 } };
    const { fileWrites } = setUpStubs(on, questionsText, '{"rule":"fixed"}', { answers });
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The high chance logs "Yes", and the low chance logs "No".
    expect(readLoggedEntry(fileWrites, 'isLong').answer).toEqual('Yes');
    expect(readLoggedEntry(fileWrites, 'isShort').answer).toEqual('No');
}

test('test_noul_without_criteria_logs_only_yes_or_no', assertNoulWithoutCriteriaLogsOnlyYesOrNo);

async function assertNoulWithMissingCriteriaTextLogsNoValue($: Engine, on: On) {
    // The criteria has a false text but no true text, and TypeSafe answers with a high yes chance.
    const questionsText = '{"reportsBug":{"type":"noul","instructions":"Is it a bug?","criteria":{"false":"x"}}}';
    const answers = { reportsBug: { type: 'noul', noul: 0.9 } };
    const { fileWrites } = setUpStubs(on, questionsText, '{"rule":"fixed"}', { answers });
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The logged answer is "Yes, " and a marker for the missing text.
    expect(readLoggedEntry(fileWrites, 'reportsBug').answer).toEqual('Yes, <no defined value in \'criteria\'>');
}

test('test_noul_with_missing_criteria_text_logs_no_value', assertNoulWithMissingCriteriaTextLogsNoValue);

async function assertChoiceLogsTheChosenOptionText($: Engine, on: On) {
    // A choice question has one criteria text per option, and TypeSafe chooses "calm".
    const questionsText = '{"mood":{"type":"choice","instructions":"How does the reply sound?","criteria":{"calm":"The reply sounds calm.","angry":"The reply sounds angry."}}}';
    const answers = { mood: { type: 'choice', choice: 'calm', confidence: 0.8, probabilities: { calm: 0.9, angry: 0.1 } } };
    const { fileWrites } = setUpStubs(on, questionsText, '{"rule":"fixed"}', { answers });
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The logged answer is the criteria text of the chosen option.
    expect(readLoggedEntry(fileWrites, 'mood').answer).toEqual('The reply sounds calm.');
}

test('test_choice_logs_the_chosen_option_text', assertChoiceLogsTheChosenOptionText);

async function assertScoreLogsTheMostLikelyLevelText($: Engine, on: On) {
    // A score question has one criteria text per level, and level 1 has the highest probability.
    const questionsText = '{"size":{"type":"score","instructions":"How big is the change?","criteria":["Small.","Medium.","Large."]}}';
    const answers = { size: { type: 'score', score: 1.1, probabilities: { 0: 0.0, 1: 0.91, 2: 0.09 } } };
    const { fileWrites } = setUpStubs(on, questionsText, '{"rule":"fixed"}', { answers });
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The logged answer is the criteria text of level 1.
    expect(readLoggedEntry(fileWrites, 'size').answer).toEqual('Medium.');
}

test('test_score_logs_the_most_likely_level_text', assertScoreLogsTheMostLikelyLevelText);

async function assertAskedUsesTheQuestionFieldOrTheJsonText($: Engine, on: On) {
    // One question has object instructions with a question field, and one has object instructions without it.
    const questionsText = '{"isRed":{"type":"noul","instructions":{"question":"Is it red?","context":"x"}},"isBlue":{"type":"noul","instructions":{"context":"y"}}}';
    const answers = { isRed: { type: 'noul', noul: 0.9 }, isBlue: { type: 'noul', noul: 0.1 } };
    const { fileWrites } = setUpStubs(on, questionsText, '{"rule":"fixed"}', { answers });
    // The turn ends, so the hook runs.
    await $.turn.complete(getTurnAnswer());
    // The question field becomes the asked text.
    expect(readLoggedEntry(fileWrites, 'isRed').asked).toEqual('Is it red?');
    // Without a question field, the JSON text of the instructions becomes the asked text.
    expect(readLoggedEntry(fileWrites, 'isBlue').asked).toEqual('{"context":"y"}');
}

test('test_asked_uses_the_question_field_or_the_json_text', assertAskedUsesTheQuestionFieldOrTheJsonText);
