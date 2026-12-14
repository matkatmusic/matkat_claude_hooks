// The repair job of the loop workflow, run alone with a fake agent.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { executeRenamePart } from "./clearDebtLoopRename.workflowTestHelpers.ts";

// test("test_B_FIX_TYPE_CHECK_DEBT_gives_the_repair_agent_the_check_command_of_its_file", async () => {
test("test_the_repair_job_gives_its_agent_the_check_command_of_its_file", async () => {
    const job = { filePath: "/repo/a.ts", problems: ["line 1: TS2322"] };
    const run = await executeRenamePart(`executeRepairJob(${JSON.stringify(job)})`, {});
    assert.deepEqual(run.calls, ["repair:/repo/a.ts"]);
    assert.ok(run.promptsByLabel["repair:/repo/a.ts"].includes(`bun "/skill/checkDebt.ts" --kind typeError '/repo/a.ts'`));
});
