import { test, expect } from 'claude-code/testing';
import { executeTurnAndWait } from './checkerTestHelpers';
import { getSeedQuestions } from './typesafeSeedCopy';
import { DEFAULT_INPUTS, buildAnswersText, buildNoulEntry, buildQuestionsText, buildQuietAnswersText, hasFailureLog, readFailureLog, setUpTypesafeStubs } from './typesafeTestHelpers';

async function assertMisspelledBacktickedKeyInInstructionsThrowsAndSendsNoRequest($: any, on: any) {
    const instructions = { background: '`agentRepy` is a reply. `openTasks` lists tasks.', question: 'Is it so?' };
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', {}, { instructions }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    const failureLog = readFailureLog(fileWrites);
    expect(failureLog).toContain('alpha');
    expect(failureLog).toContain('agentRepy');
    expect(fetchCalls).toHaveLength(0);
}

async function assertMisspelledBacktickedKeyInCriteriaThrowsAndSendsNoRequest($: any, on: any) {
    const criteria = { true: 'the `agentReply` says it', false: 'the `openTaks` lists it' };
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', {}, { criteria }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    const failureLog = readFailureLog(fileWrites);
    expect(failureLog).toContain('alpha');
    expect(failureLog).toContain('openTaks');
    expect(fetchCalls).toHaveLength(0);
}

async function assertUsedTrueKeyAbsentFromTheTextThrows($: any, on: any) {
    const instructions = { background: '`agentReply` is a reply.', question: 'Is it so?' };
    const criteria = { true: 'the `agentReply` says it', false: 'it does not' };
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', {}, { instructions, criteria }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    const failureLog = readFailureLog(fileWrites);
    expect(failureLog).toContain('alpha');
    expect(failureLog).toContain('openTasks');
    expect(fetchCalls).toHaveLength(0);
}

async function assertUsedFalseKeyAbsentFromTheTextPasses($: any, on: any) {
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha') });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText, fetchText: buildQuietAnswersText() });
    await executeTurnAndWait($);
    expect(fetchCalls).toHaveLength(1);
    expect(hasFailureLog(fileWrites)).toBe(false);
}

async function assertUsedFalseKeyPresentInTheTextPasses($: any, on: any) {
    const instructions = { background: '`agentReply` is a reply. `openTasks` lists tasks. `userPrompt` is the prompt.', question: 'Is it so?' };
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', {}, { instructions }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText, fetchText: buildQuietAnswersText() });
    await executeTurnAndWait($);
    expect(fetchCalls).toHaveLength(1);
    expect(hasFailureLog(fileWrites)).toBe(false);
}

async function assertSameTypoInExpectedInputsAndTheTextThrows($: any, on: any) {
    const expectedInputs = [{ name: 'agentRepy', used: true }, { name: 'openTasks', used: true }];
    const instructions = { background: '`agentRepy` is a reply. `openTasks` lists tasks.', question: 'Is it so?' };
    const criteria = { true: 'the `agentRepy` says it', false: 'it does not' };
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { expectedInputs }, { instructions, criteria }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    const failureLog = readFailureLog(fileWrites);
    expect(failureLog).toContain('alpha');
    expect(failureLog).toContain('agentRepy');
    expect(fetchCalls).toHaveLength(0);
}

async function assertDottedNamePassesWhenListedInExpectedInputs($: any, on: any) {
    const expectedInputs = [...DEFAULT_INPUTS, { name: 'openTasks.0', used: true }];
    const instructions = { background: '`agentReply` is a reply. `openTasks` lists tasks. `openTasks.0` is the first.', question: 'Is it so?' };
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { expectedInputs }, { instructions }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText, fetchText: buildQuietAnswersText() });
    await executeTurnAndWait($);
    expect(fetchCalls).toHaveLength(1);
    expect(hasFailureLog(fileWrites)).toBe(false);
}

async function assertDottedNameNotListedInExpectedInputsThrows($: any, on: any) {
    const instructions = { background: '`agentReply` is a reply. `openTasks` lists tasks. `openTasks.0` is the first.', question: 'Is it so?' };
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', {}, { instructions }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('openTasks.0');
    expect(fetchCalls).toHaveLength(0);
}

async function assertNameThatIsAnInstructionsFieldPasses($: any, on: any) {
    const expectedInputs = [...DEFAULT_INPUTS, { name: 'exclusions', used: true }];
    const instructions = { background: '`agentReply` is a reply. `openTasks` lists tasks.', exclusions: ['a thing'], question: 'Given `exclusions`, is it so?' };
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { expectedInputs }, { instructions }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText, fetchText: buildQuietAnswersText() });
    await executeTurnAndWait($);
    expect(fetchCalls).toHaveLength(1);
    expect(hasFailureLog(fileWrites)).toBe(false);
}

async function assertNameThatIsNotAStateKeyOrInstructionsFieldThrows($: any, on: any) {
    const expectedInputs = [...DEFAULT_INPUTS, { name: 'exclusions', used: false }];
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { expectedInputs }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('exclusions');
    expect(fetchCalls).toHaveLength(0);
}

async function assertDisabledQuestionWithATypoIsNotChecked($: any, on: any) {
    const instructions = { background: '`agentRepy` is a reply.', question: 'Is it so?' };
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha'), beta: buildNoulEntry('beta', { enabled: false }, { instructions }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText, fetchText: buildQuietAnswersText() });
    await executeTurnAndWait($);
    expect(fetchCalls).toHaveLength(1);
    expect(hasFailureLog(fileWrites)).toBe(false);
}

async function assertSeedQuestionsPassTheSpellcheckAndSendOneRequest($: any, on: any) {
    const answers: Record<string, unknown> = {};
    for (const name of Object.keys(getSeedQuestions()))
        answers[name] = { type: 'noul', noul: 0.1 };
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText: JSON.stringify(getSeedQuestions()), fetchText: buildAnswersText(answers) });
    await executeTurnAndWait($);
    expect(hasFailureLog(fileWrites)).toBe(false);
    expect(fetchCalls).toHaveLength(1);
    const requestBody = fetchCalls[0]?.init.body;
    if (requestBody === undefined)
        throw new Error('the first fetch call has no request body');
    expect(Object.keys(JSON.parse(requestBody).questions)).toEqual(Object.keys(getSeedQuestions()));
}

test('test_misspelled_backticked_key_in_instructions_throws_and_sends_no_request', assertMisspelledBacktickedKeyInInstructionsThrowsAndSendsNoRequest);

test('test_misspelled_backticked_key_in_criteria_throws_and_sends_no_request', assertMisspelledBacktickedKeyInCriteriaThrowsAndSendsNoRequest);

test('test_used_true_key_absent_from_the_text_throws', assertUsedTrueKeyAbsentFromTheTextThrows);

test('test_used_false_key_absent_from_the_text_passes', assertUsedFalseKeyAbsentFromTheTextPasses);

test('test_used_false_key_present_in_the_text_passes', assertUsedFalseKeyPresentInTheTextPasses);

test('test_same_typo_in_expected_inputs_and_the_text_throws', assertSameTypoInExpectedInputsAndTheTextThrows);

test('test_dotted_name_passes_when_listed_in_expected_inputs', assertDottedNamePassesWhenListedInExpectedInputs);

test('test_dotted_name_not_listed_in_expected_inputs_throws', assertDottedNameNotListedInExpectedInputsThrows);
test('test_name_that_is_an_instructions_field_passes', assertNameThatIsAnInstructionsFieldPasses);
test('test_name_that_is_not_a_state_key_or_instructions_field_throws', assertNameThatIsNotAStateKeyOrInstructionsFieldThrows);
test('test_disabled_question_with_a_typo_is_not_checked', assertDisabledQuestionWithATypoIsNotChecked);
test('test_seed_questions_pass_the_spellcheck_and_send_one_request', assertSeedQuestionsPassTheSpellcheckAndSendOneRequest);
