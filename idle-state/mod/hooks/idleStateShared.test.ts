import { test, expect } from 'claude-code/testing';
import { clearState, encodeRegexCharacters, formatTwoDigits, getIdleState } from './idleStateShared';

test('formatTwoDigits pads single digits with a zero', () => {
    expect(formatTwoDigits(5)).toBe('05');
    expect(formatTwoDigits(0)).toBe('00');
    expect(formatTwoDigits(12)).toBe('12');
});
test('encodeRegexCharacters escapes each regex special character', () => {
    expect(encodeRegexCharacters('node server.js --port=(80)')).toBe('node server\\.js --port=\\(80\\)');
    expect(encodeRegexCharacters('a|b*c+d?e[f]{g}^$')).toBe('a\\|b\\*c\\+d\\?e\\[f\\]\\{g\\}\\^\\$');
});
test('encodeRegexCharacters keeps text with no special characters', () => {
    expect(encodeRegexCharacters('bun run server')).toBe('bun run server');
    expect(encodeRegexCharacters('')).toBe('');
});
test('clearState clears the state and passes the event to next', () => {
    getIdleState().stateFilePath = '/work/state.json';
    getIdleState().isWritingState = true;
    const seenEvents: string[] = [];
    function appendSeenEvent(e: string) {
        seenEvents.push(e);
        return 'next result';
    }
    const result = clearState(undefined, 'the event', appendSeenEvent);
    expect(result).toBe('next result');
    expect(seenEvents).toEqual(['the event']);
    expect(getIdleState().stateFilePath).toBeUndefined();
    expect(getIdleState().isWritingState).toBe(false);
});
