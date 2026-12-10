import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { executeTurnAndWait, setUpCheckerStubs } from './checkerTestHelpers';

function getSettledQuestion() {
    return 'What should happen to the old viewer file?';
}

function getSettledAnswer() {
    return 'Leave it';
}

function getAskedMessages() {
    const toolUse = { tool_use_id: 'toolu_1', tool: 'AskUserQuestion', input: { questions: [] }, result: { questions: [], answers: { [getSettledQuestion()]: getSettledAnswer() } }, text: 'answered' };
    return [
        { role: 'assistant', text: '', toolUses: [toolUse] },
        { role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: 'toolu_1', text: 'answered', isError: false }] },
    ];
}

async function assertEarlierAskUserQuestionAnswersAreSentToEveryModelCall($: Engine, on: On) {
    const { modelPrompts } = setUpCheckerStubs(on, ['no', 'no', 'no'], undefined, undefined, true, undefined, [], getAskedMessages());
    await executeTurnAndWait($, 'there is a crash in the viewer');
    expect(modelPrompts).toHaveLength(7);
    for (const prompt of modelPrompts) {
        expect(prompt).toContain(getSettledQuestion());
        expect(prompt).toContain(getSettledAnswer());
    }
}

test('test_earlier_ask_user_question_answers_are_sent_to_every_model_call', assertEarlierAskUserQuestionAnswersAreSentToEveryModelCall);

// weak test (2): looks for a text that the test never gives, so it cannot fail
