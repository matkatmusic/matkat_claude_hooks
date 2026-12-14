// The "left for you" lines of a Python rename reach the check of the lap.
// Obsolete: the rename agent updates each place itself now, so it gives no "left for you" line.
/*
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createEndAnswers } from "./clearDebtLoop.workflowTestHelpers.ts";
import { createLap, executeLoopWorkflow } from "./loopWorkflowTestHelper.ts";

test("test_python_rename_notes_reach_the_lap_check", async () => {
    const answers = createEndAnswers(createLap("rename", { renames: [{ path: "/a.py", functionName: "alpha" }] }));
    answers["name:alpha"] = [{ newName: "getAlpha" }];
    answers["rename-run"] = [{ failedRenames: [], leftLines: ["left for you: b.py does not parse."] }];
    const run = await executeLoopWorkflow(answers);
    assert.ok(run.promptsByLabel["program:checkLap"].includes("left for you: b.py does not parse."));
});
*/
