import { expect, test } from 'bun:test';
import { parseTranscript } from './parseTranscript';
import { createLine, createNewFormatLines, getNewNudgeText } from './turnChecksTestHelpers';

test('a new-format nudge maps the details file to the checks and keeps the phrases', () => {
    const first = parseTranscript(createNewFormatLines(true)).rows[0];
    const states: string[] = [];
    for (const check of first.checks)
        states.push(check.state);
    expect(states).toEqual(['quiet', 'fired', 'quiet', 'fired', 'quiet', 'quiet', 'quiet']);
    expect(first.checks[1].phrase).toBe('first phrase');
    expect(first.checks[3].phrase).toBe('second phrase');
    expect(parseTranscript(createNewFormatLines(true)).rows[1].checks[0].state).toBe('not checked');
});

test('a new-format nudge with no Read result marks every check as details not read', () => {
    const first = parseTranscript(createNewFormatLines(false)).rows[0];
    let areAllChecksDetailsNotRead = true;
    for (const check of first.checks) {
        const isDetailsNotRead = check.state === 'fired (details not read)';
        if (!isDetailsNotRead)
            areAllChecksDetailsNotRead = false;
    }
    expect(areAllChecksDetailsNotRead).toBe(true);
});

test('a nudge with no reply before it throws', () => {
    const lone = createLine('u1', 'user', getNewNudgeText(), { origin: { kind: 'plugin', name: 'ask-dont-dump' } });
    function parseLoneTranscript() {
        return parseTranscript(lone);
    }
    expect(parseLoneTranscript).toThrow();
});
