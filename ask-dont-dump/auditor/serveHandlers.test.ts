import { expect, test } from 'bun:test';
import { rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { parseTranscript } from './parseTranscript';
import { applyExpectedActionRequest, applyMarkRequest } from './serveHandlers';
import { createMarkRequest, getTranscriptPath, writeSessionTranscript, writeTranscript } from './serveHandlersTestHelpers';

test('a mark with an unknown verdict is denied', async () => {
    await writeTranscript();
    const response = await applyMarkRequest(createMarkRequest({ replyUuid: 'u2', question: 'q', verdict: 'maybe', reason: '', note: '' }), getTranscriptPath());
    expect(response.status).toBe(400);
});

test('a new marks file stores the transcript path with the home folder as a tilde', async () => {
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
});

test('a mark for an unknown reply is denied', async () => {
    await writeTranscript();
    const response = await applyMarkRequest(createMarkRequest({ replyUuid: 'nope', question: 'q', verdict: 'wrong', reason: '', note: '' }), getTranscriptPath());
    expect(response.status).toBe(400);
});

test('a mark with an unknown expectedAction is denied', async () => {
    await writeTranscript();
    const response = await applyExpectedActionRequest(createMarkRequest({ replyUuid: 'u2', expectedAction: 'maybe' }), getTranscriptPath());
    expect(response.status).toBe(400);
});
