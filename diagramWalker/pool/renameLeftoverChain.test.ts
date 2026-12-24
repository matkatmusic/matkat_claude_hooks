import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { executeDebtCommand } from "../debtCommandsTestHelpers.ts";
import { buildFunctionPicksText, createReleaseRepo, executeRelease } from "./releaseWorkTestHelpers.ts";
import { readAttention, readLeftoverQueue } from "./renameLeftoverTestHelpers.ts";
import { popNextWork } from "./takeWork.ts";
import { readJobs } from "./workFiles.ts";

test("test_a_queued_line_goes_from_the_release_to_a_released_leftover_job", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.FunctionName, { "note.ts": 'console.log("get_user_name");\n' });
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    popNextWork(repo, "walk2", "chat2", WorkType.RenameLeftover);
    assert.match(executeDebtCommand("pool/checkJob.ts", [repo, "walk2", "none"]).stdout, /note\.ts: the old name `get_user_name` is still in this line/);
    writeFileSync(join(repo, "note.ts"), 'console.log("getUserName");\n');
    assert.doesNotMatch(executeDebtCommand("pool/checkJob.ts", [repo, "walk2", "none"]).stdout, /still in this line/);
    executeRelease(repo, ["[]", "[]", "none"], "walk2");
    assert.deepEqual(readLeftoverQueue(repo), []);
    assert.equal(readJobs(repo).at(-1)?.isReleased, true);
});

// test("test_a_twin_function_that_keeps_the_old_name_has_its_live_lines_queued", { timeout: 120000 }, () => {
//     // Today's behaviour: the search is for the whole word, so the lines of the twin are listed too.
//     const repo = createReleaseRepo(WorkType.FunctionName, { "twin.ts": "export function get_user_name(): number {\n    return 2;\n}\n" });
//     executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
//     const queued = readLeftoverQueue(repo);
//     assert.equal(queued.length, 1, queued.join("\n"));
//     assert.match(queued[0], /twin\.ts: The old name `get_user_name` is now `getUserName`\. Line 1: export function get_user_name/);
// });

test("test_a_twin_function_that_keeps_the_old_name_sends_the_lines_to_needsAttention", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.FunctionName, { "twin.ts": "export function get_user_name(): number {\n    return 2;\n}\n" });
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    assert.deepEqual(readLeftoverQueue(repo), []);
    assert.match(readAttention(repo).join("\n"), /twin\.ts\trenameLeftover\tAnother function still has the old name `get_user_name`.*Line 1: export function get_user_name/);
});
