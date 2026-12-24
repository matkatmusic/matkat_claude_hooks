import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { getTypeScriptPickFiles } from "../applyCommandsTestHelpers.ts";
import { executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { addOpenJob, buildFilePicksText, buildFunctionPicksText, createNamedFunctionFiles, createReleaseRepo, executeRelease, existsResultFile, isEveryJobReleased,readAttentionEntries, readJobByName, readOtherQueue, readPickFileText, readRefusedPicksFile, readReleasedJob, readResult, readResultOfWalk, setHeldPaths, setJobSentAfterFileChanges, writeRefusedPicksFile } from "./releaseWorkTestHelpers.ts";
import { storeNamePicks } from "./releaseWork.ts";
import { sortDebtIntoQueues } from "./sortDebt.ts";
import { getQueuePath, readJobs, readLines, writeLines } from "./workFiles.ts";

test("test_releaseWork_frees_the_held_files", { timeout: 120000 }, () => {
    // Make a repo with one open job, then release it with no pick.
    const repo = createReleaseRepo();
    executeRelease(repo, ["[]", "[]", "none"]);
    // The job is released, so its held files are free.
    assert.equal(readReleasedJob(repo).isReleased, true);
});

test("test_releaseWork_writes_the_result_file", { timeout: 120000 }, () => {
    // Release a job with no pick.
    const repo = createReleaseRepo();
    executeRelease(repo, ["[]", "", "none"]);
    // The result file names the walk, the work type and the file of the job.
    const result = readResult(repo);
    assert.deepEqual([result.walkName, result.workType, result.filePath], ["walk1", "fileName", join(repo, "a_b.ts")]);
});

test("test_releaseWork_applies_the_name_picks_when_the_reason_is_none", { timeout: 120000 }, () => {
    // Release a fileName job with one function pick.
    const repo = createReleaseRepo();
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    // The function has its new name and the result file holds what the picks changed.
    assert.equal(readPickFileText(repo).includes("export function getUserName()"), true);
    assert.equal((readResult(repo).namePicksResult as { functionChangedFiles: number }).functionChangedFiles > 0, true);
});

test("test_releaseWork_of_a_failed_job_writes_the_reason", { timeout: 120000 }, () => {
    // Release a job with a reason that has two lines.
    const repo = createReleaseRepo();
    executeRelease(repo, ["[]", "[]", "no good name\nfor this file"]);
    // The result file holds the reason as one line.
    assert.equal(readResult(repo).failureReason, "no good name for this file");
});

test("test_releaseWork_of_a_failed_job_puts_it_on_the_needs_attention_list", { timeout: 120000 }, () => {
    // Release a job with a reason.
    const repo = createReleaseRepo();
    executeRelease(repo, ["[]", "[]", "no good name"]);
    // The list holds the file, the work type and the reason of the job line.
    assert.deepEqual(readAttentionEntries(repo), [`${join(repo, "a_b.ts")}\tfileName\tno good name`]);
});

test("test_releaseWork_of_a_failed_job_applies_no_pick", { timeout: 120000 }, () => {
    // Release a job with both picks and a reason.
    const repo = createReleaseRepo();
    executeRelease(repo, [buildFunctionPicksText(repo), buildFilePicksText(repo), "no good name"]);
    // The file has its old name and text.
    assert.equal(readPickFileText(repo), getTypeScriptPickFiles()["a_b.ts"]);
});

test("test_releaseWork_drops_queued_lines_of_a_renamed_file", { timeout: 120000 }, () => {
    // Release a job with a file pick: it renames a_b.ts and its test file.
    const repo = createReleaseRepo();
    executeRelease(repo, ["[]", buildFilePicksText(repo), "none"]);
    // No queued line names a file that is gone.
    const otherQueueText = readOtherQueue(repo).join("\n");
    assert.equal(otherQueueText.includes("a_b."), false);
});

test("test_releaseWork_of_an_unknown_walk_changes_nothing", { timeout: 120000 }, () => {
    // Call the program with a walk that has no job and no pick values.
    const repo = createReleaseRepo();
    executeRelease(repo, [], "walk2");
    // The job stays open and no result file is there.
    assert.equal(readReleasedJob(repo).isReleased, false);
    assert.equal(existsResultFile(repo, "walk2"), false);
});

test("test_releaseWork_keeps_queued_lines_of_files_that_still_exist", { timeout: 120000 }, () => {
    // Release a job with a file pick that renames the held file.
    const repo = createReleaseRepo();
    executeRelease(repo, ["[]", buildFilePicksText(repo), "none"]);
    // The line of the file that was not renamed stays.
    assert.deepEqual(readOtherQueue(repo), [`${join(repo, "importer.ts")}: queued debt`]);
});

test("test_releaseWork_of_a_longFile_job_drops_queued_lines_of_files_it_changed", { timeout: 120000 }, () => {
    // Step 1: a long file job holds importer.ts and was sent after the last change of each file.
    const repo = createReleaseRepo(WorkType.LongFile);
    setJobSentAfterFileChanges(repo);
    setHeldPaths(repo, ["a_b.ts", "importer.ts"]);
    // Step 2: the job moves code out of importer.ts.
    writeFileSync(join(repo, "importer.ts"), "export const moved = 1;\n");
    executeRelease(repo, ["[]", "[]", "none"]);
    // Step 3: the lines of importer.ts are stale and go. The lines of the unchanged files stay.
    assert.deepEqual(readOtherQueue(repo), [`${join(repo, "a_b.ts")}: queued debt`, `${join(repo, "a_b.test.ts")}: queued debt`]);
});

// Picks from a job that takes none were a failure. Now they are left out.
// test("test_releaseWork_of_picks_from_a_longFunction_job_is_a_failure", { timeout: 120000 }, () => {
//     // Release a longFunction job with a function pick and the reason none.
//     const repo = createReleaseRepo(WorkType.LongFunction);
//     executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
//     // No pick is applied and the result holds a reason that names the work type.
//     assert.equal(readPickFileText(repo), getTypeScriptPickFiles()["a_b.ts"]);
//     assert.equal(String(readResult(repo).failureReason).includes("longFunction"), true);
// });

test("test_releaseWork_applies_no_pick_of_a_longFunction_job", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.LongFunction);
    executeRelease(repo, [buildFunctionPicksText(repo), buildFilePicksText(repo), "none"]);
    assert.equal(readPickFileText(repo), getTypeScriptPickFiles()["a_b.ts"]);
});

test("test_releaseWork_of_picks_from_a_longFunction_job_is_no_failure", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.LongFunction);
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    assert.equal(readResult(repo).failureReason, undefined);
    assert.deepEqual(readAttentionEntries(repo), []);
});

test("test_releaseWork_prints_the_picks_it_left_out", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.LongFunction);
    const run = executeDebtCommand("pool/releaseWork.ts", [repo, "walk1", buildFunctionPicksText(repo), "[]", "none"]);
    assert.equal(run.stdout.includes("get_user_name"), true);
});

test("test_releaseWork_prints_nothing_for_a_job_with_no_picks", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.LongFunction);
    const run = executeDebtCommand("pool/releaseWork.ts", [repo, "walk1", "[]", "", "none"]);
    assert.equal(run.stdout, "");
});

test("test_releaseWork_keeps_the_real_reason_of_a_job_that_takes_no_picks", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.LongFunction);
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "cannot split"]);
    assert.equal(readResult(repo).failureReason, "cannot split");
});

test("test_releaseWork_ignores_a_bad_pick_text_of_a_job_that_takes_no_picks", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.LongFunction);
    executeRelease(repo, ["[not json", "[]", "none"]);
    assert.equal(readResult(repo).failureReason, undefined);
});

test("test_releaseWork_of_a_name_job_with_another_open_job_applies_no_pick", { timeout: 120000 }, () => {
    // Release walk1 with a pick while walk2 is open.
    const repo = createReleaseRepo();
    addOpenJob(repo, "walk2");
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    // The file keeps its old text and walk1 is released.
    assert.equal(readPickFileText(repo), getTypeScriptPickFiles()["a_b.ts"]);
    assert.equal(readJobByName(repo, "walk1").isReleased, true);
});

test("test_releaseWork_of_the_last_of_four_jobs_applies_every_stored_pick", { timeout: 120000 }, () => {
    // Make four jobs, each with a pick for its own file.
    const names = ["b_one", "c_two", "d_three"];
    const repo = createReleaseRepo(WorkType.FunctionName, createNamedFunctionFiles(names));
    for (const [index, name] of names.entries())
        addOpenJob(repo, `walk${index + 2}`, `${name}.ts`);
    const buildPicks = (name: string) => JSON.stringify([{ path: join(repo, `${name}.ts`), oldName: `get_${name}`, newName: `getNew${name[0]}`, line: 1 }]);
    // Release them in the order 3, 1, 4, 2.
    executeRelease(repo, [buildPicks("c_two"), "[]", "none"], "walk3");
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"], "walk1");
    executeRelease(repo, [buildPicks("d_three"), "[]", "none"], "walk4");
    executeRelease(repo, [buildPicks("b_one"), "[]", "none"], "walk2");
    // Every function has its new name.
    assert.equal(readPickFileText(repo).includes("getUserName"), true);
    for (const name of names)
        assert.equal(readFileSync(join(repo, `${name}.ts`), "utf8").includes(`getNew${name[0]}`), true);
    assert.equal(isEveryJobReleased(repo), true);
});

test("test_storeNamePicks_gives_the_last_job_to_exactly_one_release", { timeout: 120000 }, () => {
    // Two jobs release at the same moment: each passes the lock one time.
    const repo = createReleaseRepo();
    addOpenJob(repo, "walk2");
    const noPicks = { functionPicks: [], filePicks: [] };
    const answers = [storeNamePicks(repo, "walk1", noPicks), storeNamePicks(repo, "walk2", noPicks)];
    // Only the second one applies, and it stays open until the apply ends.
    assert.deepEqual(answers, [false, true]);
    assert.equal(readJobByName(repo, "walk2").isReleased, false);
});

test("test_releaseWork_of_a_refused_stored_pick_writes_it_in_the_result_file", { timeout: 120000 }, () => {
    // walk1 stores a pick for a file that does not exist. walk2 releases last.
    const repo = createReleaseRepo();
    addOpenJob(repo, "walk2");
    executeRelease(repo, ["[]", JSON.stringify([{ path: join(repo, "gone.ts"), newStem: "goneName" }]), "none"]);
    executeRelease(repo, ["[]", "[]", "none"], "walk2");
    // The result file of walk2 lists the refusal. The attention list stays empty.
    const result = readResultOfWalk(repo, "walk2").namePicksResult as { refusedFileNamePicks: unknown[] };
    assert.equal(result.refusedFileNamePicks.length, 1);
    assert.deepEqual(readAttentionEntries(repo), []);
});

test("test_releaseWork_of_the_last_job_with_queued_lines_applies_no_pick", { timeout: 120000 }, () => {
    // A fileName line is still queued.
    const repo = createReleaseRepo();
    writeLines(getQueuePath(repo, WorkType.FileName), [`${join(repo, "importer.ts")}: bad file name`]);
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    // The pick waits and the job is released.
    assert.equal(readPickFileText(repo), getTypeScriptPickFiles()["a_b.ts"]);
    assert.equal(readReleasedJob(repo).isReleased, true);
});

test("test_sortDebtIntoQueues_clears_stored_picks", { timeout: 120000 }, () => {
    // walk1 stores a pick, then the run stops and the next run sorts the debt.
    const repo = createReleaseRepo();
    addOpenJob(repo, "walk2");
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    sortDebtIntoQueues(repo, { files: {}, total: 0, details: {} }, 250);
    // No job and so no stored pick is left.
    assert.deepEqual(readJobs(repo), []);
});

test("test_releaseWork_of_two_picks_for_one_file_refuses_the_second", { timeout: 120000 }, () => {
    // walk1 picks a name for a_b.ts, walk2 for its test file.
    const repo = createReleaseRepo();
    addOpenJob(repo, "walk2", "a_b.test.ts");
    executeRelease(repo, ["[]", buildFilePicksText(repo), "none"]);
    executeRelease(repo, ["[]", JSON.stringify([{ path: join(repo, "a_b.test.ts"), newStem: "otherName" }]), "none"], "walk2");
    // The first pick renames both files. The second is refused.
    const result = readResultOfWalk(repo, "walk2").namePicksResult as { refusedFileNamePicks: unknown[] };
    assert.equal(existsSync(join(repo, "userName.test.ts")), true);
    assert.equal(result.refusedFileNamePicks.length, 1);
});

test("test_releaseWork_applies_a_function_pick_of_a_file_that_another_stored_pick_renames", { timeout: 120000 }, () => {
    // walk1 stores a file pick, walk2 a function pick for the same file.
    const repo = createReleaseRepo();
    addOpenJob(repo, "walk2");
    executeRelease(repo, ["[]", buildFilePicksText(repo), "none"]);
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"], "walk2");
    // The renamed file has the new function name.
    assert.equal(readFileSync(join(repo, "userName.ts"), "utf8").includes("getUserName"), true);
});

test("test_releaseWork_stores_the_refusal_of_a_function_pick", { timeout: 120000 }, () => {
    // Release a functionName job with a pick of a file that does not exist.
    const repo = createReleaseRepo(WorkType.FunctionName);
    const missingPath = join(repo, "gone.ts");
    executeRelease(repo, [JSON.stringify([{ path: missingPath, oldName: "get_a", newName: "getA", line: 1 }]), "[]", "none"]);
    // The refused picks file holds the refusal under the path of the pick.
    assert.deepEqual(readRefusedPicksFile(repo)[missingPath], [`get_a -> getA: The file ${missingPath} does not exist.`]);
});

test("test_releaseWork_removes_the_stored_refusal_of_a_file_whose_pick_applies", { timeout: 120000 }, () => {
    // The file has a refusal of an earlier round.
    const repo = createReleaseRepo();
    writeRefusedPicksFile(repo, { [join(repo, "a_b.ts")]: ["old refusal"] });
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    // The new pick applied, so the file has no refusal now.
    assert.deepEqual(readRefusedPicksFile(repo), {});
});

test("test_releaseWork_queues_the_lines_of_a_refused_file_pick_for_a_rename_by_hand", { timeout: 120000 }, () => {
    // The new stem is the stem of a file that exists, so the program refuses the rename.
    const repo = createReleaseRepo();
    const filePath = join(repo, "a_b.ts");
    executeRelease(repo, ["[]", JSON.stringify([{ path: filePath, newStem: "importer" }]), "none"]);
    // The queue of the rename by hand holds the line of the job.
    assert.deepEqual(readLines(getQueuePath(repo, WorkType.FileNameByHand)), [`${filePath}: bad file name`]);
});

test("test_releaseWork_of_a_failed_job_lists_it_under_the_type_of_the_job", { timeout: 120000 }, () => {
    // The text of the line gives a different type than the job has.
    const repo = createReleaseRepo(WorkType.FailingTest);
    executeRelease(repo, ["[]", "[]", "cannot repair"]);
    assert.deepEqual(readAttentionEntries(repo), [`${join(repo, "a_b.ts")}\tfailingTest\tcannot repair`]);
});

test("test_releaseWork_of_a_job_sent_again_keeps_only_its_last_picks", { timeout: 120000 }, () => {
    // Two chats release walk1 while walk2 is open.
    const repo = createReleaseRepo();
    addOpenJob(repo, "walk2");
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    // walk1 holds one pick, not two.
    assert.equal(readJobByName(repo, "walk1").namePicks?.functionPicks.length, 1);
});

test("test_releaseWork_drops_queued_lines_of_a_file_that_a_stored_pick_renames", { timeout: 120000 }, () => {
    // walk1 stores a file pick. walk2 releases last with no pick.
    const repo = createReleaseRepo();
    addOpenJob(repo, "walk2", "importer.ts");
    executeRelease(repo, ["[]", buildFilePicksText(repo), "none"]);
    executeRelease(repo, ["[]", "[]", "none"], "walk2");
    // No queued line names a file that is gone.
    assert.deepEqual(readOtherQueue(repo), [`${join(repo, "importer.ts")}: queued debt`]);
});

test("test_releaseWork_of_a_failed_last_job_applies_the_stored_picks", { timeout: 120000 }, () => {
    // walk1 stores a pick. walk2 releases last with a reason.
    const repo = createReleaseRepo();
    addOpenJob(repo, "walk2");
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    executeRelease(repo, ["[]", "[]", "no good name"], "walk2");
    // The stored pick is applied and the result of walk2 keeps the reason.
    assert.equal(readPickFileText(repo).includes("getUserName"), true);
    assert.equal(readResultOfWalk(repo, "walk2").failureReason, "no good name");
});

test("test_releaseWork_of_a_pick_with_a_wrong_shape_throws_and_keeps_the_job_open", { timeout: 120000 }, () => {
    // Release a job with a pick that has no newName, while walk2 is open.
    const repo = createReleaseRepo();
    addOpenJob(repo, "walk2");
    assert.throws(executeRelease.bind(null, repo, [JSON.stringify([{ path: "a_b.ts", oldName: "x" }]), "[]", "none"]));
    // The bad pick is not stored.
    assert.equal(readJobByName(repo, "walk1").isReleased, false);
});

test("test_releaseWork_of_a_longFile_job_keeps_lines_of_a_changed_file_it_does_not_hold", { timeout: 120000 }, () => {
    // Another job changes importer.ts after the send.
    const repo = createReleaseRepo(WorkType.LongFile);
    setJobSentAfterFileChanges(repo);
    writeFileSync(join(repo, "importer.ts"), "export const moved = 1;\n");
    executeRelease(repo, ["[]", "[]", "none"]);
    // All three lines stay.
    assert.equal(readOtherQueue(repo).length, 3);
});

test("test_releaseWork_of_a_longFile_job_keeps_lines_of_an_unheld_file_that_was_written_as_a_new_file", { timeout: 120000 }, () => {
    // Another job's edit tool replaces importer.ts with a new file after the send.
    const repo = createReleaseRepo(WorkType.LongFile);
    setJobSentAfterFileChanges(repo);
    writeFileSync(join(repo, "importer.new"), "export const moved = 1;\n");
    renameSync(join(repo, "importer.new"), join(repo, "importer.ts"));
    executeRelease(repo, ["[]", "[]", "none"]);
    // All three lines stay.
    assert.equal(readOtherQueue(repo).length, 3);
});

test("test_releaseWork_a_second_time_during_the_apply_applies_no_pick", { timeout: 120000 }, () => {
    // walk1 is the job that applies: it is open and holds picks.
    const repo = createReleaseRepo();
    storeNamePicks(repo, "walk1", { functionPicks: [], filePicks: [] });
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    // The second chat changes nothing.
    assert.equal(readPickFileText(repo), getTypeScriptPickFiles()["a_b.ts"]);
    assert.equal(readReleasedJob(repo).isReleased, false);
});

test("test_releaseWork_a_second_time_after_the_apply_applies_no_pick", { timeout: 120000 }, () => {
    // walk1 releases and applies, then a second chat releases it again.
    const repo = createReleaseRepo();
    executeRelease(repo, ["[]", "[]", "none"]);
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    assert.equal(readPickFileText(repo), getTypeScriptPickFiles()["a_b.ts"]);
});
