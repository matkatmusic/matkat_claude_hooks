import type { EngineInterface } from 'claude-code';
import {
    EXIT_KEY_DELAY_MINUTES,
    IDLE_STATE_FOLDER_NAME,
    MS_PER_MINUTE,
    PUSH_KEYS_SCRIPT,
    formatTwoDigits,
    idleState,
    removeStopHooksOffMarker,
    // writeStopHooksOffMarker,
} from './idleStateShared';
import { readCustomTitleFromTranscript, setTaskNumbersFromMessages } from './chatLogFields';
import { buildStateFromReply, findStateTextAfterStatePrompt, type ChatMessages } from './stateReply';

// bun prints a code frame first; a nested script puts its real message in the last "error: " line.
function findErrorMessage(stderr: string) {
    let errorMessage = stderr;
    for (const line of stderr.split('\n')) {
        const isErrorLine = line.startsWith('error: ');
        if (isErrorLine)
            errorMessage = line.slice('error: '.length);
    }
    return errorMessage;
}

// The state turn has no tools, so there is no correction round: --final marks bad entries at once.
async function markUnprovenJournalEntries($: EngineInterface, statePath: string, root: string) {
    const checked = await $.process.run(['bun', `${$.plugin.root}/../journal/checkJournalProofs.ts`, statePath, root, '--final']);
    if (checked.exitCode !== 0)
        throw new Error(`idle-state: journal proof check failed: ${findErrorMessage(checked.stderr)}`);
}

async function addJournalFromStateFile($: EngineInterface, statePath: string, transcriptPath: string, root: string) {
    const added = await $.process.run(['bun', `${$.plugin.root}/../journal/addJournalFromState.ts`, statePath, transcriptPath, root]);
    if (added.exitCode !== 0)
        throw new Error(`idle-state: journal update failed: ${findErrorMessage(added.stderr)}`);
}

async function getStateFilePath($: EngineInterface, root: string, sessionId: string) {
    const d = new Date(await $.clock.now());
    const stamp = `${d.getFullYear()}-${formatTwoDigits(d.getMonth() + 1)}-${formatTwoDigits(d.getDate())}-${formatTwoDigits(d.getHours())}${formatTwoDigits(d.getMinutes())}`;
    return `${root}/${IDLE_STATE_FOLDER_NAME}/${stamp}-${sessionId.slice(0, 8)}.json`;
}

function getSavedTranscriptPath() {
    if (idleState.transcriptPath === undefined)
        throw new Error('idle-state: no transcript path was saved by a Stop hook');
    return idleState.transcriptPath;
}

async function writeStateFileAndJournal($: EngineInterface, root: string, messages: ChatMessages, state: { createdTasks?: number[]; finishedTasks?: number[] }) {
    setTaskNumbersFromMessages(messages, state);
    const transcriptPath = getSavedTranscriptPath();
    const customTitle = await readCustomTitleFromTranscript($, transcriptPath);
    const sessionId = await $.session.id();
    const path = await getStateFilePath($, root, sessionId);
    await $.fs.write(path, JSON.stringify({ customTitle, sessionId, ...state }, null, 2) + '\n');
    idleState.stateFilePath = path;
    await markUnprovenJournalEntries($, path, root);
    await addJournalFromStateFile($, path, transcriptPath, root);
}

async function executeExitCommand($: EngineInterface, programsAreRunning: boolean) {
    void $.command.run({ command: 'exit' });
    if (programsAreRunning) {
    /********
    * if background programs are running in the session, the exit command spawns a "Background work is running" with choices for the user.
    * we want to automatically select the second choice, which corresponds to continuing with background work and not killing those tasks, because we're killing this session because the cache expired and telling the user to start another session.
    * HOW: Wait 1 second before pushing the keys to ensure the background work prompt has appeared.
    * python script:
    * import os, fcntl, termios
    * fd = os.open('/dev/tty', os.O_RDWR)
    * for key in b'2\\r':
    *   fcntl.ioctl(fd, termios.TIOCSTI, bytes([key]))
    ********/
        async function sendExitChoiceKeys() {
            const pushed = await $.process.run(['python3', '-I', '-c', PUSH_KEYS_SCRIPT]);
            if (pushed.exitCode !== 0)
                throw new Error(`idle-state: key push failed: ${pushed.stderr}`);
        }
        $.clock.after(EXIT_KEY_DELAY_MINUTES * MS_PER_MINUTE, sendExitChoiceKeys);
    }
}

export async function writeStateFileAndExit($: EngineInterface, isAborted: boolean | undefined) {
    idleState.isWritingState = false;
    await removeStopHooksOffMarker($);
    if (isAborted)
        return;
    const root = await $.session.root();
    const messages = await $.session.messages();
    const { stateText, userTookOver } = findStateTextAfterStatePrompt(messages);
    if (userTookOver)
        return;
    const { state, programsAreRunning } = await buildStateFromReply($, root, stateText);
    await writeStateFileAndJournal($, root, messages, state);
    await executeExitCommand($, programsAreRunning);
}
