import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { executeTurnAndWait } from './checkerTestHelpers';
import { getDefaultQuestion,buildChoiceEntry, buildNoulEntry, buildQuestionsText, readFailureLog, setUpTypesafeStubs } from './typesafeTestHelpers';

async function assertMissingApiKeyThrows($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha') });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText, apiKey: '' });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('TYPESAFE_API_KEY');
    expect(fetchCalls).toHaveLength(0);
}

async function assertNonOkResponseThrowsWithStatusAndText($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha') });
    const { fileWrites, submittedTexts } = setUpTypesafeStubs(on, { questionsText, fetchStatus: 429, fetchText: 'too many requests' });
    await executeTurnAndWait($);
    const failureLog = readFailureLog(fileWrites);
    expect(failureLog).toContain('429');
    expect(failureLog).toContain('too many requests');
    expect(submittedTexts).toHaveLength(0);
}

async function assertEnabledQuestionWithoutAnActivationThresholdThrowsNamingTheQuestion($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { activationThreshold: undefined }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('alpha');
    expect(fetchCalls).toHaveLength(0);
}

async function assertChoiceQuestionWithoutFlagChoicesThrowsNamingTheQuestion($: Engine, on: On) {
    const choiceEntry = buildChoiceEntry('gamma', 0.6, ['bad']);
    const config: Record<string, unknown> = choiceEntry.config;
    delete config.flagChoices;
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText: buildQuestionsText({ gamma: choiceEntry }) });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('gamma');
    expect(fetchCalls).toHaveLength(0);
}

async function assertQuestionWithAnUnknownTypeThrows($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', {}, { type: 'number' }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('alpha');
    expect(fetchCalls).toHaveLength(0);
}

async function assertQuestionWithANonBooleanEnabledThrows($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { enabled: 'yes' }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('alpha');
    expect(fetchCalls).toHaveLength(0);
}

async function assertEntryWithoutAConfigThrowsNamingTheQuestion($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: { question: getDefaultQuestion() } });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('alpha');
    expect(fetchCalls).toHaveLength(0);
}

async function assertEntryWithoutAQuestionThrowsNamingTheQuestion($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: { config: buildNoulEntry('alpha').config } });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('alpha');
    expect(fetchCalls).toHaveLength(0);
}

async function assertNoRealUserPromptThrows($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha') });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText }, [{ role: 'assistant', text: 'hello', toolUses: [] }]);
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('prompt');
    expect(fetchCalls).toHaveLength(0);
}

async function assertExpectedInputsThatIsNotAnArrayThrows($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { expectedInputs: 'agentReply' }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('alpha');
    expect(fetchCalls).toHaveLength(0);
}

async function assertExpectedInputWithANonStringNameThrows($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { expectedInputs: [{ name: 7, used: true }] }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('alpha');
    expect(fetchCalls).toHaveLength(0);
}

async function assertExpectedInputWithANonBooleanUsedThrows($: Engine, on: On) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { expectedInputs: [{ name: 'agentReply', used: 'yes' }] }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('alpha');
    expect(fetchCalls).toHaveLength(0);
}

test('test_missing_api_key_throws', assertMissingApiKeyThrows);

test('test_non_ok_response_throws_with_status_and_text', assertNonOkResponseThrowsWithStatusAndText);

test('test_enabled_question_without_an_activation_threshold_throws_naming_the_question', assertEnabledQuestionWithoutAnActivationThresholdThrowsNamingTheQuestion);

test('test_choice_question_without_flag_choices_throws_naming_the_question', assertChoiceQuestionWithoutFlagChoicesThrowsNamingTheQuestion);

test('test_question_with_an_unknown_type_throws', assertQuestionWithAnUnknownTypeThrows);

test('test_question_with_a_non_boolean_enabled_throws', assertQuestionWithANonBooleanEnabledThrows);

test('test_entry_without_a_config_throws_naming_the_question', assertEntryWithoutAConfigThrowsNamingTheQuestion);

test('test_entry_without_a_question_throws_naming_the_question', assertEntryWithoutAQuestionThrowsNamingTheQuestion);

test('test_no_real_user_prompt_throws', assertNoRealUserPromptThrows);

test('test_expected_inputs_that_is_not_an_array_throws', assertExpectedInputsThatIsNotAnArrayThrows);

test('test_expected_input_with_a_non_string_name_throws', assertExpectedInputWithANonStringNameThrows);

test('test_expected_input_with_a_non_boolean_used_throws', assertExpectedInputWithANonBooleanUsedThrows);
