import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { executePythonFile, executeSplit } from "./splitLongFilesTestHelpers.ts";

const TWO_TESTS = "def test_first():\n    assert 1 == 1\n\n\ndef test_last():\n    assert 2 == 2\n\n\n";
const TWO_TESTS_USING_A_HELPER = "def make_value():\n    return 1\n\n\ndef test_first():\n    assert make_value() == 1\n\n\ndef test_last():\n    assert make_value() == 1\n";

test("test_the_old_python_test_file_does_not_import_a_test_that_moved", async () => {
    // a main block that calls both tests, cut so test_last moves.
    const files = { "test_mod.py": `${TWO_TESTS}if __name__ == "__main__":\n    test_first()\n    test_last()\n` };
    const { repo, report } = await executeSplit(files, ["test_mod.py"], 9);
    assert.deepEqual(report, { newFiles: [`${repo}/test_modPart2.py`], leftFiles: [] });
    assert.equal(readFileSync(`${repo}/test_mod.py`, "utf8").includes("test_modPart2"), false);
});

test("test_the_old_python_test_file_comments_out_the_main_block_call_of_a_moved_test", async () => {
    const files = { "test_mod.py": `${TWO_TESTS}if __name__ == "__main__":\n    test_first()\n    test_last()\n` };
    const { repo } = await executeSplit(files, ["test_mod.py"], 9);
    const oldText = readFileSync(`${repo}/test_mod.py`, "utf8");
    assert.ok(oldText.includes("\n    test_first()\n"));
    assert.ok(oldText.includes("\n#     test_last()\n"));
});

test("test_the_old_python_test_file_still_runs_as_a_script_after_a_cut", async () => {
    const files = { "test_mod.py": `${TWO_TESTS}if __name__ == "__main__":\n    test_first()\n    test_last()\n` };
    const { repo } = await executeSplit(files, ["test_mod.py"], 9);
    executePythonFile(`${repo}/test_mod.py`);
});

test("test_a_main_block_that_calls_only_moved_tests_is_commented_out_as_a_whole", async () => {
    const files = { "test_mod.py": `${TWO_TESTS}if __name__ == "__main__":\n    test_last()\n` };
    const { repo } = await executeSplit(files, ["test_mod.py"], 9);
    executePythonFile(`${repo}/test_mod.py`);
});

test("test_a_helper_that_moved_tests_use_goes_to_one_helper_file", async () => {
    const { repo, report } = await executeSplit({ "test_mod.py": TWO_TESTS_USING_A_HELPER }, ["test_mod.py"], 8);
    assert.deepEqual(report, { newFiles: [`${repo}/modTestHelpers.py`, `${repo}/test_modPart2.py`], leftFiles: [] });
    let helperDefinitionCount = 0;
    for (const name of ["test_mod.py", "test_modPart2.py", "modTestHelpers.py"])
        helperDefinitionCount += readFileSync(`${repo}/${name}`, "utf8").split("def make_value").length - 1;
    assert.equal(helperDefinitionCount, 1);
});

test("test_each_python_test_part_imports_the_helper_file", async () => {
    const { repo } = await executeSplit({ "test_mod.py": TWO_TESTS_USING_A_HELPER }, ["test_mod.py"], 8);
    assert.ok(readFileSync(`${repo}/test_mod.py`, "utf8").startsWith("from modTestHelpers import make_value\n"));
    assert.ok(readFileSync(`${repo}/test_modPart2.py`, "utf8").startsWith("from modTestHelpers import make_value\n"));
});

test("test_the_python_test_part_runs_alone_with_its_helper_file", async () => {
    const { repo } = await executeSplit({ "test_mod.py": `${TWO_TESTS_USING_A_HELPER}\n\nif __name__ == "__main__":\n    test_first()\n` }, ["test_mod.py"], 12);
    executePythonFile(`${repo}/test_mod.py`);
    executePythonFile(`${repo}/test_modPart2.py`);
});

test("test_a_helper_file_has_the_test_helpers_marker_line", async () => {
    const { repo } = await executeSplit({ "test_mod.py": TWO_TESTS_USING_A_HELPER }, ["test_mod.py"], 8);
    assert.ok(readFileSync(`${repo}/modTestHelpers.py`, "utf8").startsWith("# test-helpers\n"));
});

test("test_a_part_of_a_helper_file_has_the_test_helpers_marker_line", async () => {
    const source = "# test-helpers\ndef first():\n    return 1\n\n\ndef last():\n    return 2\n";
    const { repo, report } = await executeSplit({ "helper.py": source }, ["helper.py"], 5);
    assert.deepEqual(report, { newFiles: [`${repo}/helperPart2.py`], leftFiles: [] });
    assert.ok(readFileSync(`${repo}/helperPart2.py`, "utf8").startsWith("# test-helpers\ndef last():"));
});

test("test_a_helper_that_reads_a_module_constant_stays_for_a_helper_agent", async () => {
    const source = "LIMIT = 1\n\n\ndef make_value():\n    return LIMIT\n\n\ndef test_first():\n    assert make_value() == 1\n\n\ndef test_last():\n    assert make_value() == 1\n";
    const { repo, report } = await executeSplit({ "test_mod.py": source }, ["test_mod.py"], 8);
    assert.deepEqual(report, { newFiles: [], leftFiles: [`${repo}/test_mod.py`] });
});

test("test_a_test_that_takes_a_fixture_defined_in_the_old_file_does_not_move", async () => {
    const source = "import pytest\n\n\n@pytest.fixture\ndef thing():\n    return 1\n\n\ndef test_first(thing):\n    assert 1 == 1\n\n\ndef test_last(thing):\n    assert 2 == 2\n";
    const { repo, report } = await executeSplit({ "test_mod.py": source }, ["test_mod.py"], 8);
    assert.deepEqual(report, { newFiles: [], leftFiles: [`${repo}/test_mod.py`] });
});
