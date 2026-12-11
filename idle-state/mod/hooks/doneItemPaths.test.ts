import { test, expect } from 'claude-code/testing';
import { createFakeEngine } from './fakeEngineHelpers';
import { getWrittenDoneItem, setNoGitChanges } from './stateWritingTestHelpers';

test('writeStateFileAndExit checks a nested repo file in its own folder', async () => {
    // a file in a nested repo runs git in the file's own folder, so its own repo answers
    const { fake } = await getWrittenDoneItem(['sub/lib/c.ts'], setNoGitChanges);
    expect(fake.argvs).toContainEqual(['git', '-C', '/work/p/sub/lib', 'status', '--porcelain', '--', 'c.ts']);
});
test('writeStateFileAndExit runs git with the file path relative to the git folder', async () => {
    // a file given by full path
    const { fake } = await getWrittenDoneItem(['/work/p/sub/lib/c.ts'], setNoGitChanges);
    // git runs in the file's folder, and the last argument is the path relative to that folder
    expect(fake.argvs).toContainEqual(['git', '-C', '/work/p/sub/lib', 'status', '--porcelain', '--', 'c.ts']);
});
test('writeStateFileAndExit checks a file in a missing folder from the nearest folder that exists', async () => {
    // the file's folder no longer exists: git runs in the nearest folder that exists
    const { fake } = await getWrittenDoneItem(['/work/p/sub/gone/d.ts'], setNoGitChanges);
    expect(fake.argvs).toContainEqual(['git', '-C', '/work/p/sub', 'status', '--porcelain', '--', 'gone/d.ts']);
});
test('writeStateFileAndExit sets isCommitted to false for a changed folder path that ends in a slash', async () => {
    // a folder path that ends in "/" has an untracked file: git runs in that folder
    function setUntrackedFile(fake: ReturnType<typeof createFakeEngine>['fake']) {
    // fake.gitStatusLines['/work/p/sub/lib'] = '?? lib/new.mmd\n';
        fake.gitStatusLines['/work/p/sub/lib/.'] = '?? new.mmd\n';
    }
    const { doneItem, fake } = await getWrittenDoneItem(['sub/lib/'], setUntrackedFile);
    expect(fake.argvs).toContainEqual(['git', '-C', '/work/p/sub/lib', 'status', '--porcelain', '--', '.']);
    expect(doneItem.isCommitted).toBe(false);
});
test('writeStateFileAndExit sets isCommitted to true for a clean folder path that ends in a slash', async () => {
    // a clean committed folder path that ends in "/" is committed
    const { doneItem } = await getWrittenDoneItem(['/work/p/sub/lib/'], setNoGitChanges);
    expect(doneItem.isCommitted).toBe(true);
});
test('writeStateFileAndExit sets isCommitted to false for a repo root folder with an untracked file', async () => {
    // a done item names the repo root folder, and the root has an untracked file
    function setUntrackedRootFile(fake: ReturnType<typeof createFakeEngine>['fake']) {
        fake.existingPaths.push('/work');
        fake.gitStatusLines['/work/p/.'] = '?? new.mmd\n';
    }
    const { doneItem, fake } = await getWrittenDoneItem(['/work/p/'], setUntrackedRootFile);
    // git runs in the root folder itself, not in the folder above it
    expect(fake.argvs).toContainEqual(['git', '-C', '/work/p', 'status', '--porcelain', '--', '.']);
    expect(doneItem.isCommitted).toBe(false);
});
test('writeStateFileAndExit checks a file that exists from its own folder', async () => {
    // a file that exists is not a folder: git runs in the folder that holds it
    function setExistingFile(fake: ReturnType<typeof createFakeEngine>['fake']) {
        fake.existingPaths.push('/work/p/src/a.ts');
        fake.existingFiles.push('/work/p/src/a.ts');
    }
    const { fake } = await getWrittenDoneItem(['src/a.ts'], setExistingFile);
    expect(fake.argvs).toContainEqual(['git', '-C', '/work/p/src', 'status', '--porcelain', '--', 'a.ts']);
});
