// test-helpers
import type { EngineInterface } from 'claude-code';
import { getNoProcessFoundResult, getStateObject, getAssistantMessage } from './idleStateTestHelpers';

export function getMessagesWithRunningProgram() {
    const state = { ...getStateObject(), runningPrograms: [{ command: 'node server.js --port=(80)', purpose: 'serves' }] };
    return { value: [getAssistantMessage(JSON.stringify(state))] };
}

export function createPgrepPatternAppender(patterns: string[]) {
    function appendPattern(_$: EngineInterface, e: { argv: string[] }) {
        const isPgrep = e.argv[0] === 'pgrep';
        if (isPgrep)
            patterns.push(e.argv[2] ?? '');
        return { value: getNoProcessFoundResult() };
    }
    return appendPattern;
}
