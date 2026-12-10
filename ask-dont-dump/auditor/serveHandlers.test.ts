import { expect, test } from 'bun:test';
import { rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { parseTranscript } from './parseTranscript';
import { applyExpectedActionRequest, applyMarkRequest } from './serveHandlers';

function getTranscriptPath(): string {
    return `${tmpdir()}/auditor-serve-test-transcript.jsonl`;
}

function getReplyText(): string {
    return 'a reply with <b>markup</b>';
}

async function writeSessionTranscript(transcriptPath: string, sessionId: string, cwd?: string): Promise<void> {
    const prompt = { type: 'user', uuid: 'u1', sessionId, cwd, timestamp: '2026-10-30T06:00:00.000Z', origin: { kind: 'human' }, message: { content: 'a question' } };
    const reply = { type: 'assistant', uuid: 'u2', sessionId, cwd, timestamp: '2026-10-30T06:00:01.000Z', message: { id: 'm1', content: [{ type: 'text', text: getReplyText() }] } };
    await Bun.write(transcriptPath, `${JSON.stringify(prompt)}\n${JSON.stringify(reply)}\n`);
}

async function writeTranscript(): Promise<void> {
    await writeSessionTranscript(getTranscriptPath(), 'serve-test');
}

function createMarkRequest(body: object) {
    return new Request('http://127.0.0.1/mark', { method: 'POST', body: JSON.stringify(body) });
}

async function assertMarkWithUnknownVerdictIsDenied() {
    await writeTranscript();
    const response = await applyMarkRequest(createMarkRequest({ replyUuid: 'u2', question: 'q', verdict: 'maybe', reason: '', note: '' }), getTranscriptPath());
    expect(response.status).toBe(400);
}

async function assertNewMarksFileStoresTranscriptPathWithTilde() {
    const homeTranscriptPath = `${homedir()}/auditor-home-test-transcript.jsonl`;
    const homeMarksPath = `${import.meta.dir}/marks/home-test.json`;
    await writeSessionTranscript(homeTranscriptPath, 'home-test');
    const parsed = parseTranscript(await Bun.file(homeTranscriptPath).text());
    const firstQuestion = parsed.rows[0].checks[0].question;
    await applyMarkRequest(createMarkRequest({ replyUuid: 'u2', question: firstQuestion, verdict: 'wrong', reason: '', note: '' }), homeTranscriptPath);
    const marksText = await Bun.file(homeMarksPath).text();
    rmSync(homeMarksPath);
    rmSync(homeTranscriptPath);
    const marks = JSON.parse(marksText);
    expect(marks.transcriptPath.startsWith('~')).toBe(true);
    expect(marksText).not.toContain(homedir());
}

async function assertMarkForUnknownReplyIsDenied() {
    await writeTranscript();
    const response = await applyMarkRequest(createMarkRequest({ replyUuid: 'nope', question: 'q', verdict: 'wrong', reason: '', note: '' }), getTranscriptPath());
    expect(response.status).toBe(400);
}

async function assertMarkWithUnknownExpectedActionIsDenied() {
    await writeTranscript();
    const response = await applyExpectedActionRequest(createMarkRequest({ replyUuid: 'u2', expectedAction: 'maybe' }), getTranscriptPath());
    expect(response.status).toBe(400);
}

test('a mark with an unknown verdict is denied', assertMarkWithUnknownVerdictIsDenied);

test('a new marks file stores the transcript path with the home folder as a tilde', assertNewMarksFileStoresTranscriptPathWithTilde);

test('a mark for an unknown reply is denied', assertMarkForUnknownReplyIsDenied);

test('a mark with an unknown expectedAction is denied', assertMarkWithUnknownExpectedActionIsDenied);
