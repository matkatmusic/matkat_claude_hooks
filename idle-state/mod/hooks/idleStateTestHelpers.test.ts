import type { On } from 'claude-code';
import { test, expect } from 'claude-code/testing';
import {
    type StubEvent,
    type StubHandler,
    DISPATCH_ALL_OFF,
    NO_PROCESS_FOUND,
    TEMPLATE_TEXT,
    createRecordedCalls,
    getAssistantMessage,
    getUserMessage,
    setFsStubs,
    setSessionStubs,
} from './idleStateTestHelpers';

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

function assertMessageBuildersSetRole() {
    expect(getAssistantMessage('hi')).toEqual({ role: 'assistant', text: 'hi', toolUses: [] });
    expect(getUserMessage('yo')).toEqual({ role: 'user', text: 'yo', toolUses: [] });
}

function assertCreateRecordedCallsReturnsFreshArrays() {
    const first = createRecordedCalls();
    const second = createRecordedCalls();
    first.commands.push('exit');
    expect(second.commands).toEqual([]);
    expect(first.written).toEqual([]);
    expect(first.submitted).toEqual([]);
}

function assertSetFsStubsReadsDispatchFileOrTemplate() {
    const { handlers, appendHandler } = createHandlerCollector();
    setFsStubs(appendHandler, DISPATCH_ALL_OFF);
    expect(handlers['fs.exists']?.(undefined, createStubEvent({}))).toEqual({ value: false });
    expect(handlers['fs.read']?.(undefined, createStubEvent({ path: '/p/dispatch.json' }))).toEqual({ value: DISPATCH_ALL_OFF });
    expect(handlers['fs.read']?.(undefined, createStubEvent({ path: '/p/template.json' }))).toEqual({ value: TEMPLATE_TEXT });
}

function assertSetSessionStubsRecordsWritesAndCommands() {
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
    expect(handlers['process.run']?.(undefined, createStubEvent({}))).toEqual({ value: NO_PROCESS_FOUND });
    expect(handlers['session.root']?.(undefined, createStubEvent({}))).toEqual({ value: '/work/my-project' });
}

function assertSetSessionStubsAnswersTheJournalScriptWithSuccess() {
    const { handlers, appendHandler } = createHandlerCollector();
    setSessionStubs(appendHandler, createRecordedCalls(), getEmptyMessages);
    const answer = handlers['process.run']?.(undefined, createStubEvent({ argv: ['bun', 'addJournalFromState.ts'] }));
    expect(answer).toEqual({ value: { ...NO_PROCESS_FOUND, exitCode: 0 } });
}

test('setSessionStubs answers the journal script with success', assertSetSessionStubsAnswersTheJournalScriptWithSuccess);
test('message builders set the role and keep the text', assertMessageBuildersSetRole);
test('createRecordedCalls returns a fresh set of arrays each time', assertCreateRecordedCallsReturnsFreshArrays);
test('setFsStubs reads the dispatch file or the template', assertSetFsStubsReadsDispatchFileOrTemplate);
test('setSessionStubs records writes, commands and submitted prompts', assertSetSessionStubsRecordsWritesAndCommands);
