import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildTrackerPath, computeNextChatNumber, updateTrackerWithNextChatNumber, resetTrackerAfterFailedSwap } from "./singleChatTracker.ts";
import { spawnTrackerWriterProcess, compareNumbersAscending } from "./singleChatTrackerTestHelpers.ts";

test("test_computeNextChatNumber_is_one_for_a_new_counter", (): void => {
    // Scenario: the counter name has no stored number.  Step: compute the next number. Check that it is 1.
    assert.equal(computeNextChatNumber({}, "bed helper", 0), 1);
});

test("test_computeNextChatNumber_is_stored_number_plus_one", (): void => {
    // Scenario: the counter name has a stored number of 3.  Step: compute the next number. Check 4.
    assert.equal(computeNextChatNumber({ "bed": 2, "bed helper": 3 }, "bed helper", 0), 4);
});

test("test_computeNextChatNumber_uses_own_number_when_it_is_higher", (): void => {
    // Scenario: an old session has chat number 3 and no stored number.  Step: compute the next number. Check 4.
    assert.equal(computeNextChatNumber({}, "bed", 3), 4);
});

test("test_computeNextChatNumber_uses_stored_number_when_it_is_higher", (): void => {
    // Scenario: stored number 5, own chat number 2. Compute the next number. Check 6.
    assert.equal(computeNextChatNumber({ "bed": 5 }, "bed", 2), 6);
});

test("test_buildTrackerPath_puts_the_file_in_the_tmux_sessions_folder", (): void => {
    // Scenario: a project root and a tmux session id. Build the path. Check folder and file name.
    assert.equal(buildTrackerPath("/p", "$241"), "/p/.claude_hooks/tmux-sessions/$241.json");
});

test("test_updateTrackerWithNextChatNumber_writes_and_returns_the_next_number", (): void => {
    // Scenario: a tracker file holds {"bed helper": 1}.  Step 1: make the temp folder and the tracker file.
    const trackerFolder = mkdtempSync(join(tmpdir(), "claude-tmux-tracker-"));
    const trackerPath = join(trackerFolder, "tracker.json");
    writeFileSync(trackerPath, JSON.stringify({ "bed helper": 1 }));
    // Step 2: update the tracker for "bed helper" with own chat number 0. Check that it returns 2.
    assert.equal(updateTrackerWithNextChatNumber(trackerPath, "bed helper", 0), 2);
    // Step 3: check that the file holds {"bed helper": 2}.
    assert.deepEqual(JSON.parse(readFileSync(trackerPath, "utf8")), { "bed helper": 2 });
    // Step 4: check that the lock folder is gone.
    assert.equal(existsSync(`${trackerPath}.lock`), false);
});

test("test_resetTrackerAfterFailedSwap_gives_back_the_number_of_the_failed_chat", (): void => {
    // Scenario: tracker holds {"bed": 3, "bed helper": 2}; swap of "bed 3" failed. Step 1: make files.
    const trackerFolder = mkdtempSync(join(tmpdir(), "claude-tmux-tracker-"));
    const trackerPath = join(trackerFolder, "tracker.json");
    writeFileSync(trackerPath, JSON.stringify({ "bed": 3, "bed helper": 2 }));
    // Step 2: reset the tracker for counter "bed" and failed chat "bed 3".
    resetTrackerAfterFailedSwap(trackerPath, "bed", "bed 3");
    // Step 3: check that the file holds {"bed": 2, "bed helper": 2}.
    assert.deepEqual(JSON.parse(readFileSync(trackerPath, "utf8")), { "bed": 2, "bed helper": 2 });
});

test("test_resetTrackerAfterFailedSwap_keeps_a_higher_number_of_a_later_chat", (): void => {
    // Scenario: tracker holds {"bed helper": 4}; "bed helper 3" failed after a later chat took 4. Step 1: setup.
    const trackerFolder = mkdtempSync(join(tmpdir(), "claude-tmux-tracker-"));
    const trackerPath = join(trackerFolder, "tracker.json");
    writeFileSync(trackerPath, JSON.stringify({ "bed helper": 4 }));
    // Step 2: reset the tracker for counter "bed helper" and failed chat "bed helper 3".
    resetTrackerAfterFailedSwap(trackerPath, "bed helper", "bed helper 3");
    // Step 3: check that the file still holds {"bed helper": 4}.
    assert.deepEqual(JSON.parse(readFileSync(trackerPath, "utf8")), { "bed helper": 4 });
});

test("test_resetTrackerAfterFailedSwap_removes_its_lock", (): void => {
    // Scenario: a tracker holds {"bed": 3}, and the swap of "bed 3" failed.  Step 1: make the files.
    const trackerFolder = mkdtempSync(join(tmpdir(), "claude-tmux-tracker-"));
    const trackerPath = join(trackerFolder, "tracker.json");
    writeFileSync(trackerPath, JSON.stringify({ "bed": 3 }));
    // Step 2: reset the tracker for counter "bed" and failed chat "bed 3".
    resetTrackerAfterFailedSwap(trackerPath, "bed", "bed 3");
    // Step 3: check that the lock folder is gone.
    assert.equal(existsSync(`${trackerPath}.lock`), false);
});

test("test_updateTrackerWithNextChatNumber_gives_different_numbers_to_two_writers_at_once", async (): Promise<void> => {
    // Scenario: two processes each take 20 numbers from one tracker file at once.  Step 1: make the files.
    const trackerFolder = mkdtempSync(join(tmpdir(), "claude-tmux-tracker-"));
    const trackerPath = join(trackerFolder, "tracker.json");
    writeFileSync(trackerPath, "{}");
    // Step 2: start both processes at the same time and wait for both to close.
    const [firstResult, secondResult] = await Promise.all([spawnTrackerWriterProcess(trackerPath), spawnTrackerWriterProcess(trackerPath)]);
    // Step 3: check that both processes exit with 0.
    assert.equal(firstResult.exitCode, 0);
    assert.equal(secondResult.exitCode, 0);
    // Step 4: check that the 40 numbers are exactly 1 to 40, so no number was given twice.
    const allNumbers: number[] = [...JSON.parse(firstResult.stdout), ...JSON.parse(secondResult.stdout)];
    allNumbers.sort(compareNumbersAscending);
    const expectedNumbers: number[] = [];
    for (let number = 1; number <= 40; number++) {
        expectedNumbers.push(number);
    }
    assert.deepEqual(allNumbers, expectedNumbers);
});
