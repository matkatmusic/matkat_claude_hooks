// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from 'bun:test';
import { registerSwapWithRecordedHandlers } from './swapRecordedHandlers';

// function assertFileExistsHandlerAnswersFalse() {
//     // Register the handlers for a team named "team a".
//     const { registeredHandlers } = registerSwapWithRecordedHandlers('team a');
//     // Ask the file exists handler about a path.
//     const result = registeredHandlers['fs.exists']!({}, { path: '/any/path' });
//     // The answer is false.
//     expect(result).toEqual({ value: false });
// }

// function assertFileReadHandlerAnswersWithSwapPercentThirty() {
//     // Register the handlers for a team named "team a".
//     const { registeredHandlers } = registerSwapWithRecordedHandlers('team a');
//     // Ask the file read handler for the dispatch file.
//     const result = registeredHandlers['fs.read']!({}, { path: '/any/dispatch.json' });
//     // The dispatch file text holds a swap percent of 30.
//     const dispatchFile = JSON.parse(String(result.value));
//     expect(dispatchFile.values['context-exit']['CLAUDE_HOOKS_CONTEXT_EXIT_SWAP_PERCENT']).toBe('30');
// }

// function assertSessionIdHandlerAnswersWithTheTestSessionId() {
//     // Register the handlers for a team named "team a".
//     const { registeredHandlers } = registerSwapWithRecordedHandlers('team a');
//     // Ask the session id handler for the id.
//     const result = registeredHandlers['session.id']!({}, {});
//     // The answer is the test session id.
//     expect(result).toEqual({ value: 'sess-9' });
// }

// function assertSessionUsageHandlerAnswersWithContextPercentThirtyFive() {
//     // Register the handlers for a team named "team a".
//     const { registeredHandlers } = registerSwapWithRecordedHandlers('team a');
//     // Ask the session usage handler for the usage.
//     const result = registeredHandlers['session.usage']!({}, {});
//     // The context percent is 35.
//     expect(result).toEqual({ value: { startedAt: 0, rateLimits: [], context: { percent: 35, window: 200000 } } });
// }

// function assertStopHandlerAnswersWithAnEmptyResult() {
//     // Register the handlers for a team named "team a".
//     const { registeredHandlers } = registerSwapWithRecordedHandlers('team a');
//     // Ask the stop handler for its result.
//     const result = registeredHandlers['classic.Stop']!({}, {});
//     // The answer is an empty result.
//     expect(result).toEqual({});
// }

// test('test_watchSwap_answers_a_file_exists_check_with_false', assertFileExistsHandlerAnswersFalse);
// test('test_watchSwap_answers_a_file_read_with_a_swap_percent_of_thirty', assertFileReadHandlerAnswersWithSwapPercentThirty);
// test('test_watchSwap_answers_the_session_id_with_the_test_session_id', assertSessionIdHandlerAnswersWithTheTestSessionId);
// test('test_watchSwap_answers_the_session_usage_with_a_context_percent_of_thirty_five', assertSessionUsageHandlerAnswersWithContextPercentThirtyFive);
// test('test_watchSwap_answers_a_stop_with_an_empty_result', assertStopHandlerAnswersWithAnEmptyResult);
