import { test, expect } from 'claude-code/testing';
import { getLateLimitMinutes, getMsPerMinute, getIdleState } from './idleStateShared';
import { scheduleStatePrompt, sendStatePrompt } from './statePrompt';
import { createFakeEngine } from './fakeEngineHelpers';
import { resetIdleState } from './stateWritingTestHelpers';

test('sendStatePrompt clears the writing state, removes the marker and logs the failure when prompt.submit rejects', async () => {
    resetIdleState();
    const { fake, engine } = createFakeEngine([]);
    fake.submitFailure = 'submit refused';
    await sendStatePrompt(engine);
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(getIdleState().isWritingState).toBe(false);
    expect(fake.argvs[fake.argvs.length - 1]).toEqual(['rm', '-f', '/plugin/../../dispatcher/stop-hooks-off/abcdef1234567890']);
    const failureLog = fake.written[fake.written.length - 1];
    expect(failureLog?.path).toMatch(/^\/work\/p\/\.claude_hooks\/logs\/\d{4}-\d{2}-\d{2}\/idle-state\.log$/);
    expect(failureLog?.text).toContain('submit refused');
});

test('scheduleStatePrompt sends the state prompt when the timer fires', async () => {
    resetIdleState();
    const { fake, engine } = createFakeEngine([]);
    await scheduleStatePrompt(engine, 55);
    expect(fake.timers).toHaveLength(1);
    expect(fake.timers[0]?.ms).toBe(55 * getMsPerMinute());
    expect(getIdleState().lastAnswerAt).toBe(fake.nowMs);
    await fake.timers[0]?.run();
    expect(fake.submitted).toEqual([getIdleState().statePrompt]);
    expect(getIdleState().isWritingState).toBe(false);
});

test('scheduleStatePrompt sends no prompt when the timer fires too late', async () => {
    resetIdleState();
    const { fake, engine } = createFakeEngine([]);
    await scheduleStatePrompt(engine, 55);
    fake.nowMs += (55 + getLateLimitMinutes() + 1) * getMsPerMinute();
    await fake.timers[0]?.run();
    expect(fake.submitted).toEqual([]);
    expect(getIdleState().isWritingState).toBe(false);
});
