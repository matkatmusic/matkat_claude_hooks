import { expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { parseTranscript } from './parseTranscript';
import { applyExpectedActionRequest, applyMarkRequest, buildBatchState, buildPage } from './serveHandlers';

interface TaskFixture { id: string; subject: string; status: string }
interface BatchFixture { projectDir: string; configDir: string; oldConfigDir: string | undefined }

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

async function createBatchFixture(sessionId: string, transcriptPath: string, tasks: TaskFixture[]): Promise<BatchFixture> {
    const projectDir = mkdtempSync(`${tmpdir()}/auditor-batch-project-`);
    const configDir = mkdtempSync(`${tmpdir()}/auditor-batch-config-`);
    const oldConfigDir = process.env.CLAUDE_CONFIG_DIR;
    process.env.CLAUDE_CONFIG_DIR = configDir;
    await Bun.write(`${projectDir}/.claude/settings.json`, JSON.stringify({ env: { CLAUDE_CODE_TASK_LIST_ID: 'list-1' } }));
    for (const task of tasks)
        await Bun.write(`${configDir}/tasks/list-1/${task.id}.json`, JSON.stringify(task));
    await writeSessionTranscript(transcriptPath, sessionId, projectDir);
    return { projectDir, configDir, oldConfigDir };
}

function removeBatchFixture(fixture: BatchFixture): void {
    rmSync(fixture.projectDir, { recursive: true });
    rmSync(fixture.configDir, { recursive: true });
    if (fixture.oldConfigDir === undefined)
        delete process.env.CLAUDE_CONFIG_DIR;
    else
        process.env.CLAUDE_CONFIG_DIR = fixture.oldConfigDir;
}

async function assertPageEmbedsRepliesAndEscapesLessThanSign() {
    await writeTranscript();
    const page = await buildPage(getTranscriptPath());
    expect(page).toContain('a reply with \\u003cb>markup\\u003c/b>');
    expect(page).not.toContain(getReplyText());
    expect(page).not.toContain('__DATA_JSON__');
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

async function assertValidExpectedActionSavesAndBatchStateListsOnlyOpenTasks() {
    const batchTranscriptPath = `${tmpdir()}/auditor-batch-test-transcript.jsonl`;
    const batchMarksPath = `${import.meta.dir}/marks/batch-test.json`;
    const tasks = [{ id: '10', subject: 'ten', status: 'pending' }, { id: '2', subject: 'two', status: 'in_progress' }, { id: '5', subject: 'five', status: 'completed' }];
    const fixture = await createBatchFixture('batch-test', batchTranscriptPath, tasks);
    const response = await applyExpectedActionRequest(createMarkRequest({ replyUuid: 'u2', expectedAction: 'askAndTask' }), batchTranscriptPath);
    const batchState = await buildBatchState(batchTranscriptPath);
    rmSync(batchMarksPath);
    rmSync(batchTranscriptPath);
    removeBatchFixture(fixture);
    expect(response.status).toBe(200);
    expect(batchState).toEqual([{ agentReply: getReplyText(), userPrompt: 'a question', openTasks: '#2 two\n#10 ten' }]);
    expect(batchState[0]).not.toHaveProperty('expectedAction');
}

async function assertBatchStateThrowsWhenReplyHasNoExpectedAction() {
    const missingTranscriptPath = `${tmpdir()}/auditor-missing-test-transcript.jsonl`;
    const fixture = await createBatchFixture('missing-test', missingTranscriptPath, [{ id: '1', subject: 'one', status: 'pending' }]);
    let thrownMessage = '';
    try {
        await buildBatchState(missingTranscriptPath);
    }
    catch (error) {
        thrownMessage = (error as Error).message;
    }
    rmSync(missingTranscriptPath);
    removeBatchFixture(fixture);
    expect(thrownMessage).toContain('u2');
}

test('the page embeds the replies and escapes the less-than sign', assertPageEmbedsRepliesAndEscapesLessThanSign);

test('a mark with an unknown verdict is denied', assertMarkWithUnknownVerdictIsDenied);

test('a new marks file stores the transcript path with the home folder as a tilde', assertNewMarksFileStoresTranscriptPathWithTilde);

test('a mark for an unknown reply is denied', assertMarkForUnknownReplyIsDenied);

test('a mark with an unknown expectedAction is denied', assertMarkWithUnknownExpectedActionIsDenied);

test('a valid expectedAction saves and the batch state lists only open tasks in number order', assertValidExpectedActionSavesAndBatchStateListsOnlyOpenTasks);

test('the batch state throws when a reply has no expectedAction', assertBatchStateThrowsWhenReplyHasNoExpectedAction);
