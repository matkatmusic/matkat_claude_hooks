// One box with a fix script and a repair job: the scan runs one time, after the last helper.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepairJobs, createRepairLap, executeFixLap } from "./sketchLoop.workflowTestHelpers.ts";

test("test_the_repair_job_after_the_fix_script_runs_the_one_scan", async () => {
    const lap = createRepairLap(createRepairJobs().slice(0, 1), { fixScriptPath: "/repo/f.js" });
    const run = await executeFixLap(lap, { "repair:/repo/a.ts": [{ scanResult: "ran" }] }, { "/repo/f.js": { filesWithoutReport: [] } });
    assert.ok(run.calls.indexOf("workflow:/repo/f.js") < run.calls.indexOf("repair:/repo/a.ts"), run.calls.join(" "));
    assert.deepEqual((run.argsByScript["/repo/f.js"] as { scanLines: string[] }).scanLines, []);
    assert.ok(run.promptsByLabel["repair:/repo/a.ts"].includes("startSketchLap.ts"));
    assert.equal(run.calls.includes("program:startSketchLap"), false);
});

test("test_a_mixed_box_with_open_places_runs_the_scan_agent_one_time", async () => {
    const lap = createRepairLap(createRepairJobs().slice(0, 1), { fixScriptPath: "/repo/f.js", openPlaces: ["a.txt:1: x"] });
    const run = await executeFixLap(lap, {}, { "/repo/f.js": { filesWithoutReport: [] } });
    assert.deepEqual((run.argsByScript["/repo/f.js"] as { scanLines: string[] }).scanLines, []);
    assert.equal(run.promptsByLabel["repair:/repo/a.ts"].includes("startSketchLap.ts"), false);
    assert.equal(run.calls.join(" ").split("program:startSketchLap").length - 1, 1, run.calls.join(" "));
});
