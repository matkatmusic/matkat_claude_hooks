// test-helpers
import type { createFakeEngine } from './fakeEngineHelpers';

export function countGitRuns(fake: ReturnType<typeof createFakeEngine>['fake']) {
    let gitRuns = 0;
    for (const argv of fake.argvs) {
        const isGitRun = argv[0] === 'git';
        if (isGitRun)
            gitRuns++;
    }
    return gitRuns;
}
