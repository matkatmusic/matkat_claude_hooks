import type { EngineInterface, SessionMessage } from 'claude-code';
import {
    getIdleStateFolderName,
    encodeRegexCharacters,
    getIdleState,
} from './idleStateShared';
import { setDoneItemsCommittedFromGit } from './doneItemCommits';

export type ChatMessages = SessionMessage[];
type ChatMessage = SessionMessage;
interface RunningProgram { command: string; pids?: number[]; isRunning?: boolean }

function isStatePromptMessage(message: ChatMessage) {
    if (message.role !== 'user')
        return false;
    return message.text.includes(getIdleState().statePrompt);
}

function isToolResultMessage(message: ChatMessage) {
    if (message.role !== 'user')
        return false;
    return message.toolResults !== undefined;
}

function isTypedUserMessage(message: ChatMessage) {
    if (message.role !== 'user')
        return false;
    return !isToolResultMessage(message);
}

function getAnswerText(message: ChatMessage) {
    if (message.role !== 'assistant')
        return '';
    return message.text;
}

export function findStateTextAfterStatePrompt(messages: ChatMessages) {
    let stateText = '';
    for (const message of [...messages].reverse()) {
        const messageIsStatePrompt = isStatePromptMessage(message);
        if (messageIsStatePrompt)
            break;
        const messageIsTypedUser = isTypedUserMessage(message);
        if (messageIsTypedUser)
            return { stateText, userTookOver: true };
        const answerText = getAnswerText(message);
        if (answerText !== '')
            stateText = answerText;
    }
    return { stateText, userTookOver: false };
}

async function parseStateReply($: EngineInterface, root: string, stateText: string) {
    if (stateText === '')
        throw new Error('idle-state: no assistant text after the state prompt');
    await $.fs.write(`${root}/${getIdleStateFolderName()}/.gitignore`, '*\n');
    const trimmedStateText = stateText.trim();
    const isBareJsonObject = trimmedStateText.startsWith('{') && trimmedStateText.endsWith('}');
    if (!isBareJsonObject)
        throw new Error(`idle-state: the reply is not a bare JSON object. It was: ${stateText}`);
    return JSON.parse(trimmedStateText);
}

async function addPidsToRunningProgram($: EngineInterface, program: RunningProgram) {
    const found = await $.process.run(['pgrep', '-f', encodeRegexCharacters(program.command)]);
    const isPgrepError = found.exitCode > 1;
    if (isPgrepError)
        throw new Error(`idle-state: pgrep failed: ${found.stderr}`);
    const pids: number[] = [];
    for (const line of found.stdout.split('\n')) {
        if (line !== '')
            pids.push(Number(line));
    }
    program.pids = pids;
    program.isRunning = pids.length > 0;
}

async function addPidsToRunningPrograms($: EngineInterface, state: { runningPrograms: RunningProgram[] }) {
    let programsAreRunning = false;
    for (const program of state.runningPrograms) {
        await addPidsToRunningProgram($, program);
        if (program.isRunning)
            programsAreRunning = true;
    }
    return programsAreRunning;
}

export async function buildStateFromReply($: EngineInterface, root: string, stateText: string) {
    const state = await parseStateReply($, root, stateText);
    await setDoneItemsCommittedFromGit($, root, state);
    const programsAreRunning = await addPidsToRunningPrograms($, state);
    return { state, programsAreRunning };
}
