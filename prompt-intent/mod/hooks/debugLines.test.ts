import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import { filterDebugLines, findDebugLine, getCallIds, getDebugLineKinds, getDebugOffDispatchText, getDebugOnDispatchText, getReplyTexts, parseDebugLines, registerDebugLineWatch } from './debugLineStubs';
import { getNoWriteResult } from './debugLinesTestHelpers';
import { getNoReply, getTypedPrompt, getYesReply, setUpStubs } from './testStubs';

test('test_debug_logging_off_writes_no_debug_lines', async ($: Engine, on: On) => {
    const runs = registerDebugLineWatch(on);
    setUpStubs(on, [getYesReply(), getNoReply(), getNoReply()], getDebugOffDispatchText());
    await $.prompt.submit(getTypedPrompt());
    expect(runs).toHaveLength(0);
});

test('test_debug_logging_on_logs_the_hook_input', async ($: Engine, on: On) => {
    const runs = registerDebugLineWatch(on);
    setUpStubs(on, [getYesReply(), getNoReply(), getNoReply()], getDebugOnDispatchText());
    await $.prompt.submit(getTypedPrompt());
    const input = findDebugLine(parseDebugLines(runs), 'hook.input');
    expect(input?.source).toBe('prompt-intent');
    expect(input?.event).toBe('prompt.submit');
    expect(input?.hook).toBe('addIntentContext');
    expect(input?.input?.text).toBe(getTypedPrompt().text);
    expect(runs[0]?.argv.join(' ')).toContain('/work/p/.claude_hooks/debug/sess-9.jsonl');
});

test('test_debug_logging_on_logs_the_hook_output', async ($: Engine, on: On) => {
    const runs = registerDebugLineWatch(on);
    setUpStubs(on, [getYesReply(), getNoReply(), getNoReply()], getDebugOnDispatchText());
    await $.prompt.submit(getTypedPrompt());
    const output = findDebugLine(parseDebugLines(runs), 'hook.output');
    expect(output?.passedToNext).toHaveLength(1);
    expect(output?.passedToNext?.[0]?.context).toHaveLength(1);
    expect(output?.returned?.context).toHaveLength(1);
});

test('test_debug_logging_on_logs_each_model_request_and_reply', async ($: Engine, on: On) => {
    const runs = registerDebugLineWatch(on);
    setUpStubs(on, [getYesReply(), getNoReply(), getNoReply(), getNoReply()], getDebugOnDispatchText());
    await $.prompt.submit(getTypedPrompt());
    const lines = parseDebugLines(runs);
    const requests = filterDebugLines(lines, 'model.request');
    const replies = filterDebugLines(lines, 'model.reply');
    expect(requests).toHaveLength(4);
    expect(replies).toHaveLength(4);
    expect(requests[0]?.request?.prompt).toContain(getTypedPrompt().text);
    expect(requests[0]?.request?.model).toBe('claude-haiku-5-5');
    expect(getReplyTexts(replies)).toContain(getYesReply());
    expect(new Set(getCallIds(replies)).size).toBe(4);
});

test('test_a_throwing_hook_leaves_its_input_line_and_no_output_line', async ($: Engine, on: On) => {
    const runs = registerDebugLineWatch(on);
    setUpStubs(on, ['yes, a bug', getNoReply(), getNoReply()], getDebugOnDispatchText());
    on('fs.write', getNoWriteResult);
    await $.prompt.submit(getTypedPrompt());
    const kinds = getDebugLineKinds(parseDebugLines(runs));
    expect(kinds).toContain('hook.input');
    expect(kinds).not.toContain('hook.output');
});
