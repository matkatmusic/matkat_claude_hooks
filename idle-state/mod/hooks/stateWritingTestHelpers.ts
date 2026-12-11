// test-helpers
import { getIdleState } from './idleStateShared';
import { writeStateFileAndExit } from './stateWriting';
import { getStateObject, getAssistantMessage, getUserMessage } from './idleStateTestHelpers';
import { createFakeEngine } from './fakeEngineHelpers';

export function getStatePromptText() {
    return 'STATE PROMPT TEXT';
}

export function resetIdleState() {
    getIdleState().isWritingState = false;
    getIdleState().stateFilePath = undefined;
    getIdleState().idleTimer = undefined;
    getIdleState().lastAnswerAt = 0;
    getIdleState().statePrompt = getStatePromptText();
    getIdleState().transcriptPath = '/work/p/chat.jsonl';
}

export function getErrorMessage(error: Error) {
    return error.message;
}

export function getStateMessages(replyText: string) {
    return [getUserMessage(`sent: ${getStatePromptText()}`), getAssistantMessage(replyText)];
}

function getReplyWithDoneFiles(files: string[]) {
    return JSON.stringify({ ...getStateObject(), done: [{ item: 'the work', files, isCommitted: false }] });
}

export async function getWrittenDoneItem(files: string[], setUpGit: (fake: ReturnType<typeof createFakeEngine>['fake']) => void) {
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(getReplyWithDoneFiles(files)));
    fake.existingPaths.push('/work/p', '/work/p/src', '/work/p/sub', '/work/p/sub/lib');
    setUpGit(fake);
    await writeStateFileAndExit(engine, false);
    return { doneItem: JSON.parse(fake.written[1]?.text ?? '').done[0], fake };
}

export function setNoGitChanges() {}
