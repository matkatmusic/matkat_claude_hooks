import type { On } from 'claude-code';
import { test, expect } from 'claude-code/testing';
import {
    type StubEvent,
    type StubHandler,
    getDispatchAllOff,
    getTemplateText,
    createRecordedCalls,
    getAssistantMessage,
    getUserMessage,
    setFsStubs,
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

// function assertMessageBuildersSetRole() {
//     expect(getAssistantMessage('hi')).toEqual({ role: 'assistant', text: 'hi', toolUses: [] });
//     expect(getUserMessage('yo')).toEqual({ role: 'user', text: 'yo', toolUses: [] });
// }

// function assertCreateRecordedCallsReturnsFreshArrays() {
//     const first = createRecordedCalls();
//     const second = createRecordedCalls();
//     first.commands.push('exit');
//     expect(second.commands).toEqual([]);
//     expect(first.written).toEqual([]);
//     expect(first.submitted).toEqual([]);
// }

// function assertSetFsStubsReadsDispatchFileOrTemplate() {
//     const { handlers, appendHandler } = createHandlerCollector();
//     setFsStubs(appendHandler, getDispatchAllOff());
//     expect(handlers['fs.exists']?.(undefined, createStubEvent({}))).toEqual({ value: false });
//     expect(handlers['fs.read']?.(undefined, createStubEvent({ path: '/p/dispatch.json' }))).toEqual({ value: getDispatchAllOff() });
//     expect(handlers['fs.read']?.(undefined, createStubEvent({ path: '/p/template.json' }))).toEqual({ value: getTemplateText() });
// }

// test('message builders set the role and keep the text', assertMessageBuildersSetRole);
// test('createRecordedCalls returns a fresh set of arrays each time', assertCreateRecordedCallsReturnsFreshArrays);
// test('setFsStubs reads the dispatch file or the template', assertSetFsStubsReadsDispatchFileOrTemplate);
