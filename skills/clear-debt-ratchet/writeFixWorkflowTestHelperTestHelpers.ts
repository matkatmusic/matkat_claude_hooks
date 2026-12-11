// test-helpers
import { strict as assert } from "node:assert";
import { executeScript } from "./writeFixWorkflowTestHelper.ts";

export function assertMaxHelpersFails(scriptArguments: string[]): void {
    const { run } = executeScript(scriptArguments, ["a.ts"]);
    assert.notEqual(run.status, 0);
    assert.equal(run.stdout, "");
}
