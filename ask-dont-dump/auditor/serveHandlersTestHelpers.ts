// test-helpers
import { tmpdir } from 'node:os';

export function getTranscriptPath(): string {
    return `${tmpdir()}/auditor-serve-test-transcript.jsonl`;
}

export async function writeSessionTranscript(transcriptPath: string, sessionId: string, cwd?: string): Promise<void> {
    const prompt = { type: 'user', uuid: 'u1', sessionId, cwd, timestamp: '2026-10-30T06:00:00.000Z', origin: { kind: 'human' }, message: { content: 'a question' } };
    const reply = { type: 'assistant', uuid: 'u2', sessionId, cwd, timestamp: '2026-10-30T06:00:01.000Z', message: { id: 'm1', content: [{ type: 'text', text: 'a reply with <b>markup</b>' }] } };
    await Bun.write(transcriptPath, `${JSON.stringify(prompt)}\n${JSON.stringify(reply)}\n`);
}

export async function writeTranscript(): Promise<void> {
    await writeSessionTranscript(getTranscriptPath(), 'serve-test');
}

export function createMarkRequest(body: object) {
    return new Request('http://127.0.0.1/mark', { method: 'POST', body: JSON.stringify(body) });
}
