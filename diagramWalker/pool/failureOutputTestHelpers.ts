// test-helpers Builds a job repo and reads the failure output of its test file.
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { createJob, createJobRepo } from "./checkJobTestHelpers.ts";
import { buildFailureFields } from "./printWorkInstructions.ts";

export function readFailureOutput(files: Record<string, string>, fileName: string, timeoutMs?: number): string {
    const repo = createJobRepo(files);
    return buildFailureFields(repo, createJob(repo, fileName, WorkType.FailingTest), timeoutMs).failureOutput;
}

export function buildLongFailingTests(testCount: number): string {
    const tests: string[] = [];
    for (let index = 0; index < testCount; index += 1)
        tests.push(`def test_${index}():\n    print("p" * 500)\n    assert False, "ERROR_${index}_END " + "x" * 600\n`);
    return tests.join("\n\n");
}

export function listLostErrors(output: string, testCount: number): number[] {
    const lost: number[] = [];
    for (let index = 0; index < testCount; index += 1) {
        const isLost = !output.includes(`AssertionError: ERROR_${index}_END`);
        if (isLost)
            lost.push(index);
    }
    return lost;
}
