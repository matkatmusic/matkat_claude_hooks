// The last agent of a box runs the next scan, and the script reads its answer.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { SketchBlock } from "./sketchBlock.ts";
import { createRepairJobs, createRepairLap, createSketchLap, executeFixLap } from "./sketchLoop.workflowTestHelpers.ts";

test("test_only_the_last_repair_job_gets_the_scan_command", async () => {
    const run = await executeFixLap(createRepairLap());
    assert.equal(run.promptsByLabel["repair:/repo/a.ts"].includes("startSketchLap.ts"), false);
    assert.equal(run.promptsByLabel["repair:/repo/b.ts"].includes("startSketchLap.ts"), true);
    assert.equal(run.maxInFlight, 1);
});

test("test_a_box_with_open_places_runs_the_scan_agent", async () => {
    const run = await executeFixLap(createRepairLap(createRepairJobs(), { openPlaces: ["a.txt:1: x"] }));
    assert.equal(run.promptsByLabel["repair:/repo/b.ts"].includes("startSketchLap.ts"), false);
    assert.ok(run.calls.includes("program:startSketchLap"), run.calls.join(" "));
});

test("test_a_scan_that_an_agent_ran_starts_no_scan_agent", async () => {
    const run = await executeFixLap(createRepairLap(createRepairJobs().slice(0, 1)), { "repair:/repo/a.ts": [{ scanResult: "ran" }] });
    assert.equal(run.calls.includes("program:startSketchLap"), false);
});

test("test_a_dead_last_agent_starts_the_scan_agent_with_the_same_number", async () => {
    const run = await executeFixLap(createRepairLap(createRepairJobs().slice(0, 1)), { "repair:/repo/a.ts": [null] });
    const scanNumber = run.promptsByLabel["repair:/repo/a.ts"].match(/runProgramOnce\.ts" (\d+) /)![1];
    assert.ok(run.calls.includes("program:startSketchLap"), run.calls.join(" "));
    assert.ok(run.promptsByLabel["program:startSketchLap"].includes(`runProgramOnce.ts" ${scanNumber} `));
    assert.deepEqual(run.report.filesWithoutReport, ["/repo/a.ts"]);
});

test("test_a_fix_box_with_a_value_and_a_fix_script_scans_in_the_fix_script", async () => {
    const lap = createSketchLap(SketchBlock.B_FIX_OTHER_DEBT, { valueScriptPath: "/repo/v.js", fixScriptPath: "/repo/f.js" });
    const results = { "/repo/v.js": { sourcesWithoutReport: [] }, "/repo/f.js": { filesWithoutReport: [], scanResult: "ran" } };
    const run = await executeFixLap(lap, {}, results);
    assert.deepEqual((run.argsByScript["/repo/v.js"] as { scanLines: string[] }).scanLines, []);
    assert.ok((run.argsByScript["/repo/f.js"] as { scanLines: string[] }).scanLines.join("\n").includes("startSketchLap.ts"));
    assert.equal(run.calls.includes("program:startSketchLap"), false);
});

test("test_a_failed_scan_in_an_agent_ends_the_run", async () => {
    const run = await executeFixLap(createRepairLap(createRepairJobs().slice(0, 1)), { "repair:/repo/a.ts": [{ scanResult: "failed", programError: "boom" }] });
    assert.deepEqual(run.report.failedProgram, { name: "program:startSketchLap", error: "boom" });
    assert.equal(run.calls.includes("program:startSketchLap"), false);
});
