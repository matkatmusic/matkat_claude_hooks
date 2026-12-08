import { idleState } from './idleStateShared';
import { writeStateFileAndExit } from './stateWriting';
import { STATE_OBJECT, getAssistantMessage, getUserMessage } from './idleStateTestHelpers';
import { createFakeEngine } from './fakeEngineHelpers';

export function getStatePromptText() {
    return 'STATE PROMPT TEXT';
}

export function resetIdleState() {
    idleState.isWritingState = false;
    idleState.stateFilePath = undefined;
    idleState.idleTimer = undefined;
    idleState.lastAnswerAt = 0;
    idleState.statePrompt = getStatePromptText();
    idleState.transcriptPath = '/work/p/chat.jsonl';
}

export function getErrorMessage(error: Error) {
    return error.message;
}

export function getStateMessages(replyText: string) {
    return [getUserMessage(`sent: ${getStatePromptText()}`), getAssistantMessage(replyText)];
}

function getReplyWithDoneFiles(files: string[]) {
    return JSON.stringify({ ...STATE_OBJECT, done: [{ item: 'the work', files, isCommitted: false }] });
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
