import { test, expect } from 'claude-code/testing';
import { getIdleState } from './idleStateShared';
import { writeStateFileAndExit } from './stateWriting';
import { getStateObject, getAssistantMessage, getUserMessage } from './idleStateTestHelpers';
import { createFakeEngine } from './fakeEngineHelpers';
import { getStatePromptText, getErrorMessage, getStateMessages, resetIdleState } from './stateWritingTestHelpers';

async function assertWriteStateFileAndExitSkipsWhenUserTookOver() {
    resetIdleState();
    getIdleState().isWritingState = true;
    const { fake, engine } = createFakeEngine([getUserMessage('never mind'), getAssistantMessage('Here is the answer.')]);
    await writeStateFileAndExit(engine, false);
    expect(fake.written).toEqual([]);
    expect(getIdleState().stateFilePath).toBeUndefined();
}

function getDeniedToolResultMessage() {
    return {
        ...getUserMessage(''),
        toolResults: [{ tool_use_id: 'toolu_1', text: 'denied while the state prompt is pending', isError: true }],
    };
}

async function assertWriteStateFileAndExitWritesFileAfterDeniedToolCall() {
    resetIdleState();
    getIdleState().isWritingState = true;
    const { fake, engine } = createFakeEngine([
        getUserMessage(`sent: ${getStatePromptText()}`),
        getAssistantMessage(''),
        getDeniedToolResultMessage(),
        getAssistantMessage(JSON.stringify(getStateObject())),
    ]);
    await writeStateFileAndExit(engine, false);
    expect(fake.written).toHaveLength(2);
    expect(fake.commands).toEqual(['exit']);
}

async function assertWriteStateFileAndExitThrowsOnWrappedReply() {
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(`Sure: ${JSON.stringify(getStateObject())} done.`));
    const message = await writeStateFileAndExit(engine, false).catch(getErrorMessage);
    expect(message).toContain('not a bare JSON object');
    expect(fake.commands).toEqual([]);
}

test('writeStateFileAndExit writes no file when the user took over', assertWriteStateFileAndExitSkipsWhenUserTookOver);
test('writeStateFileAndExit writes the state file after a denied tool call', assertWriteStateFileAndExitWritesFileAfterDeniedToolCall);
test('writeStateFileAndExit throws when the reply is not a bare JSON object', assertWriteStateFileAndExitThrowsOnWrappedReply);
