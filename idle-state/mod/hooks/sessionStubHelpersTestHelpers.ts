// test-helpers
import type { On } from 'claude-code';
import type { StubEvent, StubHandler } from './idleStateTestHelpers';

export function createHandlerCollector() {
    const handlers: Record<string, StubHandler> = {};
    function appendHandler(name: string, handler: StubHandler) {
        handlers[name] = handler;
    }
    return { handlers, appendHandler: appendHandler as unknown as On };
}

export function createStubEvent(fields: Partial<StubEvent>): StubEvent {
    return { path: '', text: '', command: '', answer: '', turnId: '', ...fields };
}

export function getEmptyMessages() {
    return { value: [] };
}
