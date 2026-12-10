import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { getOpenSubject, executeTurnAndWait, readNudgeFile } from './checkerTestHelpers';
import { getLastRealPrompt, buildAnswersText, buildChoiceEntry, buildNoulEntry, buildQuestionsText, buildQuietAnswersText, setUpTypesafeStubs } from './typesafeTestHelpers';

async function assertUseTypesafeTrueSendsOneRequestAndNoModelCall($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha') });
    const fetchText = buildAnswersText({ alpha: { type: 'noul', noul: 0.9 } });
    const { fetchCalls, modelCalls } = setUpTypesafeStubs(on, { questionsText, fetchText });
    await executeTurnAndWait($);
    expect(fetchCalls).toHaveLength(1);
    expect(modelCalls.count).toBe(0);
}

test('test_use_typesafe_true_sends_one_request_and_no_model_call', assertUseTypesafeTrueSendsOneRequestAndNoModelCall);

async function assertFlaggedTypesafeQuestionWritesDidAndDoWithEmptyProof($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha') });
    const fetchText = buildAnswersText({ alpha: { type: 'noul', noul: 0.9 } });
    const { fileWrites, submittedTexts } = setUpTypesafeStubs(on, { questionsText, fetchText });
    await executeTurnAndWait($);
    expect(readNudgeFile(fileWrites)).toEqual([{ did: 'did alpha', do: 'do alpha', proof: '' }]);
    expect(submittedTexts).toHaveLength(1);
}

test('test_flagged_typesafe_question_writes_did_and_do_with_empty_proof', assertFlaggedTypesafeQuestionWritesDidAndDoWithEmptyProof);

async function assertRequestStateHoldsOnlyTheThreeAllowedKeys($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha') });
    const { fetchCalls } = setUpTypesafeStubs(on, { questionsText, fetchText: buildQuietAnswersText() });
    await executeTurnAndWait($, 'the reply text');
    if (!fetchCalls[0])
        throw new Error('no request was sent');
    const body = JSON.parse(fetchCalls[0].init.body);
    expect(Object.keys(body.state).sort()).toEqual(['agentReply', 'openTasks', 'userPrompt']);
    expect(body.state.agentReply).toBe('the reply text');
    expect(body.state.openTasks).toContain(getOpenSubject());
}

test('test_request_state_holds_only_the_three_allowed_keys', assertRequestStateHoldsOnlyTheThreeAllowedKeys);

async function assertRequestSendsEveryStateKeyWhenUserPromptIsNotUsed($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha') });
    const { fetchCalls } = setUpTypesafeStubs(on, { questionsText, fetchText: buildQuietAnswersText() });
    await executeTurnAndWait($);
    if (!fetchCalls[0])
        throw new Error('no request was sent');
    const body = JSON.parse(fetchCalls[0].init.body);
    expect(body.state.userPrompt).toBe(getLastRealPrompt());
}

test('test_request_sends_every_state_key_when_user_prompt_is_not_used', assertRequestSendsEveryStateKeyWhenUserPromptIsNotUsed);

async function assertRequestQuestionsEqualTheQuestionObjectsWithNoConfigData($: Engine, on: On) {
    const alphaEntry = buildNoulEntry('alpha');
    const gammaEntry = buildChoiceEntry('gamma', 0.6, ['bad']);
    const questionsText = buildQuestionsText({ alpha: alphaEntry, gamma: gammaEntry });
    const fetchText = buildAnswersText({ alpha: { type: 'noul', noul: 0.1 }, gamma: { type: 'choice', choice: 'ok', confidence: 0.9, probabilities: { ok: 0.9, bad: 0.1 } } });
    const { fetchCalls } = setUpTypesafeStubs(on, { questionsText, fetchText });
    await executeTurnAndWait($);
    if (!fetchCalls[0])
        throw new Error('no request was sent');
    const body = JSON.parse(fetchCalls[0].init.body);
    expect(body.model).toBe('jev-latest');
    expect(body.questions).toEqual({ alpha: alphaEntry.question, gamma: gammaEntry.question });
}

test('test_request_questions_equal_the_question_objects_with_no_config_data', assertRequestQuestionsEqualTheQuestionObjectsWithNoConfigData);

async function assertRequestCarriesTheApiKeyAsABearerHeader($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha') });
    const { fetchCalls } = setUpTypesafeStubs(on, { questionsText, apiKey: 'key-123', fetchText: buildQuietAnswersText() });
    await executeTurnAndWait($);
    expect(fetchCalls[0]?.url).toBe('https://api.typesafe.ai/v1/systemone');
    expect(fetchCalls[0]?.init.method).toBe('POST');
    expect(fetchCalls[0]?.init.headers.Authorization).toBe('Bearer key-123');
}

test('test_request_carries_the_api_key_as_a_bearer_header', assertRequestCarriesTheApiKeyAsABearerHeader);

async function assertDisabledQuestionIsLeftOutOfTheRequest($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha'), beta: buildNoulEntry('beta', { enabled: false, activationThreshold: undefined }) });
    const { fetchCalls } = setUpTypesafeStubs(on, { questionsText, fetchText: buildQuietAnswersText() });
    await executeTurnAndWait($);
    if (!fetchCalls[0])
        throw new Error('no request was sent');
    const body = JSON.parse(fetchCalls[0].init.body);
    expect(Object.keys(body.questions)).toEqual(['alpha']);
}

test('test_disabled_question_is_left_out_of_the_request', assertDisabledQuestionIsLeftOutOfTheRequest);

async function assertAllQuestionsDisabledSendsNoRequestAndNoNudge($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { enabled: false }), beta: buildNoulEntry('beta', { enabled: false }) });
    const { fetchCalls, fileWrites, submittedTexts } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(fetchCalls).toHaveLength(0);
    expect(fileWrites).toHaveLength(0);
    expect(submittedTexts).toHaveLength(0);
}

test('test_all_questions_disabled_sends_no_request_and_no_nudge', assertAllQuestionsDisabledSendsNoRequestAndNoNudge);
