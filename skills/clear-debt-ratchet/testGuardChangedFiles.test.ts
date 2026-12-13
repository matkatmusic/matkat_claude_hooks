import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listChangedFiles } from "./testGuardChangedFiles.ts";

test("test_listChangedFiles_leaves_out_a_file_with_the_same_text", () => {
    const texts = { "/repo/a.test.ts": `test("a", run);\n` };
    assert.deepEqual(listChangedFiles(texts, { ...texts }), []);
});
