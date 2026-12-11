// test-helpers
// The failing tests and the record answer of the test step, for the loop workflow tests.
import type { FailingTest, TestRepairJob } from "./listTestRepairBatches.ts";
import type { TestRepairChunk } from "./listTestRepairGroups.ts";

// One failing test as the test-run agent reports it, in the file name.test.ts of /repo.
export function createFailingTest(name: string): FailingTest {
    return { file: `/repo/${name}.test.ts`, name };
}

// One test repair job: a test file with one failing test, and the files that it shares.
export function createTestJob(name: string, ...sharedFiles: string[]): TestRepairJob {
    const sourcePath = `/repo/${name}.test.ts`;
    return { sourcePath, testNames: [name], fileSet: [sourcePath, ...sharedFiles] };
}

// One chunk: the test files of the jobs, with the union of their file lists.
export function createTestChunk(...jobs: TestRepairJob[]): TestRepairChunk {
    const fileSet = new Set<string>();
    for (const job of jobs) {
        for (const file of job.fileSet)
            fileSet.add(file);
    }
    return { jobs, fileSet: [...fileSet] };
}

// The answer of the record program: the chunks of one group run one after the other.
export function createRecordFromGroups(isSameAsLastRun: boolean, groups: TestRepairChunk[][]): Record<string, unknown> {
    const failingTests: string[] = [];
    for (const group of groups) {
        for (const chunk of group) {
            for (const job of chunk.jobs)
                failingTests.push(...job.testNames);
        }
    }
    return { isSameAsLastRun, failingTests, groups };
}

// Each argument is one group of jobs, and each job is a chunk of one test file.
export function createRecord(isSameAsLastRun: boolean, ...jobGroups: TestRepairJob[][]): Record<string, unknown> {
    const groups: TestRepairChunk[][] = [];
    for (const jobGroup of jobGroups) {
        const chunks: TestRepairChunk[] = [];
        for (const job of jobGroup)
            chunks.push(createTestChunk(job));
        groups.push(chunks);
    }
    return createRecordFromGroups(isSameAsLastRun, groups);
}
