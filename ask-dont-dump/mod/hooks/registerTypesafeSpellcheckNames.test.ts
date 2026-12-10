import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { executeTurnAndWait } from './checkerTestHelpers';
import { getDefaultInputs,buildNoulEntry, buildQuestionsText, buildQuietAnswersText, containsFailureLog, readFailureLog, setUpTypesafeStubs } from './typesafeTestHelpers';

async function assertDottedNamePassesWhenListedInExpectedInputs($: Engine, on: On) {
    const expectedInputs = [...getDefaultInputs(), { name: 'openTasks.0', used: true }];
    const instructions = { background: '`agentReply` is a reply. `openTasks` lists tasks. `openTasks.0` is the first.', question: 'Is it so?' };
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { expectedInputs }, { instructions }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText, fetchText: buildQuietAnswersText() });
    await executeTurnAndWait($);
    expect(fetchCalls).toHaveLength(1);
    expect(containsFailureLog(fileWrites)).toBe(false);
}

async function assertDottedNameNotListedInExpectedInputsThrows($: Engine, on: On) {
    const instructions = { background: '`agentReply` is a reply. `openTasks` lists tasks. `openTasks.0` is the first.', question: 'Is it so?' };
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', {}, { instructions }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('openTasks.0');
    expect(fetchCalls).toHaveLength(0);
}

async function assertNameThatIsAnInstructionsFieldPasses($: Engine, on: On) {
    const expectedInputs = [...getDefaultInputs(), { name: 'exclusions', used: true }];
    const instructions = { background: '`agentReply` is a reply. `openTasks` lists tasks.', exclusions: ['a thing'], question: 'Given `exclusions`, is it so?' };
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { expectedInputs }, { instructions }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText, fetchText: buildQuietAnswersText() });
    await executeTurnAndWait($);
    expect(fetchCalls).toHaveLength(1);
    expect(containsFailureLog(fileWrites)).toBe(false);
}

async function assertNameThatIsNotAStateKeyOrInstructionsFieldThrows($: Engine, on: On) {
    const expectedInputs = [...getDefaultInputs(), { name: 'exclusions', used: false }];
    const questionsText = buildQuestionsText({ alpha: buildNoulEntry('alpha', { expectedInputs }) });
    const { fileWrites, fetchCalls } = setUpTypesafeStubs(on, { questionsText });
    await executeTurnAndWait($);
    expect(readFailureLog(fileWrites)).toContain('exclusions');
    expect(fetchCalls).toHaveLength(0);
}

test('test_dotted_name_passes_when_listed_in_expected_inputs', assertDottedNamePassesWhenListedInExpectedInputs);

test('test_dotted_name_not_listed_in_expected_inputs_throws', assertDottedNameNotListedInExpectedInputsThrows);
test('test_name_that_is_an_instructions_field_passes', assertNameThatIsAnInstructionsFieldPasses);
test('test_name_that_is_not_a_state_key_or_instructions_field_throws', assertNameThatIsNotAStateKeyOrInstructionsFieldThrows);
