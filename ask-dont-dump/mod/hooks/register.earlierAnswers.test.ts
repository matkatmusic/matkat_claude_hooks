// import { test, expect } from 'claude-code/testing';
// import type { Engine } from 'claude-code/testing';
// import type { On } from 'claude-code';
// import { executeTurnAndWait, setUpCheckerStubs } from './checkerTestHelpers';

// test('test_earlier_ask_user_question_answers_are_sent_to_every_model_call', async ($: Engine, on: On) => {
//     const settledQuestion = 'What should happen to the old viewer file?';
//     const settledAnswer = 'Leave it';
//     const toolUse = { tool_use_id: 'toolu_1', tool: 'AskUserQuestion', input: { questions: [] }, result: { questions: [], answers: { [settledQuestion]: settledAnswer } }, text: 'answered' };
//     const askedMessage = { role: 'assistant', text: '', toolUses: [toolUse] };
//     const answerMessage = { role: 'user', text: '', toolUses: [], toolResults: [{ tool_use_id: 'toolu_1', text: 'answered', isError: false }] };
//     const askedMessages = [askedMessage, answerMessage];
//     const { modelPrompts } = setUpCheckerStubs(on, ['no', 'no', 'no'], undefined, undefined, true, undefined, [], askedMessages);
//     await executeTurnAndWait($, 'there is a crash in the viewer');
//     expect(modelPrompts).toHaveLength(7);
//     for (const prompt of modelPrompts) {
//         expect(prompt).toContain(settledQuestion);
//         expect(prompt).toContain(settledAnswer);
//     }
// });

// weak test (2): looks for a text that the test never gives, so it cannot fail
