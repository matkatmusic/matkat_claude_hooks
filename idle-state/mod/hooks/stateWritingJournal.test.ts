import { test, expect } from 'claude-code/testing';
import { getIdleState } from './idleStateShared';
import { writeStateFileAndExit } from './stateWriting';
import { getStateObject } from './idleStateTestHelpers';
import { createFakeEngine } from './fakeEngineHelpers';
import { getErrorMessage, getStateMessages, resetIdleState } from './stateWritingTestHelpers';

async function assertWriteStateFileAndExitRunsTheJournalScript() {
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    await writeStateFileAndExit(engine, false);
    // the script gets the state file, the chat log and the project root
    expect(fake.argvs).toContainEqual(['bun', '/plugin/../journal/addJournalFromState.ts', fake.written[1]?.path, '/work/p/chat.jsonl', '/work/p']);
}

async function assertWriteStateFileAndExitWritesTheStateFileBeforeTheJournalScript() {
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    const writtenCountsAtScriptRun: number[] = [];
    const runProcess = engine.process.run;
    async function appendWrittenCount(argv: readonly string[]) {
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
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    fake.journalScriptError = 'no journal key';
    const message = await writeStateFileAndExit(engine, false).catch(getErrorMessage);
    // the error reaches the caller
    expect(message).toContain('no journal key');
    // the state file is saved, so a later /exit does not ask for a new one
    expect(getIdleState().stateFilePath).toBe(fake.written[1]?.path);
    // the chat stays open
    expect(fake.commands).toEqual([]);
}

async function getJournalFailureMessage(stderr: string) {
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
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
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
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
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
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
