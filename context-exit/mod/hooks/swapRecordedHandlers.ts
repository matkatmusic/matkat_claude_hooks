// test-helpers
import type { On } from 'claude-code';
import type { Engine } from 'claude-code/testing';
import { registerSwapWatch } from './swapTestHelpers';

type RecordedHandler = (engine: unknown, event: Record<string, unknown>) => Record<string, unknown>;

function createRecordingOn(registeredHandlers: Record<string, RecordedHandler>): On {
    function storeHandler(eventName: string, handler: RecordedHandler) {
        registeredHandlers[eventName] = handler;
    }
    return storeHandler as unknown as On;
}

export function registerSwapWithRecordedHandlers(teamName: string | undefined) {
    const registeredHandlers: Record<string, RecordedHandler> = {};
    const on = createRecordingOn(registeredHandlers);
    const { swapCommands } = registerSwapWatch({} as Engine, on, teamName);
    return { registeredHandlers, swapCommands };
}
