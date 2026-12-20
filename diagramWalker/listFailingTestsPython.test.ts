import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listPythonFailingTestLines } from "./listFailingTests.ts";
import { addMarkingVirtualEnvironment, buildPythonClassTestText, buildPythonTestText, createPythonRepo, executeListFailingTestsProgram, isFilePresent } from "./listFailingTestsPythonTestHelpers.ts";

test("test_python_failing_test_lines_hold_the_file_of_the_traceback_and_the_function_name", () => {
    const output = "======\nFAIL: unittest.case.FunctionTestCase (test_red)\n------\nTraceback (most recent call last):\n  File \"/r/shared/runPythonTests.py\", line 15, in executeTest\n    result = test()\n  File \"/r/test_cart.py\", line 5, in test_red\n    assert 1 == 2\nAssertionError\n\nRan 2 tests\n";
    assert.deepEqual(listPythonFailingTestLines(output, "/r"), ["test_cart.py: test_red"]);
});

test("test_python_failing_test_lines_hold_the_class_and_the_method_of_a_test_case", () => {
    const output = "======\nFAIL: test_class_red (test_cart.CartTest.test_class_red)\n------\nTraceback (most recent call last):\n  File \"/r/test_cart.py\", line 9, in test_class_red\n    self.assertEqual(1, 2)\nAssertionError\n";
    assert.deepEqual(listPythonFailingTestLines(output, "/r"), ["test_cart.py: CartTest.test_class_red"]);
});

test("test_python_failing_test_lines_count_an_error_inside_a_test", () => {
    const output = "======\nERROR: unittest.case.FunctionTestCase (test_boom)\n------\nTraceback (most recent call last):\n  File \"/r/tests/test_cart.py\", line 12, in test_boom\n    raise RuntimeError(\"boom\")\nRuntimeError: boom\n";
    assert.deepEqual(listPythonFailingTestLines(output, "/r"), ["tests/test_cart.py: test_boom"]);
});

test("test_python_failing_test_lines_count_an_error_at_import_as_failing", () => {
    const output = "Traceback (most recent call last):\n  File \"/r/shared/runPythonTests.py\", line 100, in addFolderTests\n    importlib.import_module(testPath.stem)\n  File \"/r/test_cart.py\", line 1, in <module>\n    import nowhere_at_all\nModuleNotFoundError: No module named 'nowhere_at_all'\n";
    assert.deepEqual(listPythonFailingTestLines(output, "/r"), ["test_cart.py: failed to load"]);
});

test("test_python_failing_test_lines_hold_the_file_and_the_test_name_of_a_pytest_run", () => {
    const output = "=== short test summary info ===\nFAILED test_cart.py::test_red - assert 1 == 2\nFAILED test_cart.py::CartTest::test_red - AssertionError\nERROR test_other.py - ModuleNotFoundError: x\n";
    assert.deepEqual(listPythonFailingTestLines(output, "/r"), ["test_cart.py: test_red", "test_cart.py: CartTest::test_red", "test_other.py: failed to load"]);
});

test("test_python_failing_test_lines_are_empty_when_all_tests_pass", () => {
    assert.deepEqual(listPythonFailingTestLines("Ran 2 tests in 0.001s\n\nOK\n", "/r"), []);
});

test("test_list_failing_tests_program_prints_only_the_failing_python_test", () => {
    const testText = buildPythonTestText({ test_red: "assert 1 == 2", test_green: "assert 1 == 1" });
    const run = executeListFailingTestsProgram(createPythonRepo({ "test_cart.py": testText }));
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, "test_cart.py: test_red\n");
});

test("test_list_failing_tests_program_prints_only_the_failing_test_of_a_unittest_class", () => {
    const testText = buildPythonClassTestText({ test_red: "self.assertEqual(1, 2)", test_green: "self.assertEqual(1, 1)" });
    const run = executeListFailingTestsProgram(createPythonRepo({ "test_cart.py": testText }));
    assert.equal(run.stdout, "test_cart.py: CartTest.test_red\n");
});

test("test_list_failing_tests_program_prints_nothing_when_all_python_tests_pass", () => {
    const testText = buildPythonTestText({ test_green: "assert 1 == 1" });
    const run = executeListFailingTestsProgram(createPythonRepo({ "test_cart.py": testText }));
    assert.deepEqual([run.status, run.stdout], [0, ""]);
});

test("test_list_failing_tests_program_prints_a_python_file_that_fails_at_import", () => {
    const run = executeListFailingTestsProgram(createPythonRepo({ "test_cart.py": "import nowhere_at_all\n" }));
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, "test_cart.py: failed to load\n");
});

test("test_list_failing_tests_program_fails_when_no_python_test_is_found", () => {
    const run = executeListFailingTestsProgram(createPythonRepo({ "cart.py": "value = 1\n" }));
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /did not run/);
});

test("test_list_failing_tests_program_uses_the_virtual_environment_python_of_the_repo", () => {
    const repo = createPythonRepo({ "test_cart.py": buildPythonTestText({ test_green: "assert 1 == 1" }) });
    const markerPath = addMarkingVirtualEnvironment(repo);
    executeListFailingTestsProgram(repo);
    assert.equal(isFilePresent(markerPath), true);
});

test("test_list_failing_tests_program_uses_no_virtual_environment_when_the_repo_has_none", () => {
    const repo = createPythonRepo({ "test_cart.py": buildPythonTestText({ test_green: "assert 1 == 1" }) });
    const run = executeListFailingTestsProgram(repo);
    assert.deepEqual([run.status, run.stdout], [0, ""]);
});
