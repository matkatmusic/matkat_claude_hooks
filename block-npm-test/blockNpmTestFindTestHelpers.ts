// test-helpers
import { findTestRun } from "./blockNpmTestFind.ts";

// The typed words are checked in blockNpmTestFindHelpers.test.ts; these tests compare the rest of the run.
export function findRunWithoutWords(command: string) {
    const run = findTestRun(command);
    if (run === undefined)
        return undefined;
    const { runnerWords, ...runWithoutWords } = run;
    return runWithoutWords;
}
