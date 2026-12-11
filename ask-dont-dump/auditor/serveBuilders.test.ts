import { expect, test } from 'bun:test';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { buildBatchState, buildPage } from './serveBuilders';
import { applyExpectedActionRequest } from './serveHandlers';
import { createBatchFixture, getReplyText, removeBatchFixture, writeSessionTranscript } from './serveBuildersTestHelpers';

test('the page embeds the replies and escapes the less-than sign', async () => {
    const transcriptPath = `${tmpdir()}/auditor-serve-test-transcript.jsonl`;
    await writeSessionTranscript(transcriptPath, 'serve-test');
    const page = await buildPage(transcriptPath);
    expect(page).toContain('a reply with \\u003cb>markup\\u003c/b>');
    expect(page).not.toContain(getReplyText());
    expect(page).not.toContain('__DATA_JSON__');
});

test('a valid expectedAction saves and the batch state lists only open tasks in number order', async () => {
    const batchTranscriptPath = `${tmpdir()}/auditor-batch-test-transcript.jsonl`;
    const batchMarksPath = `${import.meta.dir}/marks/batch-test.json`;
    const tasks = [{ id: '10', subject: 'ten', status: 'pending' }, { id: '2', subject: 'two', status: 'in_progress' }, { id: '5', subject: 'five', status: 'completed' }];
    const fixture = await createBatchFixture('batch-test', batchTranscriptPath, tasks);
    const markRequest = new Request('http://127.0.0.1/mark', { method: 'POST', body: JSON.stringify({ replyUuid: 'u2', expectedAction: 'askAndTask' }) });
    const response = await applyExpectedActionRequest(markRequest, batchTranscriptPath);
    const batchState = await buildBatchState(batchTranscriptPath);
    rmSync(batchMarksPath);
    rmSync(batchTranscriptPath);
    removeBatchFixture(fixture);
    expect(response.status).toBe(200);
    expect(batchState).toEqual([{ agentReply: getReplyText(), userPrompt: 'a question', openTasks: '#2 two\n#10 ten' }]);
    expect(batchState[0]).not.toHaveProperty('expectedAction');
});

test('the batch state throws when a reply has no expectedAction', async () => {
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
});
