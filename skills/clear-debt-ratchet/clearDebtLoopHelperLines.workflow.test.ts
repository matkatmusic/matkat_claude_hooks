// Turned off as a whole: the sketch has no "left for you" lines and no lap check.
/*
// The "left for you" lines of the helpers go to the next lap check, which writes the report file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { createEndAnswers } from "./clearDebtLoop.workflowTestHelpers.ts";
import { executeRedThenGreen } from "./clearDebtLoopTestRepair.workflowTestHelpers.ts";
import { createLap, createTestJob, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

test("test_the_lines_of_a_fix_workflow_go_to_the_lap_check", async () => {
    const answers = createEndAnswers(createLap("fix", { fixScriptPath: "/f.js" }));
    const run = await executeLoopWorkflow(answers, { "/f.js": { filesWithoutReport: [], leftForYouLines: ["left for you: /a.ts: one"] } });
    assert.ok(run.promptsByLabel["program:checkLap"].includes(`checkLap.ts" '["left for you: /a.ts: one"]'`), run.promptsByLabel["program:checkLap"]);
});

test("test_the_line_of_a_test_repair_helper_goes_to_the_last_check_through_the_shell", async () => {
    // the line holds an apostrophe, and the shell gives the same text back
    const line = "left for you: /repo/a.test.ts: it's off";
    const run = await executeRedThenGreen([[createTestJob("a")]], { "test-repair:/repo/a.test.ts": [line] }, 2);
    const argument = /checkLap\.ts" --last (.*)\n/.exec(run.promptsByLabel["program:checkLapLast"])![1];
    assert.deepEqual(JSON.parse(spawnSync("sh", ["-c", `printf %s ${argument}`], { encoding: "utf8" }).stdout), [line]);
});

test("test_the_line_of_a_split_helper_goes_to_the_lap_check_only", async () => {
    // the next call, the last check, does not get the line again
    const answers = createEndAnswers(createLap("split", { splitFiles: ["/a.ts"], maxFileLines: 150 }));
    answers["program:splitLongFiles"] = [{ leftFiles: ["/a.ts"] }];
    answers["split:/a.ts"] = ["done\nleft for you: /a.ts: two"];
    const run = await executeLoopWorkflow(answers);
    assert.ok(run.promptsByLabel["program:checkLap"].includes(`checkLap.ts" '["left for you: /a.ts: two"]'`), run.promptsByLabel["program:checkLap"]);
    assert.ok(run.promptsByLabel["program:checkLapLast"].includes(`checkLap.ts" --last\n`), run.promptsByLabel["program:checkLapLast"]);
});
*/
