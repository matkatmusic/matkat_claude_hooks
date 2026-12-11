import { test, expect } from 'claude-code/testing';
import { createFakeEngine } from './fakeEngineHelpers';
import { getAssistantMessage } from './idleStateTestHelpers';

test('fake engine fs.exists follows existingPaths', async () => {
    const { fake, engine: $ } = createFakeEngine([]);
    expect(await $.fs.exists('/work/p')).toBe(false);
    fake.existingPaths.push('/work/p');
    expect(await $.fs.exists('/work/p')).toBe(true);
});

test('fake engine records writes, commands and prompts', async () => {
    const { fake, engine: $ } = createFakeEngine([]);
    await $.fs.write('/a', 'b');
    await $.command.run({ command: 'exit' });
    await $.prompt.submit({ text: 'hello' });
    expect(fake.written).toEqual([{ path: '/a', text: 'b' }]);
    expect(fake.commands).toEqual(['exit']);
    expect(fake.submitted).toEqual(['hello']);
});

test('fake engine returns the messages and session values', async () => {
    const messages = [getAssistantMessage('hi')];
    const { engine: $ } = createFakeEngine(messages);
    expect(await $.session.messages()).toBe(messages);
    expect(await $.session.root()).toBe('/work/p');
    expect(await $.session.id()).toBe('abcdef1234567890');
});

test('fake engine records timers and moves the clock', async () => {
    const { fake, engine: $ } = createFakeEngine([]);
    function clearNothing() {
        return undefined;
    }
    $.clock.after(500, clearNothing);
    expect(fake.timers).toEqual([{ ms: 500, run: clearNothing }]);
    fake.nowMs += 1000;
    expect(await $.clock.now()).toBe(fake.nowMs);
});
