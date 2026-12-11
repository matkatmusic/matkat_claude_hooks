// test-helpers
import type { EngineInterface, On } from 'claude-code';

export interface WriteRecord { path: string; text: string }

function getWorkSessionRoot() {
    return { value: '/work/p' };
}

function getWorkSessionId() {
    return { value: 'sess-9' };
}

function createWriteRecorder(writes: WriteRecord[]) {
    function pushWrite(_$: EngineInterface, e: WriteRecord) {
        writes.push(e);
        return { value: undefined };
    }
    return pushWrite;
}

export function registerWriteStubs(on: On, writes: WriteRecord[]) {
    on('fs.write', createWriteRecorder(writes));
    on('session.root', getWorkSessionRoot);
    on('session.id', getWorkSessionId);
}
