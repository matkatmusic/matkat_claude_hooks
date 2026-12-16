// test-helpers: a repo with a run state, and test runs for the test phase rules.
import { TestRunKind, type TestRun } from "./recordFailingTests.ts";
import { createEmptyRunState, writeRunState, type RunState } from "./runState.ts";
import { createFolder } from "./skillBodyTestHelper.ts";

export function getAlphaTest(): { file: string; name: string } {
    return { file: "", name: "alpha" };
}

export function getBetaTest(): { file: string; name: string } {
    return { file: "", name: "beta" };
}

export function createRepoWithState(state: Partial<RunState>): string {
    const repo = createFolder();
    writeRunState(repo, { ...createEmptyRunState(), ...state });
    return repo;
}

export function createRun(kind: TestRunKind, failingTests: { file: string; name: string }[]): TestRun {
    return { kind, hasPassed: failingTests.length === 0, failingTests, note: "" };
}
