import type { On } from 'claude-code';
import { test, expect } from 'claude-code/testing';
import {
    type StubEvent,
    type StubHandler,
    getNoProcessFoundResult,
    createRecordedCalls,
} from './idleStateTestHelpers';
import { setSessionStubs } from './sessionStubHelpers';

function createHandlerCollector() {
    const handlers: Record<string, StubHandler> = {};
    function appendHandler(name: string, handler: StubHandler) {
        handlers[name] = handler;
    }
    return { handlers, appendHandler: appendHandler as unknown as On };
}

function createStubEvent(fields: Partial<StubEvent>): StubEvent {
    return { path: '', text: '', command: '', answer: '', turnId: '', ...fields };
}

function getEmptyMessages() {
    return { value: [] };
}

// function assertSetSessionStubsRecordsWritesAndCommands() {
//     const { handlers, appendHandler } = createHandlerCollector();
//     const recorded = createRecordedCalls();
//     setSessionStubs(appendHandler, recorded, getEmptyMessages);
//     const writeEvent = createStubEvent({ path: '/a', text: 'b' });
//     handlers['fs.write']?.(undefined, writeEvent);
//     handlers['command.run']?.(undefined, createStubEvent({ command: 'exit' }));
//     handlers['prompt.submit']?.(undefined, createStubEvent({ text: 'hello' }));
//     expect(recorded.written).toEqual([writeEvent]);
//     expect(recorded.commands).toEqual(['exit']);
//     expect(recorded.submitted).toEqual(['hello']);
//     expect(handlers['process.run']?.(undefined, createStubEvent({}))).toEqual({ value: getNoProcessFoundResult() });
//     expect(handlers['session.root']?.(undefined, createStubEvent({}))).toEqual({ value: '/work/my-project' });
// }

// function assertSetSessionStubsAnswersTheJournalScriptWithSuccess() {
//     const { handlers, appendHandler } = createHandlerCollector();
//     setSessionStubs(appendHandler, createRecordedCalls(), getEmptyMessages);
//     const answer = handlers['process.run']?.(undefined, createStubEvent({ argv: ['bun', 'addJournalFromState.ts'] }));
//     expect(answer).toEqual({ value: { ...getNoProcessFoundResult(), exitCode: 0 } });
// }

// test('setSessionStubs answers the journal script with success', assertSetSessionStubsAnswersTheJournalScriptWithSuccess);
// test('setSessionStubs records writes, commands and submitted prompts', assertSetSessionStubsRecordsWritesAndCommands);
