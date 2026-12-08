import { expect, test } from 'bun:test';
import { getReplyChecks } from '../mod/hooks/replyChecks';
import { parseTranscript } from './parseTranscript';

function createLine(uuid: string, type: string, content: unknown, extra: Record<string, unknown> = {}, messageId?: string) {
    return JSON.stringify({ type, uuid, sessionId: 's1', timestamp: '2026-10-30T06:00:00.000Z', message: { id: messageId, content }, ...extra });
}

function getNewNudgePath(): string {
    return '/work/p/.claude_hooks/ask-dont-dump/s1.json';
}

function getNewNudgeText(): string {
    return `The ask-dont-dump plugin sent a message:\nask-dont-dump flagged your last reply. Read ${getNewNudgePath()} and do each item in its "do" list.`;
}

function formatNumberedDetails(detailsJson: string): string {
    const detailLines = detailsJson.split('\n');
    const numberedLines: string[] = [];
    for (const [i, text] of detailLines.entries())
        numberedLines.push(`${String(i + 1).padStart(6, ' ')}→${text}`);
    return numberedLines.join('\n');
}

function createNewFormatLines(hasReadResult: boolean) {
    const detailsJson = JSON.stringify([{ did: getReplyChecks()[1].did, do: 'a', proof: 'first phrase' }, { did: getReplyChecks()[3].did, do: 'b', proof: 'second phrase' }], null, 2);
    const numberedJson = formatNumberedDetails(detailsJson);
    const readCall = [{ type: 'tool_use', id: 'read1', name: 'Read', input: { file_path: getNewNudgePath() } }];
    const lines = [
        createLine('u1', 'user', 'q', { origin: { kind: 'human' } }),
        createLine('u2', 'assistant', [{ type: 'text', text: 'the reply' }], {}, 'm1'),
        createLine('u3', 'user', getNewNudgeText(), { origin: { kind: 'plugin', name: 'ask-dont-dump' } }),
        createLine('u4', 'assistant', readCall, {}, 'm2'),
    ];
    if (hasReadResult)
        lines.push(createLine('u5', 'user', [{ type: 'tool_result', tool_use_id: 'read1', content: numberedJson }]));
    lines.push(createLine('u6', 'assistant', [{ type: 'text', text: 'done' }], {}, 'm3'));
    return lines.join('\n');
}

function assertNewFormatNudgeMapsDetailsToChecksAndKeepsPhrases() {
    const first = parseTranscript(createNewFormatLines(true)).rows[0];
    const states: string[] = [];
    for (const check of first.checks)
        states.push(check.state);
    expect(states).toEqual(['quiet', 'fired', 'quiet', 'fired', 'quiet', 'quiet', 'quiet']);
    expect(first.checks[1].phrase).toBe('first phrase');
    expect(first.checks[3].phrase).toBe('second phrase');
    expect(parseTranscript(createNewFormatLines(true)).rows[1].checks[0].state).toBe('not checked');
}

function assertNewFormatNudgeWithNoReadResultMarksEveryCheckDetailsNotRead() {
    const first = parseTranscript(createNewFormatLines(false)).rows[0];
    let areAllChecksDetailsNotRead = true;
    for (const check of first.checks) {
        const isDetailsNotRead = check.state === 'fired (details not read)';
        if (!isDetailsNotRead)
            areAllChecksDetailsNotRead = false;
    }
    expect(areAllChecksDetailsNotRead).toBe(true);
}

function assertNudgeWithNoReplyBeforeItThrows() {
    const lone = createLine('u1', 'user', getNewNudgeText(), { origin: { kind: 'plugin', name: 'ask-dont-dump' } });
    function parseLoneTranscript() {
        return parseTranscript(lone);
    }
    expect(parseLoneTranscript).toThrow();
}

test('a new-format nudge maps the details file to the checks and keeps the phrases', assertNewFormatNudgeMapsDetailsToChecksAndKeepsPhrases);

test('a new-format nudge with no Read result marks every check as details not read', assertNewFormatNudgeWithNoReadResultMarksEveryCheckDetailsNotRead);

test('a nudge with no reply before it throws', assertNudgeWithNoReplyBeforeItThrows);
