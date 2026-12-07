import type { EngineInterface } from 'claude-code';
import { NO_PROCESS_FOUND } from './idleStateTestHelpers';

export function createFakeEngine(messages: unknown[]) {
  const fake = {
    nowMs: Date.parse('2026-10-15T10:00:00'),
    foundPids: '',
    written: [] as { path: string; text: string }[],
    timers: [] as { ms: number; run: () => unknown }[],
    commands: [] as string[],
    submitted: [] as string[],
    argvs: [] as string[][],
    submitFailure: '',
    gitStatusLines: {} as Record<string, string>,
    gitOutsideRepoPaths: [] as string[],
    existingPaths: [] as string[],
    existingFiles: [] as string[],
    customTitleLines: '',
    journalScriptError: '',
  };
  async function getNow() {
    return fake.nowMs;
  }
  function appendTimer(ms: number, run: () => unknown) {
    fake.timers.push({ ms, run });
    return { cancel() {} };
  }
  async function readTemplate() {
    return 'TEMPLATE';
  }
  async function appendWrite(path: string, text: string) {
    fake.written.push({ path, text });
  }
  async function appendSubmitted(arg: { text: string }) {
    if (fake.submitFailure !== '')
      throw new Error(fake.submitFailure);
    fake.submitted.push(arg.text);
  }
  async function getFileExists(path: string) {
    return fake.existingPaths.includes(path);
  }
  async function getFileStat(path: string) {
    const isFile = fake.existingFiles.includes(path);
    return { kind: isFile ? 'file' : 'dir' };
  }
  async function appendCommand(arg: { command: string }) {
    fake.commands.push(arg.command);
  }
  async function getMessages() {
    return messages;
  }
  async function getRoot() {
    return '/work/p';
  }
  async function getSessionId() {
    return 'abcdef1234567890';
  }
  function getGitStatusResult(argv: string[]) {
    const isEmptyPathspec = argv[argv.length - 1] === '';
    if (isEmptyPathspec)
      return { ...NO_PROCESS_FOUND, exitCode: 128, stderr: 'fatal: empty string is not a valid pathspec' };
    const path = `${argv[2]}/${argv[argv.length - 1]}`;
    const isOutsideRepo = fake.gitOutsideRepoPaths.includes(path);
    if (isOutsideRepo)
      return { ...NO_PROCESS_FOUND, exitCode: 128, stderr: 'fatal: not a git repository (or any of the parent directories): .git' };
    const hasStatusLine = path in fake.gitStatusLines;
    if (hasStatusLine)
      return { ...NO_PROCESS_FOUND, exitCode: 0, stdout: fake.gitStatusLines[path]! };
    return { ...NO_PROCESS_FOUND, exitCode: 0 };
  }
  async function getProcessResult(argv: string[]) {
    fake.argvs.push(argv);
    const isKeyPush = argv[0] === 'python3';
    if (isKeyPush)
      return { ...NO_PROCESS_FOUND, exitCode: 0 };
    const isProofCheck = argv[1]?.endsWith('/checkJournalProofs.ts');
    if (isProofCheck)
      return { ...NO_PROCESS_FOUND, exitCode: 0 };
    const isJournalScript = argv[0] === 'bun';
    if (isJournalScript) {
      if (fake.journalScriptError === '')
        return { ...NO_PROCESS_FOUND, exitCode: 0 };
      return { ...NO_PROCESS_FOUND, exitCode: 1, stderr: fake.journalScriptError };
    }
    const isCustomTitleSearch = argv[0] === 'rg';
    if (isCustomTitleSearch) {
      if (fake.customTitleLines === '')
        return NO_PROCESS_FOUND;
      return { ...NO_PROCESS_FOUND, exitCode: 0, stdout: fake.customTitleLines };
    }
    const isGitStatus = argv[0] === 'git';
    if (isGitStatus)
      return getGitStatusResult(argv);
    if (fake.foundPids === '')
      return NO_PROCESS_FOUND;
    return { ...NO_PROCESS_FOUND, exitCode: 0, stdout: fake.foundPids };
  }
  const engine = {
    plugin: { root: '/plugin' },
    clock: { now: getNow, after: appendTimer },
    fs: { read: readTemplate, write: appendWrite, exists: getFileExists, stat: getFileStat },
    prompt: { submit: appendSubmitted },
    command: { run: appendCommand },
    session: { messages: getMessages, root: getRoot, id: getSessionId },
    process: { run: getProcessResult },
  } as unknown as EngineInterface;
  return { fake, engine };
}
