import { test, expect } from 'claude-code/testing';
import { writeStateFileAndExit } from './stateWriting';
import { getStateObject } from './idleStateTestHelpers';
import { createFakeEngine } from './fakeEngineHelpers';
import { getStateMessages, getWrittenDoneItem, resetIdleState, setNoGitChanges } from './stateWritingTestHelpers';
import { countGitRuns } from './doneItemCommitsTestHelpers';

test('writeStateFileAndExit sets isCommitted to true when git shows the file as committed', async () => {
    // the reply says false for a file that git shows as committed: the written file says true
    const { doneItem } = await getWrittenDoneItem(['src/a.ts'], setNoGitChanges);
    expect(doneItem.isCommitted).toBe(true);
});
test('writeStateFileAndExit sets isCommitted to false when git shows a file as changed', async () => {
    // git shows the file as changed: the written file says false
    function setChangedFile(fake: ReturnType<typeof createFakeEngine>['fake']) {
        fake.gitStatusLines['/work/p/src/a.ts'] = ' M src/a.ts\n';
    }
    const { doneItem } = await getWrittenDoneItem(['src/a.ts', 'src/b.ts'], setChangedFile);
    expect(doneItem.isCommitted).toBe(false);
});
test('writeStateFileAndExit sets isCommitted to false when git shows a file as staged', async () => {
    // git shows the file as staged but not committed: the written file says false
    function setStagedFile(fake: ReturnType<typeof createFakeEngine>['fake']) {
        fake.gitStatusLines['/work/p/src/a.ts'] = 'M  src/a.ts\n';
    }
    const { doneItem } = await getWrittenDoneItem(['src/a.ts'], setStagedFile);
    expect(doneItem.isCommitted).toBe(false);
});
test('writeStateFileAndExit sets isCommitted to true for an item with no files', async () => {
    // an item with no files is committed, and git does not run
    const { doneItem, fake } = await getWrittenDoneItem([], setNoGitChanges);
    expect(doneItem.isCommitted).toBe(true);
    expect(countGitRuns(fake)).toBe(0);
});
test('writeStateFileAndExit sets isCommitted to false and adds an error for an item with no files key', async () => {
    // an item with no files key gets false and an error, and git does not run
    resetIdleState();
    const reply = JSON.stringify({ ...getStateObject(), done: [{ item: 'the work', isCommitted: true }] });
    const { fake, engine } = createFakeEngine(getStateMessages(reply));
    await writeStateFileAndExit(engine, false);
    const doneItem = JSON.parse(fake.written[1]?.text ?? '').done[0];
    expect(doneItem.isCommitted).toBe(false);
    expect(doneItem.error).toBe('no files in state reply from agent');
    expect(countGitRuns(fake)).toBe(0);
});
test('writeStateFileAndExit adds no error for an item with an empty files list', async () => {
    // an item with an empty files list gets no error key
    const { doneItem } = await getWrittenDoneItem([], setNoGitChanges);
    expect('error' in doneItem).toBe(false);
});
test('writeStateFileAndExit sets isCommitted to false and adds an error for a file outside a git repository', async () => {
    // git says the file is outside any repository: the written file says false and has an error
    function setOutsideRepoFile(fake: ReturnType<typeof createFakeEngine>['fake']) {
        fake.existingPaths.push('/outside');
        fake.gitOutsideRepoPaths.push('/outside/plan.md');
    }
    const { doneItem } = await getWrittenDoneItem(['/outside/plan.md'], setOutsideRepoFile);
    expect(doneItem.isCommitted).toBe(false);
    expect(doneItem.error).toBe('file is outside a git repository');
});
test('writeStateFileAndExit reads a file inside .git as outside a git repository', async () => {
    // a done item names a file inside ".git"
    function setGitFolder(fake: ReturnType<typeof createFakeEngine>['fake']) {
        fake.existingPaths.push('/work/p/.git');
    }
    const { doneItem } = await getWrittenDoneItem(['.git/config'], setGitFolder);
    expect(doneItem.isCommitted).toBe(false);
    expect(doneItem.error).toBe('file is outside a git repository');
});
test('writeStateFileAndExit reads a folder inside .git as outside a git repository', async () => {
    // a done item names a folder inside ".git"
    function setGitHooksFolder(fake: ReturnType<typeof createFakeEngine>['fake']) {
        fake.existingPaths.push('/work/p/.git', '/work/p/.git/hooks');
    }
    const { doneItem } = await getWrittenDoneItem(['/work/p/.git/hooks/'], setGitHooksFolder);
    expect(doneItem.isCommitted).toBe(false);
    expect(doneItem.error).toBe('file is outside a git repository');
});
