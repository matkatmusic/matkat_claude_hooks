import { test, expect } from 'claude-code/testing';
import { QUESTIONS_TEXT, TURN_ANSWER, setUpStubs, readRequestBody } from './registerTestHelpers';

async function assertPlaceholderAloneKeepsTheValueType($: any, on: any) {
    // The field holds only one placeholder, and that value is a number.
    const { fetchCalls } = setUpStubs(on, QUESTIONS_TEXT, '{"duration":"{{hook.durationMs}}"}');
    // The turn ends, so the hook runs.
    await $.turn.complete(TURN_ANSWER);
    // The field is the number 12, not the text "12".
    expect(readRequestBody(fetchCalls).state).toEqual({ duration: 12 });
}
test('test_placeholder_alone_keeps_the_value_type', assertPlaceholderAloneKeepsTheValueType);

async function assertPlaceholderInsideTextFillsAsText($: any, on: any) {
    // The field mixes text and two placeholders. One has spaces inside its braces.
    const { fetchCalls } = setUpStubs(on, QUESTIONS_TEXT, '{"line":"Took {{hook.durationMs}} ms: {{ hook.answer }}"}');
    // The turn ends, so the hook runs.
    await $.turn.complete(TURN_ANSWER);
    // Both placeholders become text inside the line.
    expect(readRequestBody(fetchCalls).state).toEqual({ line: 'Took 12 ms: found a crash' });
}
test('test_placeholder_inside_text_fills_as_text', assertPlaceholderInsideTextFillsAsText);

async function assertPlaceholdersFillInsideNestedObjectsAndLists($: any, on: any) {
    // The template has placeholders inside an object, inside a list, and next to values that are not text.
    const stateText = '{"outer":{"reply":"{{hook.answer}}"},"items":["{{hook.turnId}}",{"folder":"{{other.projectFolder}}"},7,null,true]}';
    const { fetchCalls } = setUpStubs(on, QUESTIONS_TEXT, stateText);
    // The turn ends, so the hook runs.
    await $.turn.complete(TURN_ANSWER);
    // Every level is filled, and the other values stay as they were.
    expect(readRequestBody(fetchCalls).state).toEqual({ outer: { reply: 'found a crash' }, items: ['t1', { folder: '/work/p' }, 7, null, true] });
}
test('test_placeholders_fill_inside_nested_objects_and_lists', assertPlaceholdersFillInsideNestedObjectsAndLists);

async function assertReplacementTextWithDollarSignsStaysExact($: any, on: any) {
    // The answer holds a dollar pattern that text replacement can treat as special.
    const { fetchCalls } = setUpStubs(on, QUESTIONS_TEXT, '{"line":"said: {{hook.answer}}"}');
    // The turn ends with that answer, so the hook runs.
    await $.turn.complete({ ...TURN_ANSWER, answer: 'cost $& more' });
    // The dollar pattern stays exact in the line.
    expect(readRequestBody(fetchCalls).state).toEqual({ line: 'said: cost $& more' });
}
test('test_replacement_text_with_dollar_signs_stays_exact', assertReplacementTextWithDollarSignsStaysExact);

async function assertWrongPlaceholderNameStopsTheRequest($: any, on: any) {
    // The template names a hook field that does not exist.
    const { fetchCalls, toasts, readPaths } = setUpStubs(on, QUESTIONS_TEXT, '{"x":"{{hook.nope}}"}');
    // The turn ends, so the hook runs.
    await $.turn.complete(TURN_ANSWER);
    // The hook did run: it read the template.
    expect(readPaths.at(-1)!.endsWith('/hooks/state.json')).toEqual(true);
    // The hook stopped: it made no request and showed no toast.
    expect(fetchCalls).toHaveLength(0);
    expect(toasts).toHaveLength(0);
}
test('test_wrong_placeholder_name_stops_the_request', assertWrongPlaceholderNameStopsTheRequest);
