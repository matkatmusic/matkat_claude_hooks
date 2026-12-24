// A Python rename searches only .py files now: renameLeftoversSource.test.ts.
// import { test } from "node:test";
// import { strict as assert } from "node:assert";
// import { listOldNameLines } from "./renameLeftovers.ts";
// import { createSplitRepo } from "./splitTestHelper.ts";
//
// test("test_a_toml_line_with_the_old_name_is_listed_for_python", () => {
//     const repo = createSplitRepo({ "pyproject.toml": "run = 'mod:userCheck'\n" });
//     const lines = listOldNameLines(repo, "userCheck", /\.(py|sh|json|md|toml|yaml|yml|cfg|ini|txt)$/);
//     assert.deepEqual(lines, ["leftover: pyproject.toml:1: run = 'mod:userCheck'"]);
// });
