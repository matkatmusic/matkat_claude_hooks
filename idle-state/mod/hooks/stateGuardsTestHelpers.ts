// test-helpers
import type { On } from 'claude-code';
import { FsStubState, createRecordedCalls } from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';

export function getNoMessages() {
    return { value: [] };
}

export function getMarkedHandoffPath() {
    return '/work/p/.idleState/right.json';
}

function setHandoffPathMarkerFile(hasMarker: boolean) {
    const markerPathEnd = '/dispatcher/handoff-path/abcdef1234567890';
    const { existingFsPathEnds, fsFileTextsByPathEnd } = FsStubState.getInstance();
    existingFsPathEnds.length = 0;
    for (const pathEnd of Object.keys(fsFileTextsByPathEnd))
        delete fsFileTextsByPathEnd[pathEnd];
    if (hasMarker) {
        existingFsPathEnds.push(markerPathEnd);
        fsFileTextsByPathEnd[markerPathEnd] = `${getMarkedHandoffPath()}\n`;
    }
}

export function setUpHandoffPathMarker(on: On, hasMarker: boolean) {
    setHandoffPathMarkerFile(hasMarker);
    setUpClockAndEnv(on);
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, getNoMessages);
    const toolRuns = { count: 0 };
    function countToolRun() {
        toolRuns.count++;
        return { result: {}, text: 'ran' };
    }
    on('tool.call', countToolRun);
    return toolRuns;
}
