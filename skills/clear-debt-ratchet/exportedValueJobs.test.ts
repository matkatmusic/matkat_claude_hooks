// The exported value jobs, and the batches that keep two jobs away from one file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { SourceFacts } from "./sourceFacts.ts";
import type { DebtLog } from "./orderDebtFixes.ts";
import { listExportedValueJobs, splitJobsIntoBatches, type ExportedValueJob } from "./exportedValueJobs.ts";

// The file declares the exported value LIMIT on line 2.
function listJobsForMessageLine(line: number, importerPaths: string[]): ExportedValueJob[] {
    const log: DebtLog = {
        files: { "a.ts": 1 },
        total: 1,
        details: { "a.ts": { eslintLines: [line], eslintMessages: [{ line, column: 1, message: "debt" }], longCommentLines: [], lineCount: 9, missingTest: false } },
    };
    const facts: SourceFacts = { exportedNames: [], untestable: [], hasBlockedInitializer: false, exportedValues: [{ name: "LIMIT", firstLine: 2, lastLine: 2 }] };
    return listExportedValueJobs("/repo", log, new Map([["/repo/a.ts", facts]]), new Map([["/repo/a.ts", new Set(importerPaths)]]));
}

function createJob(sourcePath: string, importerPaths: string[]): ExportedValueJob {
    return { sourcePath, valueNames: ["LIMIT"], messages: [], fileSet: [sourcePath, ...importerPaths] };
}

function assertFlaggedExportedValueGivesOneJob(): void {
    // The message sits on the line of the exported value.
    const jobs = listJobsForMessageLine(2, []);
    // One job holds the file, the value name and the message.
    assert.deepEqual(jobs, [{ sourcePath: "/repo/a.ts", valueNames: ["LIMIT"], messages: [{ line: 2, column: 1, message: "debt" }], fileSet: ["/repo/a.ts"] }]);
}

function assertOnlyLocalDebtGivesNoJob(): void {
    // The message sits on a line with no exported value.
    const jobs = listJobsForMessageLine(5, []);
    // No job exists.
    assert.deepEqual(jobs, []);
}

function assertFileSetHoldsSourceAndEachImporter(): void {
    // Two files import the source file, given out of order.
    const jobs = listJobsForMessageLine(2, ["/repo/c.ts", "/repo/0.ts"]);
    // The source is first, then the importers in path order.
    assert.deepEqual(jobs[0].fileSet, ["/repo/a.ts", "/repo/0.ts", "/repo/c.ts"]);
}

function assertSharedImporterGivesTwoBatches(): void {
    // Both jobs edit shared.ts.
    const first = createJob("/a.ts", ["/shared.ts"]);
    const second = createJob("/b.ts", ["/shared.ts"]);
    // Each job gets its own batch, in path order.
    assert.deepEqual(splitJobsIntoBatches([second, first]), [[first], [second]]);
}

function assertSeparateFilesGiveOneBatch(): void {
    // No file is in both jobs.
    const first = createJob("/a.ts", ["/c.ts"]);
    const second = createJob("/b.ts", ["/d.ts"]);
    // One batch holds both jobs.
    assert.deepEqual(splitJobsIntoBatches([first, second]), [[first, second]]);
}

function assertEveryJobIsInOneBatch(): void {
    // The source of one job is an importer of another job, and one job is separate.
    const jobs = [createJob("/a.ts", []), createJob("/b.ts", ["/a.ts"]), createJob("/c.ts", [])];
    const batches = splitJobsIntoBatches(jobs);
    // The larger file set comes first, and each job shows one time.
    assert.deepEqual(batches, [[jobs[1], jobs[2]], [jobs[0]]]);
}

function assertNoJobsGiveNoBatches(): void {
    // The list of jobs is empty.
    const batches = splitJobsIntoBatches([]);
    // No batch exists.
    assert.deepEqual(batches, []);
}

function main(): void {
    test("test_file_with_flagged_exported_value_gives_one_job", assertFlaggedExportedValueGivesOneJob);
    test("test_file_with_only_local_debt_gives_no_job", assertOnlyLocalDebtGivesNoJob);
    test("test_job_file_set_holds_source_and_each_importer", assertFileSetHoldsSourceAndEachImporter);
    test("test_jobs_with_a_shared_importer_go_to_different_batches", assertSharedImporterGivesTwoBatches);
    test("test_jobs_with_separate_files_share_one_batch", assertSeparateFilesGiveOneBatch);
    test("test_every_job_is_in_exactly_one_batch", assertEveryJobIsInOneBatch);
    test("test_no_jobs_give_no_batches", assertNoJobsGiveNoBatches);
}

if (import.meta.main) {
    main();
}
