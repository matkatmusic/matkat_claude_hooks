import { test, expect } from 'claude-code/testing';
import { createFakeEngine } from './fakeEngineHelpers';
import { getNoProcessFoundResult } from './idleStateTestHelpers';

test('fake engine git status follows gitStatusLines', async () => {
    const { fake, engine: $ } = createFakeEngine([]);
    // a path with no status line prints nothing
    expect(await $.process.run(['git', '-C', '/work/p', 'status', '--porcelain', '--', 'a.ts'])).toEqual({ ...getNoProcessFoundResult(), exitCode: 0 });
    // a path with a status line prints that line
    fake.gitStatusLines['/work/p/a.ts'] = ' M a.ts\n';
    expect((await $.process.run(['git', '-C', '/work/p', 'status', '--porcelain', '--', 'a.ts'])).stdout).toBe(' M a.ts\n');
});

test('fake engine process result follows foundPids', async () => {
    const { fake, engine: $ } = createFakeEngine([]);
    expect(await $.process.run(['pgrep', '-f', 'x'])).toEqual(getNoProcessFoundResult());
    fake.foundPids = '7\n';
    expect((await $.process.run(['pgrep', '-f', 'x'])).stdout).toBe('7\n');
    expect((await $.process.run(['python3', '-I'])).exitCode).toBe(0);
    expect(fake.argvs).toHaveLength(3);
});
