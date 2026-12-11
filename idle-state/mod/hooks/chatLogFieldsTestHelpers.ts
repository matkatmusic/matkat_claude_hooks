// test-helpers
import { writeStateFileAndExit } from './stateWriting';
import { getStateObject, getAssistantMessage } from './idleStateTestHelpers';
import { createFakeEngine } from './fakeEngineHelpers';
import { getStateMessages, resetIdleState } from './stateWritingTestHelpers';

export function getTaskToolUseMessage(tool: string, input: Record<string, unknown>, text: string, isError?: true) {
    const toolUse = { tool_use_id: 'toolu_x', tool, input, text, isError };
    return { ...getAssistantMessage(''), toolUses: [toolUse] };
}

export async function getWrittenStateForMessages(taskMessages: unknown[]) {
    resetIdleState();
    const { fake, engine } = createFakeEngine([...taskMessages, ...getStateMessages(JSON.stringify(getStateObject()))]);
    await writeStateFileAndExit(engine, false);
    return JSON.parse(fake.written[1]?.text ?? '');
}

export function getNewCustomTitleLine() {
    return '{"type":"custom-title","customTitle":"new name","sessionId":"abcdef1234567890"}';
}
