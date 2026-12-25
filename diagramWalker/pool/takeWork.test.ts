import { test } from "bun:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { readFolderTexts } from "./printWorkInstructionsTestHelpers.ts";
import { popNextWork, selectNextWork } from "./takeWork.ts";
import { addDebtLine, addEditList, addRepoFile, createQueuedRepo, popNextWorkInTwoProcesses, printJobOfWalk, readAllQueuedLines, markJobOfWalkReleased, assertLongFileJobsReachEachHelper } from "./takeWorkTestHelpers.ts";
import { getPoolFolder, getQueuePath, readJobs, writeLines } from "./workFiles.ts";
// The pool takes one type at a time, so no type comes before another.
// test("test_popNextWork_takes_fileName_before_longFunction", () => {
//     const queued = createQueuedRepo();
//     // Step 1: queue a long function of a.ts and a file name of b.ts.
//     addDebtLine(queued, WorkType.LongFunction, queued.aPath);
//     addDebtLine(queued, WorkType.FileName, queued.bPath);
//     // Step 2: the file name comes first.
//     assert.equal(popNextWork(queued.repo, "walk1", "chat1")?.filePath, queued.bPath);
// });

test("test_popNextWork_takes_only_a_job_of_the_given_type", () => {
    const queued = createQueuedRepo();
    // Step 1: queue a file name of a.ts and a long function of b.ts.
    addDebtLine(queued, WorkType.FileName, queued.aPath);
    addDebtLine(queued, WorkType.LongFunction, queued.bPath);
    // Step 2: the long function step takes b.ts.
    assert.equal(popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction)?.filePath, queued.bPath);
});

test("test_popNextWork_gives_one_failingTest_job_at_a_time", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.FailingTest, queued.aPath);
    addDebtLine(queued, WorkType.FailingTest, queued.bPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.FailingTest);
    // Step 1: the second file waits for the open job.
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.FailingTest), undefined);
});

test("test_popNextWork_holds_the_importers_of_a_topLevelFileDebt_file", () => {
    const queued = createQueuedRepo();
    const sourcePath = addRepoFile(queued, "big.ts", "export const one = 1;\n");
    const importerPath = addRepoFile(queued, "use.ts", 'import { one } from "./big.ts";\n');
    addDebtLine(queued, WorkType.TopLevelFileDebt, sourcePath);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.TopLevelFileDebt)?.heldPaths, [sourcePath, importerPath]);
});

test("test_popNextWork_holds_the_importers_of_a_file_that_is_renamed_by_hand", () => {
    const queued = createQueuedRepo();
    const sourcePath = addRepoFile(queued, "big.ts", "export const one = 1;\n");
    const importerPath = addRepoFile(queued, "use.ts", 'import { one } from "./big.ts";\n');
    addDebtLine(queued, WorkType.FileNameByHand, sourcePath);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.FileNameByHand)?.heldPaths, [sourcePath, importerPath]);
});

test("test_popNextWork_gives_the_same_job_for_the_same_walk_name", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.LongFunction, queued.aPath);
    const bLine = addDebtLine(queued, WorkType.LongFunction, queued.bPath);
    // Step 1: ask two times with one walk name.
    const firstJob = popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction), firstJob);
    // Step 2: one job is stored and b.ts stays queued.
    assert.equal(readJobs(queued.repo).length, 1);
    assert.deepEqual(readAllQueuedLines(queued), [bLine]);
    // Step 3: the command line prints the lines and the type of that job.
    assert.equal(printJobOfWalk(queued, []), `${queued.aPath}: longFunction debt\n`);
    assert.equal(printJobOfWalk(queued, ["--type"]), "longFunction\n");
});

test("test_popNextWork_gives_no_job_for_a_held_file", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.LongFunction, queued.aPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction);
    // Step 1: a.ts is held, so a new line of a.ts gives no job.
    addDebtLine(queued, WorkType.Other, queued.aPath);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.Other), undefined);
    // Step 2: b.ts may edit a.ts, so b.ts gives no job too.
    addEditList(queued, "b.md", ["a.ts"]);
    addDebtLine(queued, WorkType.Other, queued.bPath);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.Other), undefined);
});

test("test_popNextWork_gives_no_second_job_while_a_name_job_is_open", () => {
    const queued = createQueuedRepo();
    // Step 1: a function name job of a.ts is open.
    addDebtLine(queued, WorkType.FunctionName, queued.aPath);
    addDebtLine(queued, WorkType.LongFunction, queued.bPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.FunctionName);
    // Step 2: b.ts gets no job.
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFunction), undefined);
});

test("test_popNextWork_gives_no_name_job_while_another_job_is_open", () => {
    const queued = createQueuedRepo();
    // Step 1: a long function job of a.ts is open.
    addDebtLine(queued, WorkType.LongFunction, queued.aPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction);
    // Step 2: the file name of b.ts waits.
    addDebtLine(queued, WorkType.FileName, queued.bPath);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.FileName), undefined);
});

test("test_popNextWork_gives_four_functionName_jobs_at_once", () => {
    const queued = createQueuedRepo();
    const names = ["a.ts", "b.ts", "c.ts", "d.ts"];
    for (const name of names)
        addDebtLine(queued, WorkType.FunctionName, `${queued.repo}/${name}`);
    // Step 1: each of four walks gets a job.
    for (const name of names)
        assert.equal(popNextWork(queued.repo, `walk-${name}`, "chat", WorkType.FunctionName)?.filePath, `${queued.repo}/${name}`);
});

test("test_popNextWork_gives_two_fileName_jobs_at_once", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.FileName, queued.aPath);
    addDebtLine(queued, WorkType.FileName, queued.bPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.FileName);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.FileName)?.filePath, queued.bPath);
});

test("test_popNextWork_gives_no_longFile_job_while_a_functionName_job_is_open", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.FunctionName, queued.aPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.FunctionName);
    // Step 1: another type waits too.
    addDebtLine(queued, WorkType.LongFile, queued.bPath);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFile), undefined);
});

test("test_popNextWork_gives_no_fileName_job_while_a_functionName_job_is_open", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.FunctionName, queued.aPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.FunctionName);
    addDebtLine(queued, WorkType.FileName, queued.bPath);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.FileName), undefined);
});

// test("test_popNextWork_takes_longFile_before_functionName", () => {
//     const queued = createQueuedRepo();
//     addDebtLine(queued, WorkType.FunctionName, queued.aPath);
//     addDebtLine(queued, WorkType.LongFile, queued.bPath);
//     assert.equal(popNextWork(queued.repo, "walk1", "chat1")?.filePath, queued.bPath);
// });

test("test_popNextWork_holds_the_test_file_of_a_fileName_job", () => {
    const queued = createQueuedRepo();
    const testPath = addRepoFile(queued, "a.test.ts", "");
    addDebtLine(queued, WorkType.FileName, queued.aPath);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.FileName)?.heldPaths, [queued.aPath, testPath]);
});

test("test_popNextWork_gives_no_second_job_for_the_test_file_after_the_release", () => {
    const queued = createQueuedRepo();
    const testPath = addRepoFile(queued, "a.test.ts", "");
    addDebtLine(queued, WorkType.FileName, queued.aPath);
    addDebtLine(queued, WorkType.FileName, testPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.FileName);
    // Step 1: the released job holds nothing, but one pick renames the two files.
    markJobOfWalkReleased(queued, "walk1");
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.FileName), undefined);
});

test("test_popNextWork_holds_the_test_file_and_the_importers_of_a_long_file", () => {
    const queued = createQueuedRepo();
    const longPath = addRepoFile(queued, "big.ts", "export const one = 1;\n");
    const testPath = addRepoFile(queued, "big.test.ts", "");
    const importerPath = addRepoFile(queued, "use.ts", 'import { one } from "./big.ts";\n');
    addDebtLine(queued, WorkType.LongFile, longPath);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFile)?.heldPaths, [longPath, testPath, importerPath]);
});

test("test_popNextWork_holds_only_a_long_file_that_has_no_importer", () => {
    const queued = createQueuedRepo();
    const longPath = addRepoFile(queued, "big.ts", "export const one = 1;\n");
    addDebtLine(queued, WorkType.LongFile, longPath);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFile)?.heldPaths, [longPath]);
});

test("test_popNextWork_makes_a_long_file_with_a_shared_importer_wait", () => {
    const queued = createQueuedRepo();
    const onePath = addRepoFile(queued, "one.ts", "export const one = 1;\n");
    const twoPath = addRepoFile(queued, "two.ts", "export const two = 2;\n");
    addRepoFile(queued, "use.ts", 'import { one } from "./one.ts";\nimport { two } from "./two.ts";\n');
    addDebtLine(queued, WorkType.LongFile, onePath);
    addDebtLine(queued, WorkType.LongFile, twoPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFile);
    // Step 1: only blocked work is left, so no job starts.
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFile), undefined);
});

test("test_popNextWork_gives_two_long_file_jobs_with_no_shared_file", () => {
    const queued = createQueuedRepo();
    const onePath = addRepoFile(queued, "one.ts", "export const one = 1;\n");
    const twoPath = addRepoFile(queued, "two.ts", "export const two = 2;\n");
    addDebtLine(queued, WorkType.LongFile, onePath);
    addDebtLine(queued, WorkType.LongFile, twoPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFile);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFile)?.filePath, twoPath);
});

test("test_popNextWork_makes_a_long_file_wait_for_the_job_of_its_importer", () => {
    const queued = createQueuedRepo();
    const longPath = addRepoFile(queued, "big.ts", "export const one = 1;\n");
    const importerPath = addRepoFile(queued, "use.ts", 'import { one } from "./big.ts";\n');
    addDebtLine(queued, WorkType.LongFunction, importerPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction);
    addDebtLine(queued, WorkType.LongFile, longPath);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFile), undefined);
});

test("test_popNextWork_holds_the_importers_of_a_long_file_in_a_folder_with_a_space", () => {
    const queued = createQueuedRepo();
    const longPath = addRepoFile(queued, "my folder/big file.ts", "export const one = 1;\n");
    const importerPath = addRepoFile(queued, "my folder/use.ts", 'import { one } from "./big file.ts";\n');
    addDebtLine(queued, WorkType.LongFile, longPath);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFile)?.heldPaths, [longPath, importerPath]);
});

test("test_popNextWork_holds_the_importers_of_a_long_python_file", () => {
    const queued = createQueuedRepo();
    const longPath = addRepoFile(queued, "big.py", "one = 1\n");
    const importerPath = addRepoFile(queued, "use.py", "from big import one\n");
    addDebtLine(queued, WorkType.LongFile, longPath);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFile)?.heldPaths, [longPath, importerPath]);
});

test("test_popNextWork_skips_a_python_importer_that_does_not_parse", () => {
    const queued = createQueuedRepo();
    const longPath = addRepoFile(queued, "big.py", "one = 1\n");
    addRepoFile(queued, "half.py", "from big import (\n");
    addDebtLine(queued, WorkType.LongFile, longPath);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFile)?.heldPaths, [longPath]);
});

test("test_popNextWork_gives_no_functionName_job_while_a_longFunction_job_is_open", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.LongFunction, queued.aPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction);
    addDebtLine(queued, WorkType.FunctionName, queued.bPath);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.FunctionName), undefined);
});

test("test_popNextWork_gives_no_functionName_job_while_a_fileName_job_is_open", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.FileName, queued.aPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.FileName);
    addDebtLine(queued, WorkType.FunctionName, queued.bPath);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.FunctionName), undefined);
});

test("test_popNextWork_starts_the_waiting_type_after_the_name_job_ends", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.LongFunction, queued.aPath);
    addDebtLine(queued, WorkType.FunctionName, queued.bPath);
    // Step 1: the open name job makes the other type wait.
    assert.equal(popNextWork(queued.repo, "walk1", "chat1", WorkType.FunctionName)?.filePath, queued.bPath);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFunction), undefined);
    // Step 2: the other type starts after the open job ends.
    markJobOfWalkReleased(queued, "walk1");
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFunction)?.filePath, queued.aPath);
});

// Replaced by the three phases: renames, then splits, then all other debt.
// test("test_popNextWork_starts_longFunction_while_a_longFile_job_keeps_functionName_waiting", () => {
//     const queued = createQueuedRepo();
//     addDebtLine(queued, WorkType.LongFile, queued.aPath);
//     popNextWork(queued.repo, "walk1", "chat1");
//     addDebtLine(queued, WorkType.FunctionName, queued.bPath);
//     const cPath = `${queued.repo}/c.ts`;
//     addDebtLine(queued, WorkType.LongFunction, cPath);
//     assert.equal(popNextWork(queued.repo, "walk2", "chat2")?.filePath, cPath);
// });

// The diagram now holds the order of the types, so the pool has no phases.
// test("test_popNextWork_gives_no_longFunction_job_while_a_longFile_job_is_open", () => {
//     const queued = createQueuedRepo();
//     addDebtLine(queued, WorkType.LongFile, queued.aPath);
//     popNextWork(queued.repo, "walk1", "chat1");
//     addDebtLine(queued, WorkType.LongFunction, queued.bPath);
//     assert.equal(popNextWork(queued.repo, "walk2", "chat2"), undefined);
// });
//
// test("test_popNextWork_gives_no_longFunction_job_while_a_held_longFile_line_is_queued", () => {
//     const queued = createQueuedRepo();
//     const longPath = addRepoFile(queued, "big.ts", "export const one = 1;\n");
//     const importerPath = addRepoFile(queued, "use.ts", 'import { one } from "./big.ts";\n');
//     addDebtLine(queued, WorkType.LongFunction, importerPath);
//     popNextWork(queued.repo, "walk1", "chat1");
//     // Step 1: the long file waits for the job of its importer.
//     addDebtLine(queued, WorkType.LongFile, longPath);
//     addDebtLine(queued, WorkType.LongFunction, queued.bPath);
//     assert.equal(popNextWork(queued.repo, "walk2", "chat2"), undefined);
// });

test("test_popNextWork_gives_no_longFile_job_while_a_fileName_job_is_open", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.FileName, queued.aPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.FileName);
    addDebtLine(queued, WorkType.LongFile, queued.bPath);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFile), undefined);
});

// test("test_popNextWork_gives_no_longFile_job_while_a_fileName_line_is_queued", () => {
//     const queued = createQueuedRepo();
//     addDebtLine(queued, WorkType.LongFunction, queued.aPath);
//     popNextWork(queued.repo, "walk1", "chat1");
//     // Step 1: the file name waits for the open job, so the long file waits too.
//     addDebtLine(queued, WorkType.FileName, queued.bPath);
//     addDebtLine(queued, WorkType.LongFile, `${queued.repo}/c.ts`);
//     assert.equal(popNextWork(queued.repo, "walk2", "chat2"), undefined);
// });
//
// test("test_popNextWork_starts_phase_three_jobs_after_the_last_longFile_release", () => {
//     const queued = createQueuedRepo();
//     addDebtLine(queued, WorkType.LongFile, queued.aPath);
//     popNextWork(queued.repo, "walk1", "chat1");
//     for (const name of ["c.ts", "d.ts", "e.ts", "f.ts"])
//         addDebtLine(queued, WorkType.LongFunction, `${queued.repo}/${name}`);
//     markJobOfWalkReleased(queued, "walk1");
//     // Step 1: each of four free helpers gets a job.
//     for (const walk of [2, 3, 4, 5])
//         assert.notEqual(popNextWork(queued.repo, `walk${walk}`, "chat"), undefined);
// });
//
// test("test_popNextWork_starts_a_phase_three_line_at_once_with_no_earlier_work", () => {
//     const queued = createQueuedRepo();
//     addDebtLine(queued, WorkType.Other, queued.aPath);
//     assert.equal(popNextWork(queued.repo, "walk1", "chat1")?.filePath, queued.aPath);
// });

test("test_popNextWork_gives_4_long_file_jobs_to_4_helpers", () => {
    assertLongFileJobsReachEachHelper(4);
});

test("test_popNextWork_gives_6_long_file_jobs_to_6_helpers", () => {
    assertLongFileJobsReachEachHelper(6);
});

// The step of each later type needs the lines that are left.
// test("test_popNextWork_takes_all_queued_lines_of_the_file", () => {
//     const queued = createQueuedRepo();
//     addDebtLine(queued, WorkType.FunctionName, queued.aPath);
//     addDebtLine(queued, WorkType.Other, queued.aPath);
//     const bLine = addDebtLine(queued, WorkType.Other, queued.bPath);
//     // Step 1: take the job of a.ts.
//     popNextWork(queued.repo, "walk1", "chat1", WorkType.FunctionName);
//     // Step 2: only the line of b.ts stays.
//     assert.deepEqual(readAllQueuedLines(queued), [bLine]);
// });

test("test_popNextWork_keeps_the_queued_lines_of_other_types_of_the_file", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.FunctionName, queued.aPath);
    const otherLine = addDebtLine(queued, WorkType.Other, queued.aPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.FunctionName);
    assert.deepEqual(readAllQueuedLines(queued), [otherLine]);
});

test("test_popNextWork_gives_one_job_for_each_of_five_types_of_one_file", () => {
    const queued = createQueuedRepo();
    const types = [WorkType.FunctionName, WorkType.LongFunction, WorkType.CodeShape, WorkType.TestDebt, WorkType.Other];
    const lines: string[] = [];
    for (const type of types)
        lines.push(addDebtLine(queued, type, queued.aPath));
    // Step 1: each type gives its own line after the job before it ends.
    for (const [index, type] of types.entries()) {
        assert.deepEqual(popNextWork(queued.repo, `walk${index}`, "chat", type)?.lines, [lines[index]]);
        markJobOfWalkReleased(queued, `walk${index}`);
    }
});

test("test_popNextWork_holds_each_file_of_the_prompt_edit_list", () => {
    const queued = createQueuedRepo();
    addEditList(queued, "a.md", ["a.ts", "c.ts"]);
    addDebtLine(queued, WorkType.Other, queued.aPath);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.Other)?.heldPaths, [queued.aPath, `${queued.repo}/c.ts`]);
});

test("test_popNextWork_holds_only_the_file_when_it_has_no_prompt", () => {
    const queued = createQueuedRepo();
    // A file-name log writes no prompt for a long file, here c.ts.
    addDebtLine(queued, WorkType.FileName, `${queued.repo}/c.ts`);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.FileName)?.heldPaths, [`${queued.repo}/c.ts`]);
});

test("test_popNextWork_gives_nothing_for_empty_queues", () => {
    const queued = createQueuedRepo();
    // Step 1: no job comes and no job is stored.
    assert.equal(popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction), undefined);
    assert.deepEqual(readJobs(queued.repo), []);
    // Step 2: the command line prints nothing.
    assert.equal(printJobOfWalk(queued, []), "");
});

test("test_popNextWork_gives_two_jobs_to_two_processes_for_two_files", async () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.LongFunction, queued.aPath);
    addDebtLine(queued, WorkType.LongFunction, queued.bPath);
    // Step 1: two processes ask while the lock is held. Neither stores a job.
    assert.equal(await popNextWorkInTwoProcesses(queued), 0);
    // Step 2: after the lock is free, one job is stored for each file.
    const [firstJob, secondJob] = readJobs(queued.repo);
    assert.deepEqual([firstJob.filePath, secondJob.filePath].sort(), [queued.aPath, queued.bPath]);
});

test("test_selectNextWork_stores_nothing", () => {
    const queued = createQueuedRepo();
    addDebtLine(queued, WorkType.Other, queued.aPath);
    // Step 1: read the pool files before the choice.
    const textsBefore = readFolderTexts(getPoolFolder(queued.repo));
    // Step 2: the choice is a.ts and the pool files do not change.
    assert.equal(selectNextWork(queued.repo, WorkType.Other)?.filePath, queued.aPath);
    assert.deepEqual(readFolderTexts(getPoolFolder(queued.repo)), textsBefore);
});

test("test_popNextWork_gives_a_non_exclusive_job_no_line_of_an_exclusive_type", () => {
    const queued = createQueuedRepo();
    // Step 1: a job of b.ts is open, so no exclusive job can start.
    addDebtLine(queued, WorkType.LongFunction, queued.bPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction);
    // Step 2: queue one exclusive type and two other types of a.ts.
    addDebtLine(queued, WorkType.FunctionName, queued.aPath);
    const longLine = addDebtLine(queued, WorkType.LongFunction, queued.aPath);
    addDebtLine(queued, WorkType.Other, queued.aPath);
    // // Step 3: the job has the two other lines only.
    // assert.deepEqual(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFunction)?.lines, [longLine, otherLine]);
    // // Step 4: the function name line is dropped.
    // assert.deepEqual(readAllQueuedLines(queued), []);
    // Step 3: the job has the line of its own type only.
    assert.deepEqual(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFunction)?.lines, [longLine]);
});

test("test_popNextWork_drops_a_missing_test_line_when_the_test_file_exists_now", () => {
    const queued = createQueuedRepo();
    const sourcePath = addRepoFile(queued, "made.py", "def getOne():\n    return 1\n");
    writeLines(getQueuePath(queued.repo, WorkType.TestDebt), [`${sourcePath}: missing test`]);
    addRepoFile(queued, "test_made.py", "");
    assert.equal(popNextWork(queued.repo, "walk1", "chat1", WorkType.TestDebt), undefined);
    assert.deepEqual(readAllQueuedLines(queued), []);
});

test("test_the_job_of_a_source_file_takes_the_lines_of_its_listed_test_file", () => {
    const queued = createQueuedRepo();
    addEditList(queued, "a.md", ["a.ts", "a.test.ts"]);
    // The test file line comes first in the queue.
    const testLine = addDebtLine(queued, WorkType.LongFunction, join(queued.repo, "a.test.ts"));
    const sourceLine = addDebtLine(queued, WorkType.LongFunction, queued.aPath);
    const job = popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction);
    assert.equal(job?.filePath, queued.aPath);
    assert.deepEqual(job?.lines, [sourceLine, testLine]);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFunction), undefined);
    assert.deepEqual(readAllQueuedLines(queued), []);
});

test("test_a_test_file_line_of_another_type_stays_queued_for_that_type", () => {
    const queued = createQueuedRepo();
    addEditList(queued, "a.md", ["a.ts", "a.test.ts"]);
    const testLine = addDebtLine(queued, WorkType.Other, join(queued.repo, "a.test.ts"));
    const sourceLine = addDebtLine(queued, WorkType.LongFunction, queued.aPath);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction)?.lines, [sourceLine]);
    assert.deepEqual(readAllQueuedLines(queued), [testLine]);
});

test("test_a_test_file_line_gets_no_job_while_an_open_job_holds_its_source_file", () => {
    const queued = createQueuedRepo();
    addEditList(queued, "a.md", ["a.ts", "a.test.ts"]);
    addDebtLine(queued, WorkType.LongFunction, queued.aPath);
    popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction);
    addDebtLine(queued, WorkType.LongFunction, join(queued.repo, "a.test.ts"));
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFunction), undefined);
});

test("test_a_helper_file_of_two_sources_goes_to_the_first_job_and_the_second_waits", () => {
    const queued = createQueuedRepo();
    const helperPath = addRepoFile(queued, "aTestHelpers.ts", "// test-helpers\n");
    addEditList(queued, "a.md", ["a.ts", "aTestHelpers.ts"]);
    addEditList(queued, "b.md", ["b.ts", "aTestHelpers.ts"]);
    const firstLine = addDebtLine(queued, WorkType.LongFunction, queued.aPath);
    const secondLine = addDebtLine(queued, WorkType.LongFunction, queued.bPath);
    const helperLine = addDebtLine(queued, WorkType.LongFunction, helperPath);
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFunction)?.lines, [firstLine, helperLine]);
    assert.equal(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFunction), undefined);
    markJobOfWalkReleased(queued, "walk1");
    assert.deepEqual(popNextWork(queued.repo, "walk2", "chat2", WorkType.LongFunction)?.lines, [secondLine]);
});

test("test_a_test_file_keeps_its_own_name_pick_job", () => {
    const queued = createQueuedRepo();
    const testPath = join(queued.repo, "a.test.ts");
    addEditList(queued, "a.md", ["a.ts", "a.test.ts"]);
    const testLine = addDebtLine(queued, WorkType.FunctionName, testPath);
    const sourceLine = addDebtLine(queued, WorkType.FunctionName, queued.aPath);
    // The facts of a name job come from its file, so the test file's job has the test file.
    const testJob = popNextWork(queued.repo, "walk1", "chat1", WorkType.FunctionName);
    assert.equal(testJob?.filePath, testPath);
    assert.deepEqual(testJob?.lines, [testLine]);
    // The source job waits: its prompt lists the held test file.
    markJobOfWalkReleased(queued, "walk1");
    assert.deepEqual(popNextWork(queued.repo, "walk2", "chat2", WorkType.FunctionName)?.lines, [sourceLine]);
});

test("test_popNextWork_gives_an_exclusive_job_only_its_type", () => {
    const queued = createQueuedRepo();
    const longFileLine = addDebtLine(queued, WorkType.LongFile, queued.aPath);
    const otherLine = addDebtLine(queued, WorkType.Other, queued.aPath);
    // Step 1: the job has only the long file line.
    assert.deepEqual(popNextWork(queued.repo, "walk1", "chat1", WorkType.LongFile)?.lines, [longFileLine]);
    // // Step 2: the other line is dropped.
    // assert.deepEqual(readAllQueuedLines(queued), []);
    // Step 2: the other line stays queued.
    assert.deepEqual(readAllQueuedLines(queued), [otherLine]);
});
