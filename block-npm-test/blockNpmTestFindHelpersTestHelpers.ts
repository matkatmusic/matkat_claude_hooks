// test-helpers
import { splitSimpleCommands } from "../shared/blockNpmTestSplit.ts";
import { buildTestRun } from "./blockNpmTestFindHelpers.ts";

export function buildRunWithWordsAt(command: string, index: number) {
    return buildTestRun(splitSimpleCommands(command), index);
}

// The typed words are checked in their own test; the other tests compare the rest of the run.
export function buildRunAt(command: string, index: number) {
    const { runnerWords, ...runWithoutWords } = buildRunWithWordsAt(command, index);
    return runWithoutWords;
}
