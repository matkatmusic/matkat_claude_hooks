import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';
import { getAllOnDispatchText, getNoReply, getTypedPrompt, setUpStubs } from './testStubs';

interface WriteRecord { path: string; text: string }

function getWorkSessionRoot() {
    return { value: '/work/p' };
}

function getWorkSessionId() {
    return { value: 'sess-9' };
}

function createWriteRecorder(writes: WriteRecord[]) {
    function recordWrite(_$: EngineInterface, e: WriteRecord) {
        writes.push(e);
        return { value: undefined };
    }
    return recordWrite;
}

function registerWriteStubs(on: On, writes: WriteRecord[]) {
    on('fs.write', createWriteRecorder(writes));
    on('session.root', getWorkSessionRoot);
    on('session.id', getWorkSessionId);
}

async function assertAbortedModelReplyAddsNoContextAndLogsNoFailure($: Engine, on: On) {
    const writes: WriteRecord[] = [];
    const seen = setUpStubs(on, [], getAllOnDispatchText(), false, 'aborted');
    registerWriteStubs(on, writes);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.modelCalls).toBeGreaterThan(0);
    expect(seen.context).toBeUndefined();
    expect(writes).toHaveLength(0);
}

// The hook throws on bad JSON: it adds no context and its failure is logged.
async function assertThrowingHookIsLoggedAndAddsNoContext($: Engine, on: On) {
    const writes: WriteRecord[] = [];
    const seen = setUpStubs(on, ['yes, a bug', getNoReply(), getNoReply()]);
    registerWriteStubs(on, writes);
    await $.prompt.submit(getTypedPrompt());
    expect(seen.context).toBeUndefined();
    expect(writes).toHaveLength(1);
    expect(writes[0]?.path).toBe('/work/p/.claude_hooks/logs/1970-01-01/prompt-intent.log');
    expect(writes[0]?.text).toContain('1970-01-01T00:00:00.000Z session=sess-9 event=prompt.submit throw: ');
}

test('test_a_throwing_hook_is_logged_and_adds_no_context',assertThrowingHookIsLoggedAndAddsNoContext);
test('test_aborted_model_reply_adds_no_context_and_logs_no_failure', assertAbortedModelReplyAddsNoContextAndLogsNoFailure);
