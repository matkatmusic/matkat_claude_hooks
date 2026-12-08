import { test, expect } from 'claude-code/testing';
import { TURN_ANSWER, EXAMPLE_QUESTIONS_TEXT, EXAMPLE_STATE_TEXT, setUpStubs, findResultWrites } from './registerTestHelpers';

function getLoggingOffText(): string {
    return '{"values":{"typesafe-template":{"loggingEnabled":false}}}';
}

function getLoggingOnText(): string {
    return '{"values":{"typesafe-template":{"loggingEnabled":true}}}';
}

async function assertUserDispatchFalseTurnsLoggingOff($: any, on: any) {
    // user-dispatch.json turns logging off for this mod.
    const { fetchCalls, existsPaths, fileWrites } = setUpStubs(on, EXAMPLE_QUESTIONS_TEXT, EXAMPLE_STATE_TEXT, { userDispatchText: getLoggingOffText() });
    // The turn ends, so the hook runs.
    await $.turn.complete(TURN_ANSWER);
    // The hook did run: it looked for user-dispatch.json and made the request.
    expect(existsPaths[0]!.endsWith('/dispatcher/user-dispatch.json')).toEqual(true);
    expect(fetchCalls).toHaveLength(1);
    // The hook wrote no log file.
    expect(findResultWrites(fileWrites)).toHaveLength(0);
}
test('test_user_dispatch_false_turns_logging_off', assertUserDispatchFalseTurnsLoggingOff);

async function assertDispatchFalseTurnsLoggingOffWithoutUserDispatch($: any, on: any) {
    // user-dispatch.json does not exist, and dispatch.json turns logging off.
    const { fetchCalls, readPaths, fileWrites } = setUpStubs(on, EXAMPLE_QUESTIONS_TEXT, EXAMPLE_STATE_TEXT, { dispatchText: getLoggingOffText() });
    // The turn ends, so the hook runs.
    await $.turn.complete(TURN_ANSWER);
    // The hook did run: it read dispatch.json and made the request.
    expect(readPaths[0]!.endsWith('/dispatcher/dispatch.json')).toEqual(true);
    expect(fetchCalls).toHaveLength(1);
    // The hook wrote no log file.
    expect(findResultWrites(fileWrites)).toHaveLength(0);
}
test('test_dispatch_false_turns_logging_off_without_user_dispatch', assertDispatchFalseTurnsLoggingOffWithoutUserDispatch);

async function assertUserDispatchTrueWinsOverDispatchFalse($: any, on: any) {
    // user-dispatch.json turns logging on, and dispatch.json turns it off.
    const options = { userDispatchText: getLoggingOnText(), dispatchText: getLoggingOffText() };
    const { fileWrites } = setUpStubs(on, EXAMPLE_QUESTIONS_TEXT, EXAMPLE_STATE_TEXT, options);
    // The turn ends, so the hook runs.
    await $.turn.complete(TURN_ANSWER);
    // The hook writes one log file.
    expect(findResultWrites(fileWrites)).toHaveLength(1);
}
test('test_user_dispatch_true_wins_over_dispatch_false', assertUserDispatchTrueWinsOverDispatchFalse);

async function assertUserDispatchWithoutTheModSectionUsesDispatchValue($: any, on: any) {
    // user-dispatch.json has values for another mod only, and dispatch.json turns logging off.
    const options = { userDispatchText: '{"values":{"other-mod":{"x":"1"}}}', dispatchText: getLoggingOffText() };
    const { fetchCalls, readPaths, fileWrites } = setUpStubs(on, EXAMPLE_QUESTIONS_TEXT, EXAMPLE_STATE_TEXT, options);
    // The turn ends, so the hook runs.
    await $.turn.complete(TURN_ANSWER);
    // The hook did run: it read user-dispatch.json, then dispatch.json, and made the request.
    expect(readPaths[0]!.endsWith('/dispatcher/user-dispatch.json')).toEqual(true);
    expect(readPaths[1]!.endsWith('/dispatcher/dispatch.json')).toEqual(true);
    expect(fetchCalls).toHaveLength(1);
    // The hook wrote no log file.
    expect(findResultWrites(fileWrites)).toHaveLength(0);
}
test('test_user_dispatch_without_the_mod_section_uses_dispatch_value', assertUserDispatchWithoutTheModSectionUsesDispatchValue);
