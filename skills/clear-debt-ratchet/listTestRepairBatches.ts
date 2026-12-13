// Failing tests become repair jobs by test file, in batches where no two jobs share a file.
import { existsSync } from "node:fs";
import { isAbsolute } from "node:path";
import { splitJobsIntoBatches } from "./exportedValueJobs.ts";
import { buildImporterMap } from "./importerMap.ts";

export interface FailingTest {
    file: string;
    name: string;
}

export interface TestRepairJob {
    sourcePath: string;
    testNames: string[];
    fileSet: string[];
}

function validateTestFilePath(file: string): void {
    const isAbsolutePath = isAbsolute(file);
    if (!isAbsolutePath)
        throw new Error(`The test file path is not absolute: ${file}`);
    const isOnDisk = existsSync(file);
    if (!isOnDisk)
        throw new Error(`The test file does not exist: ${file}`);
}

function collectTestNamesByFile(failingTests: FailingTest[]): Map<string, string[]> {
    const namesByFile = new Map<string, string[]>();
    for (const { file, name } of failingTests) {
        validateTestFilePath(file);
        const names = namesByFile.get(file) ?? [];
        names.push(name);
        namesByFile.set(file, names);
    }
    return namesByFile;
}

// The keys of this import map are the direct imports. A file that is not .ts or .py has none.
function createTestRepairJob(file: string, testNames: string[]): TestRepairJob {
    const directImports = [...buildImporterMap([file]).keys()].sort();
    return { sourcePath: file, testNames, fileSet: [file, ...directImports] };
}

export function listTestRepairJobs(failingTests: FailingTest[]): TestRepairJob[] {
    const jobs: TestRepairJob[] = [];
    for (const [file, testNames] of collectTestNamesByFile(failingTests))
        jobs.push(createTestRepairJob(file, testNames));
    return jobs;
}

// Out of use: the test step repairs groups of linked test files now. See listTestRepairGroups.ts.
export function listTestRepairBatches(failingTests: FailingTest[]): TestRepairJob[][] {
    return splitJobsIntoBatches(listTestRepairJobs(failingTests));
}
