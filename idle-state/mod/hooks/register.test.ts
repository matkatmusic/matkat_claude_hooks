import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { On } from 'claude-code';
import {
    getAnswer,
    getStopEvent,
    createRecordedCalls,
} from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';
import { getExitCommand } from './registerExitTestHelpers';
import {
    type FileWrite,
    getNoFileExists,
    getCwdFromStart,
    createWriteAppender,
    getWorkRoot,
    getSessionId,
    getNowValue,
    createStatePromptMessagesGetter,
    executeExitUntilStatePromptIsSent,
    createTitleSearchPathAppender,
} from './registerTestHelpers';

test('idle-state: a throwing hook is logged under claude_hooks logs', async ($: Engine, on: On) => {
    const writes: FileWrite[] = [];
    on('fs.exists', getNoFileExists);
    on('session.start', getCwdFromStart);
    on('fs.write', createWriteAppender(writes));
    on('session.root', getWorkRoot);
    on('session.id', getSessionId);
    on('clock.now', getNowValue);

    await $.session.start({ cwd: '/work/p', surface: null, isInteractive: false });
    expect(writes).toEqual([{ path: '/work/p/.claude_hooks/logs/2026-01-02/idle-state.log', text: '2026-01-02T03:04:05.000Z session=sess-9 event=session.start throw: no implementation for fs.read\n' }]);
});
test('classic.Stop saves the transcript path', async ($: Engine, on: On) => {
    // the title search reads the transcript_path of the classic.Stop event
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    const searchedPaths: string[] = [];
    setSessionStubs(on, recorded, createStatePromptMessagesGetter(recorded.submitted), createTitleSearchPathAppender(searchedPaths));

    await $.classic.Stop(getStopEvent());
    await $.command.run(getExitCommand());
    await clock.settle();
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });
    await $.turn.complete(getAnswer());
    await clock.settle();
    expect(searchedPaths).toEqual(['/logs/chat.jsonl']);
});
test('typing exit writes the state file first, then exits', async ($: Engine, on: On) => {
    const clock = setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, createStatePromptMessagesGetter(recorded.submitted));

    await executeExitUntilStatePromptIsSent($, clock, recorded);
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });

    await $.turn.complete(getAnswer());
    await clock.settle();
    expect(recorded.written).toHaveLength(3);
    expect(recorded.written[2]?.path).toMatch(/^\/work\/my-project\/\.idleState\/\d{4}-\d{2}-\d{2}-\d{4}-abcdef12\.json$/);
    expect(recorded.commands).toEqual(['exit']);
});
