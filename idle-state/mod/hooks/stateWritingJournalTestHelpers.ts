// test-helpers
import { writeStateFileAndExit } from './stateWriting';
import { getStateObject } from './idleStateTestHelpers';
import { createFakeEngine } from './fakeEngineHelpers';
import { getErrorMessage, getStateMessages, resetIdleState } from './stateWritingTestHelpers';

export async function getJournalFailureMessage(stderr: string) {
    resetIdleState();
    const { fake, engine } = createFakeEngine(getStateMessages(JSON.stringify(getStateObject())));
    fake.journalScriptError = stderr;
    return writeStateFileAndExit(engine, false).catch(getErrorMessage);
}

export function setProofCheckFailure(engine: ReturnType<typeof createFakeEngine>['engine']) {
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
