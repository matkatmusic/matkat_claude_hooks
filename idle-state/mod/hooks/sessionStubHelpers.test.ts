import { test, expect } from 'claude-code/testing';
import {
    getNoProcessFoundResult,
    createRecordedCalls,
} from './idleStateTestHelpers';
import { setSessionStubs } from './sessionStubHelpers';
import { createHandlerCollector, createStubEvent, getEmptyMessages } from './sessionStubHelpersTestHelpers';

test('setSessionStubs answers the journal script with success', () => {
    const { handlers, appendHandler } = createHandlerCollector();
    setSessionStubs(appendHandler, createRecordedCalls(), getEmptyMessages);
    const answer = handlers['process.run']?.(undefined, createStubEvent({ argv: ['bun', 'addJournalFromState.ts'] }));
    expect(answer).toEqual({ value: { ...getNoProcessFoundResult(), exitCode: 0 } });
});

test('setSessionStubs records writes, commands and submitted prompts', () => {
    const { handlers, appendHandler } = createHandlerCollector();
    const recorded = createRecordedCalls();
    setSessionStubs(appendHandler, recorded, getEmptyMessages);
    const writeEvent = createStubEvent({ path: '/a', text: 'b' });
    handlers['fs.write']?.(undefined, writeEvent);
    handlers['command.run']?.(undefined, createStubEvent({ command: 'exit' }));
    handlers['prompt.submit']?.(undefined, createStubEvent({ text: 'hello' }));
    expect(recorded.written).toEqual([writeEvent]);
    expect(recorded.commands).toEqual(['exit']);
    expect(recorded.submitted).toEqual(['hello']);
    expect(handlers['process.run']?.(undefined, createStubEvent({}))).toEqual({ value: getNoProcessFoundResult() });
    expect(handlers['session.root']?.(undefined, createStubEvent({}))).toEqual({ value: '/work/my-project' });
});
