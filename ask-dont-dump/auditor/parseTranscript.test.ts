import { expect, test } from 'bun:test';
import { parseTranscript } from './parseTranscript';

function buildLine(uuid: string, type: string, content: unknown, extra: Record<string, unknown> = {}, messageId?: string) {
    return JSON.stringify({ type, uuid, sessionId: 's1', timestamp: '2026-10-30T06:00:00.000Z', message: { id: messageId, content }, ...extra });
}

function parseChatLogThatStartsBeforeAuditStart() {
    const early = buildLine('u1', 'user', 'q', { origin: { kind: 'human' }, timestamp: '2026-10-30T05:59:59.000Z' });
    parseTranscript(early);
}

function assertChatLogThatStartsBeforeAuditStartThrows() {
    expect(parseChatLogThatStartsBeforeAuditStart).toThrow('before the audit start');
}

test('a chat log that starts before the audit start throws', assertChatLogThatStartsBeforeAuditStartThrows);
