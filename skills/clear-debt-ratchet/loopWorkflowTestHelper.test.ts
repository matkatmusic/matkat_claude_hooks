import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createCheck, createLap } from "./loopWorkflowTestHelper.ts";

// function assertLapHoldsTheActionAndTheExtraFields(): void {
//     const lap = createLap("split", { splitFiles: ["/a.ts"] });
//     assert.equal(lap.action, "split");
//     assert.deepEqual(lap.splitFiles, ["/a.ts"]);
// }
// test("test_lap_holds_the_action_and_the_extra_fields", assertLapHoldsTheActionAndTheExtraFields);

// function assertCheckHasOneRepairJobPerFile(): void {
//     assert.equal((createCheck("/a.ts", "/b.ts").repairJobs as unknown[]).length, 2);
// }
// test("test_check_has_one_repair_job_per_file", assertCheckHasOneRepairJobPerFile);
