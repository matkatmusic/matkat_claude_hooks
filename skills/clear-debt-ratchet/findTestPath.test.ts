// The test path of one fix prompt: a new test file, or the test file that exists.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { collectFixFacts } from "./buildFixPrompt.ts";
import { findExistingTestPath, getNewTestPath } from "./findTestPath.ts";
import { createDetail, createRepo, createSourceFacts } from "./findTestPathTestHelpers.ts";

test("test_getNewTestPath_gives_a_test_prefix_for_python", () => {
    // Call with /p/orderTotals.py. The result is /p/test_orderTotals.py.
    assert.equal(getNewTestPath("/p/orderTotals.py", "/p"), "/p/test_orderTotals.py");
});

test("test_findExistingTestPath_finds_a_python_test_file", () => {
    // A temp git repo has a.py and test_a.py.
    const repo = createRepo({ "a.py": "x\n", "test_a.py": "x\n" });
    // The result is the path of test_a.py.
    assert.equal(findExistingTestPath(`${repo}/a.py`), `${repo}/test_a.py`);
});

test("test_a_missing_test_gets_the_absolute_test_ts_path", () => {
    const repo = createRepo({ "sub/a.ts": "x\n" });
    const facts = collectFixFacts(`${repo}/sub/a.ts`, repo, createDetail({ missingTest: true }), createSourceFacts({}), []);
    assert.equal(facts.testPath, `${repo}/sub/a.test.ts`);
    assert.equal(facts.isNewTestFile, true);
});

test("test_a_file_that_claude_plugin_test_covers_gets_a_spec_ts_path", () => {
    const packageJson = JSON.stringify({ scripts: { "test:mods": "x &&~/.local/bin/claude plugin test mine/mod" } });
    const repo = createRepo({ "package.json": packageJson, "mine/mod/lib/a.ts": "x\n", "other/b.ts": "x\n" });
    const detail = createDetail({ missingTest: true });
    assert.equal(collectFixFacts(`${repo}/mine/mod/lib/a.ts`, repo, detail, createSourceFacts({}), []).testPath, `${repo}/mine/mod/lib/a.spec.ts`);
    assert.equal(collectFixFacts(`${repo}/other/b.ts`, repo, detail, createSourceFacts({}), []).testPath, `${repo}/other/b.test.ts`);
});

test("test_an_existing_test_in_the_root_tests_folder_is_the_test_path", () => {
    const repo = createRepo({ "sub/a.ts": "x\n", "tests/a.test.ts": "x\n" });
    const facts = collectFixFacts(`${repo}/sub/a.ts`, repo, createDetail({}), createSourceFacts({}), []);
    assert.equal(facts.testPath, `${repo}/tests/a.test.ts`);
    assert.equal(facts.isNewTestFile, false);
});

test("test_a_css_file_has_no_test_path_and_no_function_lists", () => {
    const repo = createRepo({ "a.css": "a {}\n" });
    const facts = collectFixFacts(`${repo}/a.css`, repo, createDetail({}), undefined, []);
    assert.equal(facts.testPath, undefined);
    assert.deepEqual(facts.functionsToTest, []);
    assert.deepEqual(facts.untestable, []);
});
