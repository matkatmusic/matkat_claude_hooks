// test-helpers
import type { Engine } from 'claude-code/testing';
import type { Hook, On } from 'claude-code';

export function getSessionIdResult() {
    return { value: 'sess-9' };
}

// function getUndefinedValueResult() {
//     return { value: undefined };
// }

function getPromptTextResult(_$: unknown, e: { text: string }) {
    return { text: e.text };
}

function createMarkerWriteHandler(markerWrites: string[]): Hook<'fs.write'> {
    const storeMarkerWrite: Hook<'fs.write'> = (_$, e) => {
        markerWrites.push(e.path);
        return { value: undefined };
    };
    return storeMarkerWrite;
}

function createRemoveCommandHandler(removeCommands: string[][]): Hook<'process.run'> {
    const storeRemoveCommand: Hook<'process.run'> = (_$, e) => {
        removeCommands.push([...e.argv]);
        return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } };
    };
    return storeRemoveCommand;
}

export function registerPaneHandlers(on: On, commands: string[][]) {
    on("process.run", createRemoveCommandHandler(commands));
}

export function registerStopHooksOffMarkerHandlers(on: On) {
    const markerWrites: string[] = [];
    const removeCommands: string[][] = [];
    on('session.id', getSessionIdResult);
    // registerContextWatch answers env.get
    // on('env.get', getUndefinedValueResult);
    on('prompt.submit', getPromptTextResult);
    on('fs.write', createMarkerWriteHandler(markerWrites));
    on('process.run', createRemoveCommandHandler(removeCommands));
    return { markerWrites, removeCommands };
}

export async function sendPrompt($: Engine, text: string) {
    await $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } });
}
