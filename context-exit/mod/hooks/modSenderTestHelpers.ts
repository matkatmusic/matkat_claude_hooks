// test-helpers
import { expect, mock } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';

export function setUpModSendChat(on: On, hasInboxFile: boolean, moveExitCode: number, inboxText: string = '/matkat-hooks:handoff-state The session id is sess-9.', submitFails: boolean = false) {
    const clock = mock.clock(on, { now: 0 });
    const events: string[] = [];
    on('session.start', (_$, e) => ({ cwd: e.cwd }));
    on('session.id', () => ({ value: 'sess-9' }));
    on('session.root', () => ({ value: '/work/p' }));
    on('fs.exists', (_$, e) => ({ value: hasInboxFile && e.path.endsWith('/mod-send/inbox/sess-9') }));
    on('fs.read', () => ({ value: inboxText }));
    on('fs.write', (_$, e) => {
        events.push(`write ${e.path.split('/dispatcher/')[1]}`);
        return { value: undefined };
    });
    on('process.run', (_$, e) => {
        events.push(`run ${e.argv[0]}`);
        return { value: { exitCode: moveExitCode, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    });
    on('command.run', (_$, e) => {
        events.push(`command ${e.command} | ${e.args}`);
        return {};
    });
    on('prompt.submit', (_$, e) => {
        if (submitFails)
            throw new Error('submit failed');
        events.push(`prompt ${e.text}`);
        return { text: e.text };
    });
    on('ui.toast', (_$, e) => {
        events.push(`toast ${e.text}`);
        return { value: undefined };
    });
    return { clock, events };
}

async function launchChatAndWaitOnePoll($: Engine, clock: ReturnType<typeof setUpModSendChat>['clock']) {
    await $.session.start({ cwd: '/work/p', surface: null, isInteractive: true });
    await clock.advance(500);
}

export async function verifyReadyFileWrite($: Engine, on: On) {
    const { clock, events } = setUpModSendChat(on, false, 0);
    await launchChatAndWaitOnePoll($, clock);
    expect(events).toContain('write mod-send/ready/sess-9');
}

export async function verifyCommandSendSteps($: Engine, on: On) {
    const { clock, events } = setUpModSendChat(on, true, 0);
    await launchChatAndWaitOnePoll($, clock);
    expect(events.slice(-3)).toEqual([
        'run mv',
        // 'write stop-hooks-off/sess-9', the prompt.submit hook writes the marker when the command starts
        'command matkat-hooks:handoff-state | The session id is sess-9.',
        'run rm',
    ]);
}

export async function verifyNoCommandAfterFailedMove($: Engine, on: On) {
    const { clock, events } = setUpModSendChat(on, true, 1);
    await launchChatAndWaitOnePoll($, clock);
    expect(events.filter(line => line.startsWith('command'))).toEqual([]);
}

export async function verifyCommandWithoutWords($: Engine, on: On) {
    const { clock, events } = setUpModSendChat(on, true, 0, '/matkat-hooks:handoff-state');
    await launchChatAndWaitOnePoll($, clock);
    expect(events).toContain('command matkat-hooks:handoff-state | ');
}

export async function verifyNoticeSubmit($: Engine, on: On) {
    const { clock, events } = setUpModSendChat(on, true, 0, '[claude-tmux-team] helper 1 is now helper 2');
    await launchChatAndWaitOnePoll($, clock);
    expect(events).toContain('prompt [claude-tmux-team] helper 1 is now helper 2');
    expect(events.filter(line => line.startsWith('command'))).toEqual([]);
}

export async function verifyFailedSendMessage($: Engine, on: On) {
    const { clock, events } = setUpModSendChat(on, true, 0, '[claude-tmux-team] a notice', true);
    await launchChatAndWaitOnePoll($, clock);
    expect(events.filter(line => line.startsWith('toast'))).toHaveLength(1);
    expect(events).not.toContain('run rm');
}
