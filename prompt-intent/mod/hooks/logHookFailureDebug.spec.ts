// Disabled: the one test set is in claude_hooks/tests/logHookFailure*.test.ts.
// // @ts-ignore bun:test has no types in this tsconfig
// import { test, expect } from "bun:test";
// import { wrapNextForDebugLog } from './logHookFailure';
// import { createDebugFiles, createFakeEngine, getSeenEvent, type DebugLine } from './logHookFailureStubs';
//
// async function assertDebugOffHandsBackTheOriginalNext() {
//     // Turn debug logging off and wrap a next function.
//     const $ = createFakeEngine(createDebugFiles(false), []);
//     const wrapped = await wrapNextForDebugLog($, 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
//     // The wrapped next is the original function.
//     expect(wrapped.next).toBe(getSeenEvent);
// }
//
// async function assertDebugOffLogsNothing() {
//     // Turn debug logging off, wrap a next function, call it, and finish.
//     const lines: DebugLine[] = [];
//     const wrapped = await wrapNextForDebugLog(createFakeEngine(createDebugFiles(false), lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
//     await wrapped.next({ text: 'hi' });
//     await wrapped.finish('done');
//     // No line is written.
//     expect(lines).toHaveLength(0);
// }
//
// async function assertDebugOnWritesOneInputLineAtOnce() {
//     // Turn debug logging on and wrap a next function.
//     const lines: DebugLine[] = [];
//     await wrapNextForDebugLog(createFakeEngine(createDebugFiles(true), lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
//     // One input line is written with the input.
//     expect(lines).toHaveLength(1);
//     const inputLine = lines[0];
//     if (inputLine === undefined)
//         throw new Error('no input line was written');
//     expect(inputLine.kind).toBe('hook.input');
//     expect(inputLine.input).toEqual({ text: 'hi' });
// }
//
// async function assertDebugLineNamesTheHookEventAndSource() {
//     // Turn debug logging on and wrap a next function.
//     const lines: DebugLine[] = [];
//     await wrapNextForDebugLog(createFakeEngine(createDebugFiles(true), lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
//     // The line names the hook, the event, the plugin and the time.
//     const inputLine = lines[0];
//     if (inputLine === undefined)
//         throw new Error('no input line was written');
//     expect(inputLine.hook).toBe('hookA');
//     expect(inputLine.event).toBe('prompt.submit');
//     expect(inputLine.source).toBe('fake-mod');
//     expect(inputLine.time).toBe('2026-11-05T12:00:00.000Z');
// }
//
// async function assertFinishWritesTheReturnedValue() {
//     // Turn debug logging on, wrap a next function, and finish with a returned value.
//     const lines: DebugLine[] = [];
//     const wrapped = await wrapNextForDebugLog(createFakeEngine(createDebugFiles(true), lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
//     await wrapped.finish({ done: true });
//     // The second line is an output line with the returned value.
//     const outputLine = lines[1];
//     if (outputLine === undefined)
//         throw new Error('no output line was written');
//     expect(outputLine.kind).toBe('hook.output');
//     expect(outputLine.returned).toEqual({ done: true });
// }
//
// async function assertFinishWritesEveryCallPassedToNext() {
//     // Turn debug logging on, wrap a next function, and call it twice.
//     const lines: DebugLine[] = [];
//     const wrapped = await wrapNextForDebugLog(createFakeEngine(createDebugFiles(true), lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
//     await wrapped.next({ text: 'one' });
//     await wrapped.next({ text: 'two' });
//     await wrapped.finish('done');
//     // The output line lists both calls in order.
//     const outputLine = lines[1];
//     if (outputLine === undefined)
//         throw new Error('no output line was written');
//     expect(outputLine.passedToNext).toEqual([{ text: 'one' }, { text: 'two' }]);
// }
//
// async function assertFinishWritesAnEmptyListWhenNextIsNeverCalled() {
//     // Turn debug logging on, wrap a next function, and finish with no call.
//     const lines: DebugLine[] = [];
//     const wrapped = await wrapNextForDebugLog(createFakeEngine(createDebugFiles(true), lines), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
//     await wrapped.finish('done');
//     // The output line holds an empty list.
//     const outputLine = lines[1];
//     if (outputLine === undefined)
//         throw new Error('no output line was written');
//     expect(outputLine.passedToNext).toEqual([]);
// }
//
// async function assertWrappedNextStillReturnsTheValueOfTheOriginal() {
//     // Turn debug logging on and wrap a next function.
//     const wrapped = await wrapNextForDebugLog(createFakeEngine(createDebugFiles(true), []), 'hookA', 'prompt.submit', { text: 'hi' }, getSeenEvent);
//     // Call the wrapped next.
//     const returned = await wrapped.next({ text: 'one' });
//     // The value is the one the original makes.
//     expect(returned).toEqual({ text: 'one', seen: true });
// }
//
// test('test_debug_off_hands_back_the_original_next', assertDebugOffHandsBackTheOriginalNext);
// test('test_debug_off_logs_nothing', assertDebugOffLogsNothing);
// test('test_debug_on_writes_one_input_line_at_once', assertDebugOnWritesOneInputLineAtOnce);
// test('test_debug_line_names_the_hook_event_and_source', assertDebugLineNamesTheHookEventAndSource);
// test('test_finish_writes_the_returned_value', assertFinishWritesTheReturnedValue);
// test('test_finish_writes_every_call_passed_to_next', assertFinishWritesEveryCallPassedToNext);
// test('test_finish_writes_an_empty_list_when_next_is_never_called', assertFinishWritesAnEmptyListWhenNextIsNeverCalled);
// test('test_wrapped_next_still_returns_the_value_of_the_original', assertWrappedNextStillReturnsTheValueOfTheOriginal);
//
