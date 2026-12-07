import type { EngineInterface } from 'claude-code';
import {
  EXIT_KEY_DELAY_MINUTES,
  IDLE_STATE_FOLDER_NAME,
  LATE_LIMIT_MINUTES,
  MS_PER_MINUTE,
  PLUGIN_NAME,
  PUSH_KEYS_SCRIPT,
  encodeRegexCharacters,
  formatTwoDigits,
  idleState,
  removeStopHooksOffMarker,
  // writeStopHooksOffMarker,
} from './idleStateShared';
import { logHookFailure } from './logHookFailure';

export async function sendStatePrompt($: EngineInterface) {
  const template = await $.fs.read(`${$.plugin.root}/../../shared/idle-state-template.json`);
  idleState.statePrompt = `This chat is idle, and its cache expires soon.
Reply with only a JSON object that describes the state of this chat for a fresh chat.
Use the shape of this JSON template:

${template}

Rules for populating the template:
- Do not use any tools.
- Do not put the JSON in a code fence.
- Replace each example value with real values.
- Use an empty array when there is nothing to report for that key.
- Put only unfinished work in \`not_done\`. Put each completed item in \`done\`, never in \`not_done\`.
- For \`runningPrograms\`, give the exact command line that started each program.
- Keep each section under 150 words. This limit does not apply to \`journal\`.
- In \`journal\`, add one entry for each new part of the work, change of direction, distraction, blocker, dropped idea or finished feature. Do not add one entry for each prompt.
- In \`journal\`, add only work since the last handoff of this chat. Put the entries in time order.
- In each \`journal\` entry, \`promptStart\` is the first 12 words of the prompt that started the work. The prompt is a user prompt or a message from another chat. For a message from another chat, use the first 12 words of the text inside the cross-session-message tag, not the line before the tag. Copy the words exactly.
- For a slash command, do not use the first 12 words: \`promptStart\` is only the first tag of the stored text, for example \`<command-message>matkat-hooks:handoff-state</command-message>\`. The name in this tag has no first \`/\` and keeps the plugin prefix. Do not write the typed \`/\` line.
- In each \`journal\` entry, \`sentence\` is one sentence of what was worked on, and \`proof\` is a commit hash, a task number that exists in the task list now (\`task 12\`), or a file name.
- Never leave \`proof\` empty. Write \`none\` only when \`kind\` is distraction, blocked or dropped. An entry of kind work or finished needs a real proof.
- In each \`journal\` entry, \`kind\` is one of: work, distraction (work off the starting goal of this chat), blocked (stopped by something outside the control of this chat), dropped (an idea the user abandoned), finished.
- When there is no work to add, \`journal\` is an empty array.`;
  // await writeStopHooksOffMarker($);
  // idleState.isWritingState = true;
  // void $.prompt.submit({ text: idleState.statePrompt });
  async function clearStateAndLogRejectedStatePrompt(failure: unknown) {
    idleState.isWritingState = false;
    await removeStopHooksOffMarker($);
    const message = failure instanceof Error ? failure.message : String(failure);
    await logHookFailure($, PLUGIN_NAME, 'prompt.submit', { kind: 'throw', message, budget: 0 });
  }
  void $.prompt.submit({ text: idleState.statePrompt }).catch(clearStateAndLogRejectedStatePrompt);
}

export async function scheduleStatePrompt($: EngineInterface, idleMinutes: number) {
  idleState.lastAnswerAt = await $.clock.now();
  async function sendStatePromptUnlessLate() {
    const lateMs = (await $.clock.now()) - idleState.lastAnswerAt - idleMinutes * MS_PER_MINUTE;
    if (lateMs > LATE_LIMIT_MINUTES * MS_PER_MINUTE)
      // computer went to sleep
      return;
    await sendStatePrompt($);
  }
  idleState.idleTimer = $.clock.after(idleMinutes * MS_PER_MINUTE, sendStatePromptUnlessLate);
}

async function getNearestExistingFolder($: EngineInterface, path: string) {
  let folder = path.slice(0, path.lastIndexOf('/'));
  let hasFolder = await $.fs.exists(folder);
  while (!hasFolder) {
    folder = folder.slice(0, folder.lastIndexOf('/'));
    hasFolder = await $.fs.exists(folder);
  }
  return folder;
}

// a folder is checked from inside: the folder above a repository root is outside that repository
async function getGitCheckTarget($: EngineInterface, path: string) {
  const hasPath = await $.fs.exists(path);
  if (hasPath) {
    const pathStat = await $.fs.stat(path);
    if (pathStat.kind === 'dir')
      return { folder: path, pathspec: '.' };
  }
  const folder = await getNearestExistingFolder($, path);
  return { folder, pathspec: path.slice(folder.length + 1) };
}

async function getFileCommitState($: EngineInterface, root: string, file: string) {
  // const path = file.startsWith('/') ? file : `${root}/${file}`;
  // a folder path that ends in "/" would give git an empty pathspec
  const path = (file.startsWith('/') ? file : `${root}/${file}`).replace(/\/+$/, '');
  // git cannot check its own ".git" folder: it fails, or it answers for another folder
  const isInsideGitFolder = path.split('/').includes('.git');
  if (isInsideGitFolder)
    return 'outside a git repository';
  // const folder = await getNearestExistingFolder($, path);
  // const status = await $.process.run(['git', '-C', folder, 'status', '--porcelain', '--', path.slice(folder.length + 1)]);
  const { folder, pathspec } = await getGitCheckTarget($, path);
  const status = await $.process.run(['git', '-C', folder, 'status', '--porcelain', '--', pathspec]);
  if (status.exitCode !== 0) {
    if (status.stderr.includes('not a git repository'))
      return 'outside a git repository';
    throw new Error(`idle-state: git status failed for ${path}: ${status.stderr}`);
  }
  return status.stdout === '' ? 'committed' : 'changed';
}

async function setDoneItemCommittedFromGit($: EngineInterface, root: string, doneItem: any) {
  const hasFilesKey = doneItem.files !== undefined;
  if (!hasFilesKey) {
    doneItem.isCommitted = false;
    doneItem.error = 'no files in state reply from agent';
    return;
  }
  let isCommitted = true;
  for (const file of doneItem.files) {
    const fileCommitState = await getFileCommitState($, root, file);
    if (fileCommitState === 'outside a git repository')
      doneItem.error = 'file is outside a git repository';
    if (fileCommitState !== 'committed')
      isCommitted = false;
  }
  doneItem.isCommitted = isCommitted;
}

async function setDoneItemsCommittedFromGit($: EngineInterface, root: string, state: any) {
  for (const doneItem of state.done)
    await setDoneItemCommittedFromGit($, root, doneItem);
}

function setTaskNumbersFromMessages(messages: any[], state: any) {
  const createdTasks: number[] = [];
  const finishedTasks: number[] = [];
  for (const message of messages) {
    for (const toolUse of message.toolUses) {
      if (toolUse.text === undefined)
        continue;
      if (toolUse.isError)
        continue;
      if (toolUse.tool === 'TaskCreate') {
        const createdMatch = toolUse.text.match(/^Task #(\d+) created successfully/);
        if (createdMatch === null)
          throw new Error(`idle-state: TaskCreate result has no task number: ${toolUse.text}`);
        const taskNumber = Number(createdMatch[1]);
        if (!createdTasks.includes(taskNumber))
          createdTasks.push(taskNumber);
      }
      if (toolUse.tool === 'TaskUpdate') {
        let isFinishing = toolUse.input.status === 'completed';
        if (toolUse.input.status === 'deleted')
          isFinishing = true;
        if (isFinishing) {
          const taskNumber = Number(toolUse.input.taskId);
          if (!finishedTasks.includes(taskNumber))
            finishedTasks.push(taskNumber);
        }
      }
    }
  }
  state.createdTasks = createdTasks;
  state.finishedTasks = finishedTasks;
}

async function readCustomTitleFromTranscript($: EngineInterface, transcriptPath: string) {
  const found = await $.process.run(['rg', '--no-ignore', '--fixed-strings', '"type":"custom-title"', transcriptPath]);
  if (found.exitCode === 1)
    return null;
  if (found.exitCode > 1)
    throw new Error(`idle-state: rg failed: ${found.stderr}`);
  let lastLine = '';
  for (const line of found.stdout.split('\n')) {
    if (line !== '')
      lastLine = line;
  }
  return JSON.parse(lastLine).customTitle;
}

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

export async function writeStateFileAndExit($: EngineInterface, isAborted: boolean | undefined) {
  idleState.isWritingState = false;
  await removeStopHooksOffMarker($);
  if (isAborted)
    return;
  const d = new Date(await $.clock.now());
  const stamp = `${d.getFullYear()}-${formatTwoDigits(d.getMonth() + 1)}-${formatTwoDigits(d.getDate())}-${formatTwoDigits(d.getHours())}${formatTwoDigits(d.getMinutes())}`;
  const root = await $.session.root();
  const folderName = IDLE_STATE_FOLDER_NAME;
  const sessionId = await $.session.id();
  const path = `${root}/${folderName}/${stamp}-${sessionId.slice(0, 8)}.json`;
  const messages = await $.session.messages();
  let stateText = '';
  let userTookOver = false;
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i]!;
    let isStatePrompt = false;
    if (message.role === 'user')
      isStatePrompt = message.text.includes(idleState.statePrompt);
    if (isStatePrompt)
      break;
    let hasToolResults = false;
    if (message.role === 'user')
      hasToolResults = message.toolResults !== undefined;
    if (hasToolResults)
      continue;
    if (message.role === 'user') {
      userTookOver = true;
      break;
    }
    let hasAnswerText = false;
    if (message.role === 'assistant')
      hasAnswerText = message.text !== '';
    if (hasAnswerText)
      stateText = message.text;
  }
  if (userTookOver)
    return;
  if (stateText === '')
    throw new Error('idle-state: no assistant text after the state prompt');
  await $.fs.write(`${root}/${folderName}/.gitignore`, '*\n');
  const trimmedStateText = stateText.trim();
  const isBareJsonObject = trimmedStateText.startsWith('{') && trimmedStateText.endsWith('}');
  if (!isBareJsonObject)
    throw new Error(`idle-state: the reply is not a bare JSON object. It was: ${stateText}`);
  const state = JSON.parse(trimmedStateText);
  await setDoneItemsCommittedFromGit($, root, state);
  let programsAreRunning = false;
  for (const program of state.runningPrograms) {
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
    if (program.isRunning)
      programsAreRunning = true;
  }

  // state.sessionId = sessionId;
  setTaskNumbersFromMessages(messages, state);
  if (idleState.transcriptPath === undefined)
    throw new Error('idle-state: no transcript path was saved by a Stop hook');
  const customTitle = await readCustomTitleFromTranscript($, idleState.transcriptPath);
  await $.fs.write(path, JSON.stringify({ customTitle, sessionId, ...state }, null, 2) + '\n');

  idleState.stateFilePath = path;
  await markUnprovenJournalEntries($, path, root);
  await addJournalFromStateFile($, path, idleState.transcriptPath, root);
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
