/* Turned off: S_TURN_OFF_OLD turned off the code that this file tests.
// A file that the test guard put back keeps its bad name: no rename and no pick agent.
import { test } from "node:test";
import { strict as assert } from "node:assert";
// import { listGroupLines } from "./renameDebtFilesTestHelpers.ts";
import { listNameGroups } from "./renameDebtFilesTestHelpers.ts";
// import { executeStartLap, getLongCommentText, listExistingNames, listLeftNames, renameWithPutBackFiles } from "./putBackFileNamesTestHelpers.ts";
import { executeStartLap, getLongCommentText, renameWithPutBackFiles } from "./putBackFileNamesTestHelpers.ts";
import { getOnlyPutBackNamesReason } from "./startLapLaunch.ts";

// Obsolete: no file is put back now, so the rename program skips no file.
// test("test_a_name_group_of_put_back_files_gets_no_pick_agent", () => {
//     // both files would be fooBar.ts, and both were put back
//     const { repo, run } = renameWithPutBackFiles(["foo_bar.ts", "foo-bar.ts"], ["foo_bar.ts", "foo-bar.ts"]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.deepEqual(listGroupLines(run.stdout), []);
//     assert.deepEqual(listExistingNames(repo), ["foo-bar.ts", "foo_bar.ts"]);
// });

// Obsolete: one put-back file now skips its whole name group.
// test("test_one_put_back_file_of_a_name_group_leaves_the_other_to_the_program", () => {
//     const { repo, run } = renameWithPutBackFiles(["foo_bar.ts", "foo-bar.ts"], ["foo_bar.ts"]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.deepEqual(listGroupLines(run.stdout), []);
//     assert.deepEqual([existsSync(`${repo}/foo_bar.ts`), existsSync(`${repo}/fooBar.ts`)], [true, true]);
// });

// test("test_a_group_of_two_with_one_put_back_file_is_not_renamed", () => {
//     const { repo, run } = renameWithPutBackFiles(["foo_bar.ts", "foo-bar.ts"], ["foo_bar.ts"]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.deepEqual(listGroupLines(run.stdout), []);
//     assert.deepEqual(listExistingNames(repo), ["foo-bar.ts", "foo_bar.ts"]);
//     // each file of the group is left for the user
//     assert.deepEqual(listLeftNames(repo, run.stdout), ["foo-bar.ts", "foo_bar.ts"]);
// });

// test("test_a_group_of_three_with_one_put_back_file_is_not_renamed", () => {
//     const { repo, run } = renameWithPutBackFiles(["foo_bar.ts", "foo-bar.ts", "foo--bar.ts"], ["foo_bar.ts"]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.deepEqual(listLeftNames(repo, run.stdout), ["foo--bar.ts", "foo-bar.ts", "foo_bar.ts"]);
//     assert.deepEqual(listExistingNames(repo), ["foo--bar.ts", "foo-bar.ts", "foo_bar.ts"]);
// });

// test("test_a_put_back_test_file_skips_the_group_of_its_source", () => {
//     const { repo, run } = renameWithPutBackFiles(["foo_bar.ts", "foo_bar.test.ts", "foo-bar.ts"], ["foo_bar.test.ts"]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.deepEqual(listExistingNames(repo), ["foo-bar.ts", "foo_bar.test.ts", "foo_bar.ts"]);
//     assert.deepEqual(listLeftNames(repo, run.stdout), ["foo-bar.ts", "foo_bar.test.ts", "foo_bar.ts"]);
// });

test("test_a_group_with_no_put_back_file_gets_its_pick_agent", () => {
    // the put-back file is not of the group
    const { run } = renameWithPutBackFiles(["foo_bar.ts", "foo-bar.ts", "other_name.ts"], ["other_name.ts"]);
    assert.equal(run.status, 0, run.stderr);
    // assert.equal(listGroupLines(run.stdout).length, 1);
    assert.equal(listNameGroups(run.stdout).length, 1);
});

// test("test_a_put_back_test_file_keeps_its_name_and_the_name_of_its_source", () => {
//     // the two names change together or not at all
//     const { repo, run } = renameWithPutBackFiles(["foo_bar.ts", "foo_bar.test.ts"], ["foo_bar.test.ts"]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.deepEqual(listExistingNames(repo), ["foo_bar.test.ts", "foo_bar.ts"]);
// });

test("test_the_lap_stops_when_only_put_back_files_have_bad_names_and_other_debt_is_left", () => {
    const { run } = executeStartLap(["foo_bar.ts"], ["foo_bar.ts"], { "other.ts": getLongCommentText() });
    assert.equal(run.status, 0, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.deepEqual([report.action, report.reason], ["stop", getOnlyPutBackNamesReason()]);
});

test("test_the_lap_stops_when_only_put_back_files_have_bad_names_and_no_other_debt_is_left", () => {
    // the scan did not check, so the lap cannot say that it is done
    const { run } = executeStartLap(["foo_bar.ts"], ["foo_bar.ts"]);
    assert.equal(run.status, 0, run.stderr);
    const report = JSON.parse(run.stdout);
    assert.deepEqual([report.action, report.reason], ["stop", getOnlyPutBackNamesReason()]);
});

// Obsolete: startLap.ts renames no file now.
// test("test_the_lap_renames_the_other_bad_names_before_it_stops", () => {
//     const { repo, run } = executeStartLap(["foo_bar.ts", "other_name.ts"], ["foo_bar.ts"]);
//     assert.equal(run.status, 0, run.stderr);
//     assert.deepEqual(listExistingNames(repo), ["foo_bar.ts", "otherName.ts"]);
//     assert.equal(JSON.parse(run.stdout).action, "stop");
// });

test("test_the_names_command_stops_for_put_back_names", () => {
    const { run } = executeStartLap(["foo_bar.ts"], ["foo_bar.ts"], {}, ["names"]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(JSON.parse(run.stdout).reason, getOnlyPutBackNamesReason());
});

test("test_the_rest_command_stops_for_put_back_names", () => {
    const { run } = executeStartLap(["foo_bar.ts"], ["foo_bar.ts"], {}, ["rest"]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(JSON.parse(run.stdout).reason, getOnlyPutBackNamesReason());
});

// Obsolete: startLap.ts renames no file now, so it gives no line for a skipped group.
// test("test_the_lap_stops_after_it_skips_a_name_group", () => {
//     // the files of the skipped group must not make the lap throw
//     const { run } = executeStartLap(["foo_bar.ts", "foo-bar.ts"], ["foo_bar.ts"]);
//     assert.equal(run.status, 0, run.stderr);
//     const report = JSON.parse(run.stdout);
//     assert.deepEqual([report.action, report.leftForYou.length], ["stop", 2]);
// });
*/
