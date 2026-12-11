import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listDuplicateTests } from "./listDuplicateTests.ts";
import { createTestRecord } from "./tempRepoTestHelpers.ts";

test("test_listDuplicateTests_prunes_the_second_test_with_equal_text_and_imports", () => {
    // Step: the first test by file path stays, also when it comes last in the input.
    const second = createTestRecord({ file: "b.test.ts", title: "test_b", importPaths: ["/repo/x.ts"] });
    const first = createTestRecord({ file: "a.test.ts", importPaths: ["/repo/x.ts"] });
    assert.deepEqual(listDuplicateTests([second, first]), [{ file: "b.test.ts", testname: "test_b", verdict: "prune", reason: "exact copy of a.test.ts: test_a" }]);
});

test("test_listDuplicateTests_keeps_the_first_file_in_the_order_of_git", () => {
    // Step: git puts a capital letter before a small letter, so ValueW comes before Values.
    const small = createTestRecord({ file: "exportedValues.test.ts" });
    const capital = createTestRecord({ file: "exportedValueWorkflow.test.ts" });
    assert.equal(listDuplicateTests([small, capital])[0].file, "exportedValues.test.ts");
});

test("test_listDuplicateTests_keeps_equal_text_that_has_different_imports", () => {
    // Step: equal text can call different code, so it is no copy.
    const first = createTestRecord({ importPaths: ["/repo/x.ts"] });
    const second = createTestRecord({ file: "b.test.ts", importPaths: ["/repo/y.ts"] });
    assert.deepEqual(listDuplicateTests([first, second]), []);
});

test("test_listDuplicateTests_keeps_tests_with_different_text", () => {
    // Step: different fingerprints are no copies.
    const second = createTestRecord({ file: "b.test.ts", fingerprint: "bbbbbbbbbbbb" });
    assert.deepEqual(listDuplicateTests([createTestRecord({}), second]), []);
});

test("test_listDuplicateTests_prunes_two_of_three_copies_in_line_order", () => {
    // Step: in one file, the test with the lowest start line stays.
    const third = createTestRecord({ title: "test_c", callStartLine: 30 });
    const second = createTestRecord({ title: "test_b", callStartLine: 20 });
    const first = createTestRecord({ callStartLine: 10 });
    const duplicates = listDuplicateTests([third, second, first]);
    assert.equal(duplicates.length, 2);
    assert.equal(duplicates[0].testname, "test_b");
    assert.equal(duplicates[1].testname, "test_c");
});
