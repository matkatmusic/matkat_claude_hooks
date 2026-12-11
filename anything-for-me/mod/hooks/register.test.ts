import { test, expect, mock } from 'claude-code/testing';
import { setUpDebugOutputRecording, setUpPromptSubmitRecording, setUpThrowingHookRecording } from './registerTestHelpers';

test('a hook that throws is logged under .claude_hooks/logs and the failure still stands', async ($, on) => {
    const writes = setUpThrowingHookRecording(on);

    await $.session.start({ cwd: '/work/p', surface: null, isInteractive: false });
    expect(writes).toEqual([{ path: '/work/p/.claude_hooks/logs/2026-01-02/anything-for-me.log', text: '2026-01-02T03:04:05.000Z session=sess-9 event=session.start throw: no implementation for fs.read\n' }]);
});

test('running the command submits the prompt as the user', async ($, on) => {
    const clock = mock.clock(on, { now: 0 });
    const submitted = setUpPromptSubmitRecording(on);

    await $.command.run({ command: 'anything-for-me', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } });
    await clock.settle();
    expect(submitted).toHaveLength(1);
    expect(submitted[0]?.origin).toEqual({ kind: 'plugin', name: 'anything-for-me', asUser: true });
});

test('with debug logging on, the command writes the hook.output debug line before it sets the timer', async ($, on) => {
    // debug logging on: the hook.output debug line is written first, the timer is set after it
    const events = setUpDebugOutputRecording(on);

    await $.command.run({ command: 'anything-for-me', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } });
    await new Promise(resolve => setTimeout(resolve, 50));
    expect(events).toEqual(['debug-output', 'clock.after']);
});
