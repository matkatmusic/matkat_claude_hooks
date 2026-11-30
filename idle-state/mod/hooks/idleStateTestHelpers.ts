import { mock } from 'claude-code/testing';

export const IDLE_MS = 3300000;
export const STATE_OBJECT = {
  version: 2,
  work: ['built the idle-state mod'],
  // done: ['tests pass; not committed'],
  done: [{ item: 'tests pass', files: [], isCommitted: true }],
  not_done: ['live test'],
  files: ['hooks/register.ts'],
  runningPrograms: [
    { command: 'bun run server', purpose: 'serves the app' },
    { command: 'bun run watcher', purpose: 'watches files' },
  ],
  nextSteps: ['run it in a real chat'],
  traps: ['a Stop hook adds extra turns'],
};
export const TEMPLATE_TEXT = '{ "work": ["what this chat worked on"] }';
export const ANSWER = { answer: 'the state', durationMs: 1, isAborted: false, turnId: 't1', reason: 'answer' } as const;
export const DISPATCH_ALL_ON = '{ "debugLoggingEnabled": false, "enablements": { "idle-state": { "session.start": true, "session.end": true, "prompt.submit": true, "turn.complete": true, "turn.start": true, "tool.call": true, "command.run": true } }, "values": { "idle-state": { "CLAUDE_HOOKS_IDLE_MINUTES": "55" } } }';
export const DISPATCH_ALL_ON_WITH_DEBUG = DISPATCH_ALL_ON.replace('"debugLoggingEnabled": false', '"debugLoggingEnabled": true');
export const DISPATCH_ALL_OFF ='{ "debugLoggingEnabled": false, "enablements": { "idle-state": { "session.start": false, "session.end": false, "prompt.submit": false, "turn.complete": false, "turn.start": false, "tool.call": false, "command.run": false } }, "values": { "idle-state": { "CLAUDE_HOOKS_IDLE_MINUTES": "55" } } }';
export const STOP_EVENT = { stop_hook_active: false, transcript_path: '/logs/chat.jsonl' } as const;
export const MARKER_PATH_END = '/dispatcher/stop-hooks-off/abcdef1234567890';
export const NO_PROCESS_FOUND = { exitCode: 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false };

export type RecordedCalls = {
  written: { path: string; text: string }[];
  commands: string[];
  submitted: string[];
};

export function createRecordedCalls(): RecordedCalls {
  return { written: [], commands: [], submitted: [] };
}

export function setUpClockAndEnv(on: any) {
  const clock = mock.clock(on, { now: Date.parse('2026-10-15T10:00:00') });
  mock.env(on, { HOME: '/home/u' });
  return clock;
}

export function getAnswerText(_$: any, e: any) {
  return { text: e.answer };
}

export function getNoProcessFound() {
  return { value: NO_PROCESS_FOUND };
}

export const existingFsPathEnds: string[] = [];
export const fsFileTextsByPathEnd: Record<string, string> = {};

export function setFsStubs(on: any, dispatchText = DISPATCH_ALL_ON) {
  function getFsExists(_$: any, e: any) {
    for (const pathEnd of existingFsPathEnds) {
      if (e.path.endsWith(pathEnd))
        return { value: true };
    }
    return { value: false };
  }
  function readFsFile(_$: any, e: any) {
    const isDispatchFile = e.path.endsWith('dispatch.json');
    if (isDispatchFile)
      return { value: dispatchText };
    for (const pathEnd of Object.keys(fsFileTextsByPathEnd)) {
      if (e.path.endsWith(pathEnd))
        return { value: fsFileTextsByPathEnd[pathEnd] };
    }
    return { value: TEMPLATE_TEXT };
  }
  on('fs.exists', getFsExists);
  on('fs.read', readFsFile);
}

export function getTurnStartResult(_$: any, e: any) {
  return { turnId: e.turnId };
}

export function setTurnStubs(on: any, recorded: RecordedCalls) {
  function appendSubmitted(_$: any, e: any) {
    recorded.submitted.push(e.text);
    return { text: e.text };
  }
  on('turn.complete', getAnswerText);
  on('turn.start', getTurnStartResult);
  on('prompt.submit', appendSubmitted);
}

export function setSessionStubs(on: any, recorded: RecordedCalls, getMessages: () => unknown, getProcessResult: (_$: any, e: any) => unknown = getNoProcessFound, dispatchText = DISPATCH_ALL_ON) {
  function getWorkRoot() {
    return { value: '/work/my-project' };
  }
  function getSessionId() {
    return { value: 'abcdef1234567890' };
  }
  function appendWrite(_$: any, e: any) {
    recorded.written.push(e);
    return { value: undefined };
  }
  function appendCommand(_$: any, e: any) {
    recorded.commands.push(e.command);
    return { text: '' };
  }
  function getProcessResultWithJournalSuccess(_$: any, e: any) {
    const isJournalScript = e.argv?.[0] === 'bun';
    if (isJournalScript)
      return { value: { ...NO_PROCESS_FOUND, exitCode: 0 } };
    return getProcessResult(_$, e);
  }
  on('classic.Stop', () => ({}));
  on('session.root', getWorkRoot);
  on('session.id', getSessionId);
  on('fs.write', appendWrite);
  on('command.run', appendCommand);
  // on('process.run', getProcessResult);
  on('process.run', getProcessResultWithJournalSuccess);
  on('session.messages', getMessages);
  // setFsStubs(on);
  setFsStubs(on, dispatchText);
  setTurnStubs(on, recorded);
}

export function getAssistantMessage(text: string) {
  return { role: 'assistant', text, toolUses: [] };
}

export function getUserMessage(text: string) {
  return { role: 'user', text, toolUses: [] };
}
