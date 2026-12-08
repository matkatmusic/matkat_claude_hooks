import type { FakeState } from './fakeEngineHelpers';
import { NO_PROCESS_FOUND } from './idleStateTestHelpers';

function getGitStatusResult(fake: FakeState, argv: string[]) {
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

function getSuccessResult() {
    return { ...NO_PROCESS_FOUND, exitCode: 0 };
}

function getJournalScriptResult(fake: FakeState) {
    if (fake.journalScriptError === '')
        return getSuccessResult();
    return { ...NO_PROCESS_FOUND, exitCode: 1, stderr: fake.journalScriptError };
}

function getCustomTitleResult(fake: FakeState) {
    if (fake.customTitleLines === '')
        return NO_PROCESS_FOUND;
    return { ...NO_PROCESS_FOUND, exitCode: 0, stdout: fake.customTitleLines };
}

function getFoundPidsResult(fake: FakeState) {
    if (fake.foundPids === '')
        return NO_PROCESS_FOUND;
    return { ...NO_PROCESS_FOUND, exitCode: 0, stdout: fake.foundPids };
}

function getSearchProcessResult(fake: FakeState, argv: string[]) {
    const isCustomTitleSearch = argv[0] === 'rg';
    if (isCustomTitleSearch)
        return getCustomTitleResult(fake);
    const isGitStatus = argv[0] === 'git';
    if (isGitStatus)
        return getGitStatusResult(fake, argv);
    return getFoundPidsResult(fake);
}

function getProcessResult(fake: FakeState, argv: string[]) {
    fake.argvs.push(argv);
    const isKeyPush = argv[0] === 'python3';
    if (isKeyPush)
        return getSuccessResult();
    const isProofCheck = argv[1]?.endsWith('/checkJournalProofs.ts');
    if (isProofCheck)
        return getSuccessResult();
    const isJournalScript = argv[0] === 'bun';
    if (isJournalScript)
        return getJournalScriptResult(fake);
    return getSearchProcessResult(fake, argv);
}

export function createFakeProcess(fake: FakeState) {
    async function executeProcess(argv: string[]) {
        return getProcessResult(fake, argv);
    }
    return { run: executeProcess };
}
