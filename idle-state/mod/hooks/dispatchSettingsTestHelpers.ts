// test-helpers
import type { On } from 'claude-code';
import type { RecordedCalls } from './idleStateTestHelpers';
import { getDispatchAllOff, setFsStubs } from './idleStateTestHelpers';
import { setTurnStubs } from './sessionStubHelpers';

export function setUpDisabledEventStubs(on: On, recorded: RecordedCalls) {
    let toolsRun = 0;
    function countToolRun() {
        toolsRun++;
        return { result: {}, text: 'ran' };
    }
    setFsStubs(on, getDispatchAllOff());
    setTurnStubs(on, recorded);
    on('tool.call', countToolRun);
    return function getToolsRun() {
        return toolsRun;
    };
}
