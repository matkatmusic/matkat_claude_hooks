import { test } from "node:test";
import { strict as assert } from "node:assert";
import { formatRunBody } from "./skillBodyText.ts";

test("test_copies_with_no_chunk_still_give_the_program_steps", () => {
    // Step: no agent runs, but the copies are turned off.
    const body = formatRunBody({ repoRoot: "/repo", outputFolder: "/out", scriptPath: "", counts: { tests: 2, unchecked: 1, copies: 1, chunks: 0 }, unsupported: [] });
    assert.doesNotMatch(body, /scriptPath/);
    assert.match(body, /1\. Run `bun --cwd="\/repo" ".*writePruneList\.ts" "\/out\/verdicts" "\/out\/prune-list\.json"`/);
    assert.match(body, /applyPruneList\.ts" "\/out\/prune-list\.json"/);
    assert.match(body, /recordKeptTests\.ts" "\/out\/verdicts"/);
});

test("test_the_kept_tests_are_recorded_before_the_prune_list_is_applied", () => {
    // Step: the record program reads the test files before they change.
    const body = formatRunBody({ repoRoot: "/repo", outputFolder: "/out", scriptPath: "", counts: { tests: 2, unchecked: 1, copies: 1, chunks: 0 }, unsupported: [] });
    assert.ok(body.indexOf("recordKeptTests.ts") < body.indexOf("applyPruneList.ts"));
});

test("test_no_chunk_and_no_copy_give_no_program_step", () => {
    // Step: there is nothing to apply.
    const body = formatRunBody({ repoRoot: "/repo", outputFolder: "/out", scriptPath: "", counts: { tests: 2, unchecked: 0, copies: 0, chunks: 0 }, unsupported: [] });
    assert.doesNotMatch(body, /applyPruneList/);
});
