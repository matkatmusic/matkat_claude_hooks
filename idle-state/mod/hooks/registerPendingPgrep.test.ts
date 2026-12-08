import { test, expect } from 'claude-code/testing';
import type { Engine } from 'claude-code/testing';
import type { EngineInterface, On } from 'claude-code';
import {
    ANSWER,
    NO_PROCESS_FOUND,
    STATE_OBJECT,
    IDLE_MS,
    createRecordedCalls,
    getAssistantMessage,
} from './idleStateTestHelpers';
import { setSessionStubs, setUpClockAndEnv } from './sessionStubHelpers';
import type { RecordedCalls } from './idleStateTestHelpers';

type TestClock = ReturnType<typeof setUpClockAndEnv>;

async function launchStateTurn($: Engine, clock: TestClock, recorded: RecordedCalls) {
    await clock.advance(IDLE_MS);
    await $.turn.start({ text: recorded.submitted[0]!, turnId: 't2' });
}

function getMessagesWithRunningProgram() {
    const state = { ...STATE_OBJECT, runningPrograms: [{ command: 'node server.js --port=(80)', purpose: 'serves' }] };
    return { value: [getAssistantMessage(JSON.stringify(state))] };
}

function createPgrepPatternAppender(patterns: string[]) {
    function appendPattern(_$: EngineInterface, e: { argv: string[] }) {
        const isPgrep = e.argv[0] === 'pgrep';
        if (isPgrep)
            patterns.push(e.argv[2] ?? '');
        return { value: NO_PROCESS_FOUND };
    }
    return appendPattern;
}

async function assertPgrepGetsEscapedProgramCommand($: Engine, on: On) {
    const clock = setUpClockAndEnv(on);
    const patterns: string[] = [];
    const recorded = createRecordedCalls();
    setSessionStubs(on, recorded, getMessagesWithRunningProgram, createPgrepPatternAppender(patterns));

    await $.turn.complete(ANSWER);
    await launchStateTurn($, clock, recorded);
    await $.turn.complete(ANSWER);
    await clock.settle();
    expect(patterns).toEqual(['node server\\.js --port=\\(80\\)']);
}

test('pgrep gets the program command with regex characters escaped', assertPgrepGetsEscapedProgramCommand);
