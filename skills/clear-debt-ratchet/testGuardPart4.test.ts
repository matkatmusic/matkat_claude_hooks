import { strict as assert } from "node:assert";
// import { writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { test } from "node:test";
// import { removeLapState, readLapState } from "./lapState.ts";
// import { findTestChanges, writeTestSnapshot, resetTestChanges } from "./testGuardPart4.ts";
import { findTestChanges } from "./testGuardPart4.ts";
// import { createGuardRepo, writeRejectedText, findLineOfFile, readRejectedPath } from "./testGuardTestHelpers.ts";
import { formatScriptTests } from "./testGuardTestHelpers.ts";

// test("test_a_commented_out_test_restores_the_file", () => {
test("test_a_commented_out_test_is_a_change_of_its_file", () => {
    // the job comments one test out
    const changes = findTestChanges({ "a.test.ts": `test("a", run);\n` }, { "a.test.ts": `// test("a", run);\n` });
    assert.deepEqual(changes.filePaths, ["a.test.ts"]);
    // the line for the user names the test
    // assert.ok(changes.lines[0].startsWith("left for you: a.test.ts"), changes.lines[0]);
    assert.ok(changes.lines[0].startsWith("a.test.ts: "), changes.lines[0]);
    assert.ok(changes.lines[0].endsWith(": a"), changes.lines[0]);
});

test("test_a_removed_file_whose_tests_moved_to_other_files_is_not_a_loss", () => {
    // the old file holds a and b, then it is removed and a and b live in two other files
    const before = { "old.test.ts": formatScriptTests(["a", "b"]) };
    const after = { "newA.test.ts": formatScriptTests(["a"]), "newB.test.ts": formatScriptTests(["b"]) };
    // no test turned off
    assert.deepEqual(findTestChanges(before, after), { filePaths: [], lines: [] });
});

test("test_a_removed_file_with_a_test_gone_everywhere_reports_only_that_test", () => {
    // the old file holds a and b, then it is removed and only a lives on
    const before = { "old.test.ts": formatScriptTests(["a", "b"]) };
    const after = { "newA.test.ts": formatScriptTests(["a"]) };
    const changes = findTestChanges(before, after);
    // the line names b and not a
    assert.deepEqual(changes.filePaths, ["old.test.ts"]);
    assert.deepEqual(changes.lines, ["old.test.ts: test turned off: b"]);
});

test("test_a_test_moved_into_two_new_files_is_not_a_loss", () => {
    // the old file holds a, then it is removed and a lives in two new files
    const before = { "old.test.ts": formatScriptTests(["a"]) };
    const after = { "newOne.test.ts": formatScriptTests(["a"]), "newTwo.test.ts": formatScriptTests(["a"]) };
    assert.deepEqual(findTestChanges(before, after), { filePaths: [], lines: [] });
});

test("test_a_name_that_two_files_had_and_one_file_still_has_is_not_a_loss", () => {
    // the old file and an unchanged file both hold a, then the old file is removed
    const before = { "old.test.ts": formatScriptTests(["a"]), "kept.test.ts": formatScriptTests(["a", "k"]) };
    const after = { "kept.test.ts": formatScriptTests(["a", "k"]) };
    assert.deepEqual(findTestChanges(before, after), { filePaths: [], lines: [] });
});

test("test_a_test_commented_out_in_its_file_is_still_a_loss_when_another_test_moves", () => {
    // a is commented out in its file, and b moves to a new file
    const before = { "old.test.ts": formatScriptTests(["a", "b"]) };
    const after = { "old.test.ts": `// test("a", run);\ntest("keep", run);\n`, "new.test.ts": formatScriptTests(["b"]) };
    const changes = findTestChanges(before, after);
    // only a is reported
    assert.deepEqual(changes.lines, ["old.test.ts: test turned off: a"]);
});

// The tests below expect a file that is put back. No file is put back now.
/*
test("test_restore_writes_the_old_text_back", () => {
    // a repo with a snapshot, then the job turns the test off
    const { repo, testPath } = createGuardRepo();
    writeTestSnapshot(repo);
    writeFileSync(testPath, `// test("a", run);\n`);
    const lines = resetTestChanges(repo);
    // the old text is back and one line tells the user
    assert.equal(readFileSync(testPath, "utf8"), `test("a", run);\n`);
    assert.equal(lines.length, 1);
});

test("test_restore_removes_a_new_file_that_holds_turned_on_tests", () => {
    // the old file holds a commented test, and the job moves it live into a new file
    const { repo, testPath, newPath } = createGuardRepo();
    writeFileSync(testPath, `// test("old", run);\n`);
    writeTestSnapshot(repo);
    writeFileSync(testPath, "");
    writeFileSync(newPath, `test("old", run);\n`);
    resetTestChanges(repo);
    // the new file is gone and the comment is back
    assert.equal(existsSync(newPath), false);
    assert.equal(readFileSync(testPath, "utf8"), `// test("old", run);\n`);
});

test("test_a_put_back_file_keeps_the_rejected_text", () => {
    // the first rejection makes the save folder
    const { repo, testPath } = createGuardRepo();
    writeTestSnapshot(repo);
    const { savedPath, savedText } = writeRejectedText(repo, testPath, `// test("a", run);\n`);
    // the copy sits beside the "before" copy, and no test runner reads its name
    assert.equal(savedText, `// test("a", run);\n`);
    assert.ok(savedPath.startsWith(`${repo}/.claude_hooks/clear-debt-ratchet/rejected/a.test.ts.`), savedPath);
    assert.ok(savedPath.endsWith(".rejected"), savedPath);
});

test("test_a_removed_new_file_keeps_the_rejected_text", () => {
    // the new file holds the turned-on test
    const { repo, testPath, newPath } = createGuardRepo();
    writeFileSync(testPath, `// test("old", run);\n`);
    writeTestSnapshot(repo);
    writeFileSync(testPath, "");
    writeFileSync(newPath, `test("old", run);\n`);
    const newFileLine = findLineOfFile(resetTestChanges(repo), newPath);
    assert.equal(readFileSync(readRejectedPath(newFileLine), "utf8"), `test("old", run);\n`);
});

test("test_a_deleted_test_file_has_a_line_with_no_rejected_text", () => {
    // the helper removed the file
    const { repo, testPath } = createGuardRepo();
    writeTestSnapshot(repo);
    rmSync(testPath);
    const lines = resetTestChanges(repo);
    assert.ok(lines[0].endsWith("No rejected text: the helper removed the file."), lines[0]);
});

test("test_a_file_rejected_two_times_keeps_both_texts", () => {
    // two checks reject the same file
    const { repo, testPath } = createGuardRepo();
    writeTestSnapshot(repo);
    const first = writeRejectedText(repo, testPath, `// first\n`);
    const second = writeRejectedText(repo, testPath, `// second\n`);
    assert.notEqual(first.savedPath, second.savedPath);
    assert.equal(readFileSync(first.savedPath, "utf8"), `// first\n`);
});

test("test_the_rejected_text_stays_after_the_lap_state_is_removed", () => {
    // the last check removes the lap files
    const { repo, testPath } = createGuardRepo();
    writeTestSnapshot(repo);
    const { savedPath } = writeRejectedText(repo, testPath, `// test("a", run);\n`);
    removeLapState(repo);
    assert.equal(existsSync(savedPath), true);
});

test("test_each_put_back_file_is_given_up_for_the_run", () => {
    // the cause file and the file that took its tests
    const { repo, testPath, newPath } = createGuardRepo();
    writeFileSync(testPath, `test("a", run);\ntest("b", run);\n`);
    writeTestSnapshot(repo);
    writeFileSync(testPath, "");
    writeFileSync(newPath, `test("b", run);\n`);
    resetTestChanges(repo);
    assert.deepEqual(readLapState(repo).putBackFiles, [testPath, newPath]);
    // a second rejection of the same file adds no second entry
    writeFileSync(testPath, "");
    resetTestChanges(repo);
    assert.deepEqual(readLapState(repo).putBackFiles, [testPath, newPath]);
});

test("test_a_good_change_moves_the_snapshot_forward", () => {
    // a job adds a test, and the check accepts it
    const { repo, testPath } = createGuardRepo();
    writeTestSnapshot(repo);
    writeFileSync(testPath, `test("a", run);\ntest("b", run);\n`);
    assert.deepEqual(resetTestChanges(repo), []);
    // a later job removes the new test: that is a loss now
    writeFileSync(testPath, `test("a", run);\n`);
    assert.equal(resetTestChanges(repo).length, 1);
});
*/
