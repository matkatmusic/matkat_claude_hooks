// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildRunDebt } from "./runDebt.ts";
import { selectFixBlock } from "./selectDebtBlock.ts";
import { SketchBlock } from "./sketchBlock.ts";

// The tests of the loop questions are in stuckItemsArrows.test.ts: selectLoopBlock is turned off.
// test("test_Q_DEBT_FOUND_CHECK_no_to_B_EXIT_DEBT_FIXING_LOOP", () => {
//     const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
//     assert.equal(selectLoopBlock(debt, []), SketchBlock.B_EXIT_DEBT_FIXING_LOOP);
// });
// test("test_Q_DEBT_FOUND_CHECK_yes_to_Q_SAME_DEBT_AS_LAST_LAP_CHECK", () => {
//     const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
//     debt.typeError.push("/r/a.ts: TS2322: x");
//     assert.equal(selectLoopBlock(debt, []), SketchBlock.B_FIX_TYPE_CHECK_DEBT);
// });
// test("test_Q_SAME_DEBT_AS_LAST_LAP_CHECK_yes_to_B_STOP_NO_DEBT_REMOVED", () => {
//     const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
//     debt.other.push("/r/a.ts: long comment");
//     const debtKeys = [formatDebtKey(debt), "second key", "third key"];
//     assert.equal(selectLoopBlock(debt, debtKeys), SketchBlock.B_STOP_NO_DEBT_REMOVED);
// });
// test("test_Q_SAME_DEBT_AS_LAST_LAP_CHECK_no_to_Q_NEEDS_RENAMING_DEBT_CHECK", () => {
//     const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
//     debt.fileName.push("/r/a-b.ts: bad file name");
//     assert.equal(selectLoopBlock(debt, []), SketchBlock.B_RENAME_FILES);
// });

test("test_Q_NEEDS_RENAMING_DEBT_CHECK_yes_to_B_RENAME_FILES", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.fileName.push("/r/a-b.ts: bad file name");
    debt.other.push("/r/a.ts: long comment");
    assert.equal(selectFixBlock(debt), SketchBlock.B_RENAME_FILES);
});

test("test_Q_NEEDS_RENAMING_DEBT_CHECK_no_to_Q_NEEDS_SPLITTING_DEBT_CHECK", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.longFile.push("/r/a.ts: longer than the limit, 200 lines");
    assert.equal(selectFixBlock(debt), SketchBlock.B_SPLIT_FILES);
});

test("test_Q_NEEDS_SPLITTING_DEBT_CHECK_yes_to_B_SPLIT_FILES", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.longFile.push("/r/a.ts: longer than the limit, 200 lines");
    debt.functionName.push("/r/a.ts: x");
    assert.equal(selectFixBlock(debt), SketchBlock.B_SPLIT_FILES);
});

test("test_Q_NEEDS_SPLITTING_DEBT_CHECK_no_to_Q_RENAME_FUNCTIONS_CHECK", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.functionName.push("/r/a.ts: x");
    assert.equal(selectFixBlock(debt), SketchBlock.B_RENAME_FUNCTIONS);
});

test("test_Q_RENAME_FUNCTIONS_CHECK_yes_to_B_RENAME_FUNCTIONS", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.functionName.push("/r/a.ts: x");
    debt.longFunction.push("/r/a.ts: y");
    assert.equal(selectFixBlock(debt), SketchBlock.B_RENAME_FUNCTIONS);
});

test("test_Q_RENAME_FUNCTIONS_CHECK_no_to_Q_FUNCTION_BODY_TOO_LONG_CHECK", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.longFunction.push("/r/a.ts: y");
    assert.equal(selectFixBlock(debt), SketchBlock.B_REFACTOR_LONG_FUNCTIONS);
});

test("test_Q_FUNCTION_BODY_TOO_LONG_CHECK_yes_to_B_REFACTOR_LONG_FUNCTIONS", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.longFunction.push("/r/a.ts: y");
    debt.globalVariable.push("/r/a.ts: z");
    assert.equal(selectFixBlock(debt), SketchBlock.B_REFACTOR_LONG_FUNCTIONS);
});

test("test_Q_FUNCTION_BODY_TOO_LONG_CHECK_no_to_Q_GLOBAL_VARIABLES_DEBT_CHECK", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.globalVariable.push("/r/a.ts: z");
    assert.equal(selectFixBlock(debt), SketchBlock.B_CONVERT_GLOBAL_VARIABLES);
});

test("test_Q_GLOBAL_VARIABLES_DEBT_CHECK_yes_to_B_CONVERT_GLOBAL_VARIABLES", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.globalVariable.push("/r/a.ts: z");
    debt.testForm.push("/r/a.test.ts: w");
    assert.equal(selectFixBlock(debt), SketchBlock.B_CONVERT_GLOBAL_VARIABLES);
});

test("test_Q_GLOBAL_VARIABLES_DEBT_CHECK_no_to_Q_TEST_FILE_FORM_DEBT_CHECK", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.testForm.push("/r/a.test.ts: w");
    assert.equal(selectFixBlock(debt), SketchBlock.B_FIX_TEST_FILE_FORM_DEBT);
});

test("test_Q_TEST_FILE_FORM_DEBT_CHECK_yes_to_B_FIX_TEST_FILE_FORM_DEBT", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.testForm.push("/r/a.test.ts: w");
    debt.typeError.push("/r/a.ts: TS2322: x");
    assert.equal(selectFixBlock(debt), SketchBlock.B_FIX_TEST_FILE_FORM_DEBT);
});

// Old: type error debt had its own box, B_FIX_TYPE_CHECK_DEBT.
// test("test_Q_TEST_FILE_FORM_DEBT_CHECK_no_to_Q_TYPE_CHECK_DEBT_CHECK", () => {
//     const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
//     debt.typeError.push("/r/a.ts: TS2322: x");
//     assert.equal(selectFixBlock(debt), SketchBlock.B_FIX_TYPE_CHECK_DEBT);
// });
// test("test_Q_TYPE_CHECK_DEBT_CHECK_yes_to_B_FIX_TYPE_CHECK_DEBT", () => {
//     const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
//     debt.typeError.push("/r/a.ts: TS2322: x");
//     debt.other.push("/r/a.ts: long comment");
//     assert.equal(selectFixBlock(debt), SketchBlock.B_FIX_TYPE_CHECK_DEBT);
// });
test("test_type_error_debt_gets_the_other_debt_box", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.typeError.push("/r/a.ts: TS2322: x");
    assert.equal(selectFixBlock(debt), SketchBlock.B_FIX_OTHER_DEBT);
});

// test("test_Q_TYPE_CHECK_DEBT_CHECK_no_to_Q_ANY_OTHER_DEBT", () => {
test("test_Q_TEST_FILE_FORM_DEBT_CHECK_no_to_Q_ANY_OTHER_DEBT", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.other.push("/r/a.ts: long comment");
    assert.equal(selectFixBlock(debt), SketchBlock.B_FIX_OTHER_DEBT);
});

test("test_Q_ANY_OTHER_DEBT_yes_to_B_FIX_OTHER_DEBT", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    debt.other.push("/r/a.ts: missing test");
    assert.equal(selectFixBlock(debt), SketchBlock.B_FIX_OTHER_DEBT);
});

test("test_Q_ANY_OTHER_DEBT_no_to_B_GET_ALL_FILES_IN_REPO", () => {
    const debt = buildRunDebt({ files: {}, total: 0, details: {} }, [], [], [], []);
    assert.equal(selectFixBlock(debt), SketchBlock.B_GET_ALL_FILES_IN_REPO);
});
