// The tests of the one kept stubs file of the logHookFailure.ts test set.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createFakeEngine, getFailure } from "../tmux-helper/mod/hooks/logHookFailureStubs.ts";

test("test_createFakeEngine_holds_the_written_text", async () => {
    const { engine, files } = createFakeEngine();
    await engine.fs.write("/work/p/a", "text");
    assert.equal(files.get("/work/p/a"), "text");
});

test("test_getFailure_gives_a_throw_failure_with_the_message", () => {
    assert.deepEqual(getFailure("bad"), { kind: "throw", message: "bad", budget: 0 });
});
