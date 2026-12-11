import { expect, test } from 'bun:test';
import { parseTranscript } from './parseTranscript';

test('a chat log that starts before the audit start throws', () => {
    const earlyLine = JSON.stringify({ type: 'user', uuid: 'u1', sessionId: 's1', timestamp: '2026-10-30T05:59:59.000Z', message: { id: undefined, content: 'q' }, origin: { kind: 'human' } });
    function parseEarlyLine() {
        parseTranscript(earlyLine);
    }
    expect(parseEarlyLine).toThrow('before the audit start');
});
