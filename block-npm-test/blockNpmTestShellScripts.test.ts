// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { findTestRuns } from "./blockNpmTestFind.ts";

test("findTestRuns: a test command inside bash -c quotes counts", test_findTestRuns_counts_test_command_inside_bash_c_quotes);

function test_findTestRuns_counts_test_command_inside_bash_c_quotes() {
    assert.equal(findTestRuns('bash -c "npm test"').length, 1);
    assert.equal(findTestRuns("sh -c 'cd /x && npm test'")[0].cwd, "/x");
    assert.equal(findTestRuns("bash -lc 'jest a.test.ts'")[0].file, "a.test.ts");
    assert.equal(findTestRuns('bash -c "echo hi"').length, 0);
    assert.equal(findTestRuns("bash script.sh").length, 0);
}
