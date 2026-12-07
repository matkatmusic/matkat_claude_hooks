import { test, expect } from 'claude-code/testing';
import { EXIT_KEY_DELAY_MINUTES, LATE_LIMIT_MINUTES, MS_PER_MINUTE, idleState } from './idleStateShared';
import { scheduleStatePrompt, sendStatePrompt, writeStateFileAndExit } from './stateWriting';
import { STATE_OBJECT, getAssistantMessage, getUserMessage } from './idleStateTestHelpers';
import { createFakeEngine } from './fakeEngineHelpers';

const STATE_PROMPT = 'STATE PROMPT TEXT';

function resetIdleState() {
  idleState.isWritingState = false;
  idleState.stateFilePath = undefined;
  idleState.idleTimer = undefined;
  idleState.lastAnswerAt = 0;
  idleState.statePrompt = STATE_PROMPT;
  idleState.transcriptPath = '/work/p/chat.jsonl';
}

function getErrorMessage(error: Error) {
  return error.message;
}

function getStateMessages(replyText: string) {
  return [getUserMessage(`sent: ${STATE_PROMPT}`), getAssistantMessage(replyText)];
}

async function assertScheduleStatePromptSendsPromptWhenTimerFires() {
  resetIdleState();
  const { fake, engine } = createFakeEngine([]);
  await scheduleStatePrompt(engine, 55);
  expect(fake.timers).toHaveLength(1);
  expect(fake.timers[0]?.ms).toBe(55 * MS_PER_MINUTE);
  expect(idleState.lastAnswerAt).toBe(fake.nowMs);
  await fake.timers[0]?.run();
  expect(fake.submitted).toEqual([idleState.statePrompt]);
  expect(idleState.isWritingState).toBe(false);
}

async function assertScheduleStatePromptSkipsPromptWhenTimerIsLate() {
  resetIdleState();
  const { fake, engine } = createFakeEngine([]);
  await scheduleStatePrompt(engine, 55);
  fake.nowMs += (55 + LATE_LIMIT_MINUTES + 1) * MS_PER_MINUTE;
  await fake.timers[0]?.run();
  expect(fake.submitted).toEqual([]);
  expect(idleState.isWritingState).toBe(false);
}

async function assertWriteStateFileAndExitSkipsWhenAborted() {
  resetIdleState();
  idleState.isWritingState = true;
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  await writeStateFileAndExit(engine, true);
  expect(fake.written).toEqual([]);
  expect(fake.commands).toEqual([]);
  expect(idleState.isWritingState).toBe(false);
}

async function assertWriteStateFileAndExitWritesFileThenExits() {
  resetIdleState();
  idleState.isWritingState = true;
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  await writeStateFileAndExit(engine, false);
  expect(fake.written[0]).toEqual({ path: '/work/p/.idleState/.gitignore', text: '*\n' });
  const stateFile = fake.written[1];
  expect(stateFile?.path).toMatch(/^\/work\/p\/\.idleState\/\d{4}-\d{2}-\d{2}-\d{4}-abcdef12\.json$/);
  expect(JSON.parse(stateFile?.text ?? '').sessionId).toBe('abcdef1234567890');
  expect(idleState.stateFilePath).toBe(stateFile?.path);
  expect(idleState.isWritingState).toBe(false);
  expect(fake.commands).toEqual(['exit']);
  expect(fake.timers).toEqual([]);
}

async function assertWriteStateFileAndExitSkipsWhenUserTookOver() {
  resetIdleState();
  idleState.isWritingState = true;
  const { fake, engine } = createFakeEngine([getUserMessage('never mind'), getAssistantMessage('Here is the answer.')]);
  await writeStateFileAndExit(engine, false);
  expect(fake.written).toEqual([]);
  expect(idleState.stateFilePath).toBeUndefined();
}

async function assertWriteStateFileAndExitWritesFileAfterDeniedToolCall() {
  resetIdleState();
  idleState.isWritingState = true;
  const toolResultMessage = {
    ...getUserMessage(''),
    toolResults: [{ tool_use_id: 'toolu_1', text: 'denied while the state prompt is pending', isError: true }],
  };
  const { fake, engine } = createFakeEngine([
    getUserMessage(`sent: ${STATE_PROMPT}`),
    getAssistantMessage(''),
    toolResultMessage,
    getAssistantMessage(JSON.stringify(STATE_OBJECT)),
  ]);
  await writeStateFileAndExit(engine, false);
  expect(fake.written).toHaveLength(2);
  expect(fake.commands).toEqual(['exit']);
}

async function assertWriteStateFileAndExitThrowsOnWrappedReply() {
  resetIdleState();
  const { fake, engine } = createFakeEngine(getStateMessages(`Sure: ${JSON.stringify(STATE_OBJECT)} done.`));
  const message = await writeStateFileAndExit(engine, false).catch(getErrorMessage);
  expect(message).toContain('not a bare JSON object');
  expect(fake.commands).toEqual([]);
}

async function assertWriteStateFileAndExitPushesKeysWhenProgramRuns() {
  resetIdleState();
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  fake.foundPids = '123\n';
  await writeStateFileAndExit(engine, false);
  expect(JSON.parse(fake.written[1]?.text ?? '').runningPrograms[0].pids).toEqual([123]);
  expect(fake.timers).toHaveLength(1);
  expect(fake.timers[0]?.ms).toBe(EXIT_KEY_DELAY_MINUTES * MS_PER_MINUTE);
  await fake.timers[0]?.run();
  expect(fake.argvs[fake.argvs.length - 1]?.[0]).toBe('python3');
}

function getReplyWithDoneFiles(files: string[]) {
  return JSON.stringify({ ...STATE_OBJECT, done: [{ item: 'the work', files, isCommitted: false }] });
}

async function getWrittenDoneItem(files: string[], setUpGit: (fake: ReturnType<typeof createFakeEngine>['fake']) => void) {
  resetIdleState();
  const { fake, engine } = createFakeEngine(getStateMessages(getReplyWithDoneFiles(files)));
  fake.existingPaths.push('/work/p', '/work/p/src', '/work/p/sub', '/work/p/sub/lib');
  setUpGit(fake);
  await writeStateFileAndExit(engine, false);
  return { doneItem: JSON.parse(fake.written[1]?.text ?? '').done[0], fake };
}

function setNoGitChanges() {}

async function assertWriteStateFileAndExitSetsCommittedFileToTrue() {
  // the reply says false for a file that git shows as committed: the written file says true
  const { doneItem } = await getWrittenDoneItem(['src/a.ts'], setNoGitChanges);
  expect(doneItem.isCommitted).toBe(true);
}

async function assertWriteStateFileAndExitSetsChangedFileToFalse() {
  // git shows the file as changed: the written file says false
  function setChangedFile(fake: ReturnType<typeof createFakeEngine>['fake']) {
    fake.gitStatusLines['/work/p/src/a.ts'] = ' M src/a.ts\n';
  }
  const { doneItem } = await getWrittenDoneItem(['src/a.ts', 'src/b.ts'], setChangedFile);
  expect(doneItem.isCommitted).toBe(false);
}

async function assertWriteStateFileAndExitSetsStagedFileToFalse() {
  // git shows the file as staged but not committed: the written file says false
  function setStagedFile(fake: ReturnType<typeof createFakeEngine>['fake']) {
    fake.gitStatusLines['/work/p/src/a.ts'] = 'M  src/a.ts\n';
  }
  const { doneItem } = await getWrittenDoneItem(['src/a.ts'], setStagedFile);
  expect(doneItem.isCommitted).toBe(false);
}

async function assertWriteStateFileAndExitSetsEmptyFilesToTrue() {
  // an item with no files is committed, and git does not run
  const { doneItem, fake } = await getWrittenDoneItem([], setNoGitChanges);
  expect(doneItem.isCommitted).toBe(true);
  let gitRuns = 0;
  for (const argv of fake.argvs) {
    const isGitRun = argv[0] === 'git';
    if (isGitRun)
      gitRuns++;
  }
  expect(gitRuns).toBe(0);
}

async function assertWriteStateFileAndExitSetsMissingFilesToFalseWithError() {
  // an item with no files key gets false and an error, and git does not run
  resetIdleState();
  const reply = JSON.stringify({ ...STATE_OBJECT, done: [{ item: 'the work', isCommitted: true }] });
  const { fake, engine } = createFakeEngine(getStateMessages(reply));
  await writeStateFileAndExit(engine, false);
  const doneItem = JSON.parse(fake.written[1]?.text ?? '').done[0];
  expect(doneItem.isCommitted).toBe(false);
  expect(doneItem.error).toBe('no files in state reply from agent');
  let gitRuns = 0;
  for (const argv of fake.argvs) {
    const isGitRun = argv[0] === 'git';
    if (isGitRun)
      gitRuns++;
  }
  expect(gitRuns).toBe(0);
}

async function assertWriteStateFileAndExitAddsNoErrorForEmptyFiles() {
  // an item with an empty files list gets no error key
  const { doneItem } = await getWrittenDoneItem([], setNoGitChanges);
  expect('error' in doneItem).toBe(false);
}

async function assertWriteStateFileAndExitChecksNestedRepoFileInItsOwnFolder() {
  // a file in a nested repo runs git in the file's own folder, so its own repo answers
  const { fake } = await getWrittenDoneItem(['sub/lib/c.ts'], setNoGitChanges);
  expect(fake.argvs).toContainEqual(['git', '-C', '/work/p/sub/lib', 'status', '--porcelain', '--', 'c.ts']);
}

async function assertWriteStateFileAndExitRunsGitWithPathRelativeToGitFolder() {
  // a file given by full path
  const { fake } = await getWrittenDoneItem(['/work/p/sub/lib/c.ts'], setNoGitChanges);
  // git runs in the file's folder, and the last argument is the path relative to that folder
  expect(fake.argvs).toContainEqual(['git', '-C', '/work/p/sub/lib', 'status', '--porcelain', '--', 'c.ts']);
}

async function assertWriteStateFileAndExitChecksMissingFolderInNearestParent() {
  // the file's folder no longer exists: git runs in the nearest folder that exists
  const { fake } = await getWrittenDoneItem(['/work/p/sub/gone/d.ts'], setNoGitChanges);
  expect(fake.argvs).toContainEqual(['git', '-C', '/work/p/sub', 'status', '--porcelain', '--', 'gone/d.ts']);
}

async function assertWriteStateFileAndExitSetsChangedFolderWithEndSlashToFalse() {
  // a folder path that ends in "/" has an untracked file: git runs in that folder
  function setUntrackedFile(fake: ReturnType<typeof createFakeEngine>['fake']) {
    // fake.gitStatusLines['/work/p/sub/lib'] = '?? lib/new.mmd\n';
    fake.gitStatusLines['/work/p/sub/lib/.'] = '?? new.mmd\n';
  }
  const { doneItem, fake } = await getWrittenDoneItem(['sub/lib/'], setUntrackedFile);
  // expect(fake.argvs).toContainEqual(['git', '-C', '/work/p/sub', 'status', '--porcelain', '--', 'lib']);
  expect(fake.argvs).toContainEqual(['git', '-C', '/work/p/sub/lib', 'status', '--porcelain', '--', '.']);
  expect(doneItem.isCommitted).toBe(false);
}

async function assertWriteStateFileAndExitSetsChangedRepoRootFolderToFalse() {
  // a done item names the repo root folder, and the root has an untracked file
  function setUntrackedRootFile(fake: ReturnType<typeof createFakeEngine>['fake']) {
    fake.existingPaths.push('/work');
    fake.gitStatusLines['/work/p/.'] = '?? new.mmd\n';
  }
  const { doneItem, fake } = await getWrittenDoneItem(['/work/p/'], setUntrackedRootFile);
  // git runs in the root folder itself, not in the folder above it
  expect(fake.argvs).toContainEqual(['git', '-C', '/work/p', 'status', '--porcelain', '--', '.']);
  expect(doneItem.isCommitted).toBe(false);
}

async function assertWriteStateFileAndExitSetsFileInsideGitFolderToOutsideRepo() {
  // a done item names a file inside ".git"
  function setGitFolder(fake: ReturnType<typeof createFakeEngine>['fake']) {
    fake.existingPaths.push('/work/p/.git');
  }
  const { doneItem } = await getWrittenDoneItem(['.git/config'], setGitFolder);
  expect(doneItem.isCommitted).toBe(false);
  expect(doneItem.error).toBe('file is outside a git repository');
}

async function assertWriteStateFileAndExitSetsFolderInsideGitFolderToOutsideRepo() {
  // a done item names a folder inside ".git"
  function setGitHooksFolder(fake: ReturnType<typeof createFakeEngine>['fake']) {
    fake.existingPaths.push('/work/p/.git', '/work/p/.git/hooks');
  }
  const { doneItem } = await getWrittenDoneItem(['/work/p/.git/hooks/'], setGitHooksFolder);
  expect(doneItem.isCommitted).toBe(false);
  expect(doneItem.error).toBe('file is outside a git repository');
}

async function assertWriteStateFileAndExitChecksExistingFileInItsFolder() {
  // a file that exists is not a folder: git runs in the folder that holds it
  function setExistingFile(fake: ReturnType<typeof createFakeEngine>['fake']) {
    fake.existingPaths.push('/work/p/src/a.ts');
    fake.existingFiles.push('/work/p/src/a.ts');
  }
  const { fake } = await getWrittenDoneItem(['src/a.ts'], setExistingFile);
  expect(fake.argvs).toContainEqual(['git', '-C', '/work/p/src', 'status', '--porcelain', '--', 'a.ts']);
}

async function assertWriteStateFileAndExitSetsCleanFolderWithEndSlashToTrue() {
  // a clean committed folder path that ends in "/" is committed
  const { doneItem } = await getWrittenDoneItem(['/work/p/sub/lib/'], setNoGitChanges);
  expect(doneItem.isCommitted).toBe(true);
}

async function assertWriteStateFileAndExitSetsOutsideRepoFileToFalseWithError() {
  // git says the file is outside any repository: the written file says false and has an error
  function setOutsideRepoFile(fake: ReturnType<typeof createFakeEngine>['fake']) {
    fake.existingPaths.push('/outside');
    fake.gitOutsideRepoPaths.push('/outside/plan.md');
  }
  const { doneItem } = await getWrittenDoneItem(['/outside/plan.md'], setOutsideRepoFile);
  expect(doneItem.isCommitted).toBe(false);
  expect(doneItem.error).toBe('file is outside a git repository');
}

function getTaskToolUseMessage(tool: string, input: Record<string, unknown>, text: string, isError?: true) {
  const toolUse = { tool_use_id: 'toolu_x', tool, input, text, isError };
  return { ...getAssistantMessage(''), toolUses: [toolUse] };
}

async function getWrittenStateForMessages(taskMessages: unknown[]) {
  resetIdleState();
  const { fake, engine } = createFakeEngine([...taskMessages, ...getStateMessages(JSON.stringify(STATE_OBJECT))]);
  await writeStateFileAndExit(engine, false);
  return JSON.parse(fake.written[1]?.text ?? '');
}

async function assertWriteStateFileAndExitSetsCreatedTasksFromChatLog() {
  // TaskCreate results name the task numbers: the written file lists them once each, in first-seen order
  const state = await getWrittenStateForMessages([
    getTaskToolUseMessage('TaskCreate', { subject: 'a' }, 'Task #508 created successfully: a'),
    getTaskToolUseMessage('TaskCreate', { subject: 'b' }, 'Task #507 created successfully: b'),
    getTaskToolUseMessage('TaskCreate', { subject: 'a' }, 'Task #508 created successfully: a'),
    getTaskToolUseMessage('TaskUpdate', { taskId: '9', status: 'completed' }, 'Updated task #9 status'),
  ]);
  expect(state.createdTasks).toEqual([508, 507]);
}

async function assertWriteStateFileAndExitSetsFinishedTasksFromChatLog() {
  // only completed and deleted TaskUpdate calls count, once each, even for a task this chat did not create
  const state = await getWrittenStateForMessages([
    getTaskToolUseMessage('TaskUpdate', { taskId: '12', status: 'in_progress' }, 'Updated task #12 status'),
    getTaskToolUseMessage('TaskUpdate', { taskId: '12', status: 'completed' }, 'Updated task #12 status'),
    getTaskToolUseMessage('TaskUpdate', { taskId: '3', status: 'deleted' }, 'Updated task #3 deleted'),
    getTaskToolUseMessage('TaskUpdate', { taskId: '12', status: 'completed' }, 'Updated task #12 status'),
    getTaskToolUseMessage('TaskUpdate', { taskId: '77', status: 'completed' }, 'Task not found', true),
  ]);
  expect(state.finishedTasks).toEqual([12, 3]);
}

async function assertWriteStateFileAndExitWritesEmptyTaskListsWhenNoTaskCalls() {
  // the agent's own createdTasks and finishedTasks values are overwritten by the chat log
  resetIdleState();
  const reply = JSON.stringify({ ...STATE_OBJECT, createdTasks: [1], finishedTasks: [2] });
  const { fake, engine } = createFakeEngine(getStateMessages(reply));
  await writeStateFileAndExit(engine, false);
  const state = JSON.parse(fake.written[1]?.text ?? '');
  expect(state.createdTasks).toEqual([]);
  expect(state.finishedTasks).toEqual([]);
}

const CUSTOM_TITLE_LINE_OLD = '{"type":"custom-title","customTitle":"old name","sessionId":"abcdef1234567890"}';
const CUSTOM_TITLE_LINE_NEW = '{"type":"custom-title","customTitle":"new name","sessionId":"abcdef1234567890"}';

async function assertWriteStateFileAndExitPutsCustomTitleAndSessionIdFirst() {
  // the written file starts with customTitle, then sessionId, then the keys of the reply
  resetIdleState();
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  fake.customTitleLines = `${CUSTOM_TITLE_LINE_NEW}\n`;
  await writeStateFileAndExit(engine, false);
  const keys = Object.keys(JSON.parse(fake.written[1]?.text ?? ''));
  expect(keys[0]).toBe('customTitle');
  expect(keys[1]).toBe('sessionId');
  expect(keys).toContain('createdTasks');
}

async function assertWriteStateFileAndExitUsesLastCustomTitle() {
  // the chat log repeats the custom-title line: the newest line wins
  resetIdleState();
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  fake.customTitleLines = `${CUSTOM_TITLE_LINE_OLD}\n${CUSTOM_TITLE_LINE_OLD}\n${CUSTOM_TITLE_LINE_NEW}\n`;
  await writeStateFileAndExit(engine, false);
  expect(JSON.parse(fake.written[1]?.text ?? '').customTitle).toBe('new name');
}

async function assertWriteStateFileAndExitSetsCustomTitleToNullWhenNoMatch() {
  // the chat log has no custom-title line: customTitle is null
  resetIdleState();
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  await writeStateFileAndExit(engine, false);
  expect(JSON.parse(fake.written[1]?.text ?? '').customTitle).toBeNull();
}

async function assertWriteStateFileAndExitSearchesTheSavedTranscriptPath() {
  // the title search runs on the chat log path that the Stop hook saved
  resetIdleState();
  idleState.transcriptPath = '/logs/saved.jsonl';
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  await writeStateFileAndExit(engine, false);
  expect(fake.argvs).toContainEqual(['rg', '--no-ignore', '--fixed-strings', '"type":"custom-title"', '/logs/saved.jsonl']);
}

async function assertWriteStateFileAndExitThrowsWithoutTranscriptPath() {
  // no Stop hook has saved a chat log path: the writer throws and writes no state file
  resetIdleState();
  idleState.transcriptPath = undefined;
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  const message = await writeStateFileAndExit(engine, false).catch(getErrorMessage);
  expect(message).toBeDefined();
  expect(fake.commands).toEqual([]);
}

async function flushPendingPromises() {
  await new Promise(resolve => setTimeout(resolve, 0));
}

async function assertWriteStateFileAndExitRunsTheJournalScript() {
  resetIdleState();
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  await writeStateFileAndExit(engine, false);
  // the script gets the state file, the chat log and the project root
  expect(fake.argvs).toContainEqual(['bun', '/plugin/../journal/addJournalFromState.ts', fake.written[1]?.path, '/work/p/chat.jsonl', '/work/p']);
}

async function assertWriteStateFileAndExitWritesTheStateFileBeforeTheJournalScript() {
  resetIdleState();
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  const writtenCountsAtScriptRun: number[] = [];
  const runProcess = engine.process.run;
  async function appendWrittenCount(argv: readonly string[]) {
    // if (argv[0] === 'bun')
    // the proof check is a bun script too, so only the journal script counts here
    const isJournalScript = argv[1]?.endsWith('/addJournalFromState.ts');
    if (isJournalScript)
      writtenCountsAtScriptRun.push(fake.written.length);
    return runProcess(argv);
  }
  engine.process.run = appendWrittenCount;
  await writeStateFileAndExit(engine, false);
  // the .gitignore file and the state file are written when the script starts
  expect(writtenCountsAtScriptRun).toEqual([2]);
}

async function assertWriteStateFileAndExitThrowsWhenTheJournalScriptFails() {
  resetIdleState();
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  fake.journalScriptError = 'no journal key';
  const message = await writeStateFileAndExit(engine, false).catch(getErrorMessage);
  // the error reaches the caller
  expect(message).toContain('no journal key');
  // the state file is saved, so a later /exit does not ask for a new one
  expect(idleState.stateFilePath).toBe(fake.written[1]?.path);
  // the chat stays open
  expect(fake.commands).toEqual([]);
}

async function getJournalFailureMessage(stderr: string) {
  resetIdleState();
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  fake.journalScriptError = stderr;
  return writeStateFileAndExit(engine, false).catch(getErrorMessage);
}

async function assertJournalErrorShowsTheErrorLineAndNotTheCodeFrame() {
  const message = await getJournalFailureMessage('156 |     for (let index = 0;\n              ^\nerror: no prompt in the chat log\n      at a.ts:1:1\n');
  expect(message).toContain('no prompt in the chat log');
  expect(message).not.toContain('for (let index');
}

async function assertJournalErrorShowsTheLastErrorLine() {
  // the journal script runs a second script, and its message comes after the first "error: " line
  const message = await getJournalFailureMessage('error: updateJournal failed: 1 | throw\n    ^\nerror: the real inner message\n      at b.ts:1:1\n');
  expect(message).toContain('the real inner message');
  expect(message).not.toContain('1 | throw');
}

async function assertWriteStateFileAndExitChecksTheProofsBeforeTheJournalScript() {
  resetIdleState();
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  await writeStateFileAndExit(engine, false);
  const scriptRuns: (readonly string[])[] = [];
  for (const argv of fake.argvs) {
    if (argv[0] === 'bun')
      scriptRuns.push(argv);
  }
  // the state turn has no tools, so the check marks bad entries at once with --final
  expect(scriptRuns[0]).toEqual(['bun', '/plugin/../journal/checkJournalProofs.ts', fake.written[1]?.path, '/work/p', '--final']);
  expect(scriptRuns[1]?.[1]).toBe('/plugin/../journal/addJournalFromState.ts');
}

function setProofCheckFailure(engine: ReturnType<typeof createFakeEngine>['engine']) {
  const runProcess = engine.process.run;
  async function executeWithFailedProofCheck(argv: readonly string[]) {
    const result = await runProcess(argv);
    const isProofCheck = argv[1]?.endsWith('/checkJournalProofs.ts');
    if (isProofCheck)
      return { ...result, exitCode: 1, stderr: '1 | code frame\n^\nerror: git cat-file failed\n' };
    return result;
  }
  engine.process.run = executeWithFailedProofCheck;
}

async function assertWriteStateFileAndExitThrowsWhenTheProofCheckFails() {
  resetIdleState();
  const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(STATE_OBJECT)));
  setProofCheckFailure(engine);
  const message = await writeStateFileAndExit(engine, false).catch(getErrorMessage);
  expect(message).toContain('git cat-file failed');
  // the journal script does not run and the chat stays open
  for (const argv of fake.argvs)
    expect(argv[1]).not.toBe('/plugin/../journal/addJournalFromState.ts');
  expect(fake.commands).toEqual([]);
}

test('writeStateFileAndExit checks the journal proofs before the journal script', assertWriteStateFileAndExitChecksTheProofsBeforeTheJournalScript);
test('writeStateFileAndExit throws and keeps the chat open when the proof check fails', assertWriteStateFileAndExitThrowsWhenTheProofCheckFails);
test('writeStateFileAndExit shows the error line of a failed journal script, not the code frame', assertJournalErrorShowsTheErrorLineAndNotTheCodeFrame);
test('writeStateFileAndExit shows the last error line of a failed journal script', assertJournalErrorShowsTheLastErrorLine);
test('writeStateFileAndExit runs the journal script with the state file, the chat log and the root', assertWriteStateFileAndExitRunsTheJournalScript);
test('writeStateFileAndExit writes the state file before it runs the journal script', assertWriteStateFileAndExitWritesTheStateFileBeforeTheJournalScript);
test('writeStateFileAndExit throws and keeps the chat open when the journal script fails', assertWriteStateFileAndExitThrowsWhenTheJournalScriptFails);

async function assertSendStatePromptRecoversWhenPromptSubmitRejects() {
  resetIdleState();
  const { fake, engine } = createFakeEngine([]);
  fake.submitFailure = 'submit refused';
  await sendStatePrompt(engine);
  await flushPendingPromises();
  expect(idleState.isWritingState).toBe(false);
  expect(fake.argvs[fake.argvs.length - 1]).toEqual(['rm', '-f', '/plugin/../../dispatcher/stop-hooks-off/abcdef1234567890']);
  const failureLog = fake.written[fake.written.length - 1];
  expect(failureLog?.path).toMatch(/^\/work\/p\/\.claude_hooks\/logs\/\d{4}-\d{2}-\d{2}\/idle-state\.log$/);
  expect(failureLog?.text).toContain('submit refused');
}

test('sendStatePrompt clears the writing state, removes the marker and logs the failure when prompt.submit rejects', assertSendStatePromptRecoversWhenPromptSubmitRejects);
test('scheduleStatePrompt sends the state prompt when the timer fires',assertScheduleStatePromptSendsPromptWhenTimerFires);
test('scheduleStatePrompt sends no prompt when the timer fires too late', assertScheduleStatePromptSkipsPromptWhenTimerIsLate);
test('writeStateFileAndExit writes no file after an aborted turn', assertWriteStateFileAndExitSkipsWhenAborted);
test('writeStateFileAndExit writes the state file, then exits', assertWriteStateFileAndExitWritesFileThenExits);
test('writeStateFileAndExit writes no file when the user took over', assertWriteStateFileAndExitSkipsWhenUserTookOver);
test('writeStateFileAndExit writes the state file after a denied tool call', assertWriteStateFileAndExitWritesFileAfterDeniedToolCall);
test('writeStateFileAndExit throws when the reply is not a bare JSON object', assertWriteStateFileAndExitThrowsOnWrappedReply);
test('writeStateFileAndExit pushes the exit keys when a program runs', assertWriteStateFileAndExitPushesKeysWhenProgramRuns);
test('writeStateFileAndExit sets isCommitted to true when git shows the file as committed', assertWriteStateFileAndExitSetsCommittedFileToTrue);
test('writeStateFileAndExit sets isCommitted to false when git shows a file as changed', assertWriteStateFileAndExitSetsChangedFileToFalse);
test('writeStateFileAndExit sets isCommitted to false when git shows a file as staged', assertWriteStateFileAndExitSetsStagedFileToFalse);
test('writeStateFileAndExit sets isCommitted to true for an item with no files', assertWriteStateFileAndExitSetsEmptyFilesToTrue);
test('writeStateFileAndExit sets isCommitted to false and adds an error for an item with no files key', assertWriteStateFileAndExitSetsMissingFilesToFalseWithError);
test('writeStateFileAndExit adds no error for an item with an empty files list', assertWriteStateFileAndExitAddsNoErrorForEmptyFiles);
test('writeStateFileAndExit checks a nested repo file in its own folder',assertWriteStateFileAndExitChecksNestedRepoFileInItsOwnFolder);
test('writeStateFileAndExit runs git with the file path relative to the git folder', assertWriteStateFileAndExitRunsGitWithPathRelativeToGitFolder);
test('writeStateFileAndExit checks a file in a missing folder from the nearest folder that exists', assertWriteStateFileAndExitChecksMissingFolderInNearestParent);
test('writeStateFileAndExit sets isCommitted to false and adds an error for a file outside a git repository', assertWriteStateFileAndExitSetsOutsideRepoFileToFalseWithError);
test('writeStateFileAndExit sets isCommitted to false for a changed folder path that ends in a slash', assertWriteStateFileAndExitSetsChangedFolderWithEndSlashToFalse);
test('writeStateFileAndExit sets isCommitted to true for a clean folder path that ends in a slash', assertWriteStateFileAndExitSetsCleanFolderWithEndSlashToTrue);
test('writeStateFileAndExit sets isCommitted to false for a repo root folder with an untracked file', assertWriteStateFileAndExitSetsChangedRepoRootFolderToFalse);
test('writeStateFileAndExit checks a file that exists from its own folder', assertWriteStateFileAndExitChecksExistingFileInItsFolder);
test('writeStateFileAndExit reads a file inside .git as outside a git repository', assertWriteStateFileAndExitSetsFileInsideGitFolderToOutsideRepo);
test('writeStateFileAndExit reads a folder inside .git as outside a git repository', assertWriteStateFileAndExitSetsFolderInsideGitFolderToOutsideRepo);
test('writeStateFileAndExit sets createdTasks from the TaskCreate results in the chat log', assertWriteStateFileAndExitSetsCreatedTasksFromChatLog);
test('writeStateFileAndExit sets finishedTasks from the completed and deleted TaskUpdate calls in the chat log', assertWriteStateFileAndExitSetsFinishedTasksFromChatLog);
test('writeStateFileAndExit overwrites the agent task lists with empty lists when the chat log has no task calls', assertWriteStateFileAndExitWritesEmptyTaskListsWhenNoTaskCalls);
test('writeStateFileAndExit puts customTitle first and sessionId second in the state file', assertWriteStateFileAndExitPutsCustomTitleAndSessionIdFirst);
test('writeStateFileAndExit uses the last custom-title line in the chat log', assertWriteStateFileAndExitUsesLastCustomTitle);
test('writeStateFileAndExit sets customTitle to null when the chat log has no custom-title line', assertWriteStateFileAndExitSetsCustomTitleToNullWhenNoMatch);
test('writeStateFileAndExit searches the chat log path that the Stop hook saved', assertWriteStateFileAndExitSearchesTheSavedTranscriptPath);
test('writeStateFileAndExit throws when no chat log path was saved', assertWriteStateFileAndExitThrowsWithoutTranscriptPath);
