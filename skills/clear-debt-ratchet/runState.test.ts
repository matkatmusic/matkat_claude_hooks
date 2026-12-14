import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, writeFileSync } from "node:fs";
import { removeLapState } from "./lapState.ts";
import { createEmptyRunState, getStartTestsPath, readRunState, writeRunState } from "./runState.ts";
import { createFolder } from "./skillBodyTestHelper.ts";

test("test_a_run_state_is_read_back_as_written", () => {
    const repo = createFolder();
    writeRunState(repo, { ...createEmptyRunState(), debtKeys: ["a.ts: alpha"] });
    assert.deepEqual(readRunState(repo).debtKeys, ["a.ts: alpha"]);
});

test("test_a_new_run_removes_the_run_state", () => {
    const repo = createFolder();
    writeRunState(repo, { ...createEmptyRunState(), lapCount: 2 });
    writeFileSync(getStartTestsPath(repo), "{}");
    removeLapState(repo);
    assert.deepEqual(readRunState(repo), createEmptyRunState());
    assert.equal(existsSync(getStartTestsPath(repo)), false);
});
