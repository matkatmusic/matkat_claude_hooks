// The TypeScript rename reaches methods and functions inside functions.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createRepo, readRepoFile } from "./renameDebtTestHelper.ts";
import { executeRenameProgram } from "./renameExportedFunctionTestHelpers.ts";
import { getTwoOwnersText } from "./renameNestedFunctionTestHelpers.ts";

test("test_a_top_level_function_with_no_export_gets_the_new_name", () => {
    const text = "function user_check() { return 1; }\nexport const total = user_check() + 1;\n";
    const repo = createRepo({ "mod.ts": text });
    const run = executeRenameProgram(repo, ["mod.ts", "user_check", "validateUser", "1"]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "mod.ts"), text.replaceAll("user_check", "validateUser"));
});

test("test_a_top_level_function_with_no_export_refuses_a_name_that_an_inner_function_uses", () => {
    const text = "function user_check() { return 1; }\nexport function getTotal() {\n    const validateUser = 2;\n    return user_check() + validateUser;\n}\n";
    const repo = createRepo({ "mod.ts": text });
    const run = executeRenameProgram(repo, ["mod.ts", "user_check", "validateUser", "1"]);
    assert.equal(run.status, 1, run.stderr);
    assert.ok(run.stderr.includes("already has the name validateUser"), run.stderr);
    assert.equal(readRepoFile(repo, "mod.ts"), text);
});

test("test_a_nested_function_and_its_uses_get_the_new_name", () => {
    const text = "export function outer() {\n    function user_check() { return 1; }\n    return user_check;\n}\n";
    const repo = createRepo({ "mod.ts": text });
    const run = executeRenameProgram(repo, ["mod.ts", "user_check", "validateUser"]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "mod.ts"), text.replaceAll("user_check", "validateUser"));
});

test("test_the_line_picks_one_of_two_nested_functions_with_the_same_name", () => {
    const repo = createRepo({ "mod.ts": getTwoOwnersText("user_check", "user_check") });
    const run = executeRenameProgram(repo, ["mod.ts", "user_check", "validateUser", "6"]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "mod.ts"), getTwoOwnersText("user_check", "validateUser"));
});

test("test_two_nested_functions_with_the_same_name_need_a_line", () => {
    const repo = createRepo({ "mod.ts": getTwoOwnersText("user_check", "user_check") });
    const run = executeRenameProgram(repo, ["mod.ts", "user_check", "validateUser"]);
    assert.equal(run.status, 1, run.stderr);
    assert.ok(run.stderr.includes("give the line"), run.stderr);
});

test("test_a_method_and_its_calls_in_another_file_get_the_new_name", () => {
    const text = "export class Box {\n    user_check() { return 1; }\n    openBox() { return this.user_check(); }\n}\n";
    const use = "import { Box } from './mod.ts';\nconst box = new Box();\nbox.user_check();\n";
    const repo = createRepo({ "mod.ts": text, "use.ts": use });
    const run = executeRenameProgram(repo, ["mod.ts", "user_check", "validateUser"]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "mod.ts"), text.replaceAll("user_check", "validateUser"));
    assert.equal(readRepoFile(repo, "use.ts"), use.replaceAll("user_check", "validateUser"));
});

test("test_a_new_name_that_the_owner_function_uses_is_refused", () => {
    const text = "export function outer() {\n    function user_check() { return 1; }\n    const validateUser = 2;\n    return user_check() + validateUser;\n}\n";
    const repo = createRepo({ "mod.ts": text });
    const run = executeRenameProgram(repo, ["mod.ts", "user_check", "validateUser"]);
    assert.equal(run.status, 1, run.stderr);
    assert.ok(run.stderr.includes("already has the name validateUser"), run.stderr);
    assert.equal(readRepoFile(repo, "mod.ts"), text);
});

test("test_a_nested_arrow_function_in_a_method_gets_the_new_name", () => {
    const text = "export class Box {\n    openBox() {\n        const user_check = () => 1;\n        return user_check();\n    }\n}\n";
    const repo = createRepo({ "mod.ts": text });
    const run = executeRenameProgram(repo, ["mod.ts", "user_check", "validateUser"]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "mod.ts"), text.replaceAll("user_check", "validateUser"));
});

test("test_an_override_also_renames_the_method_of_the_repo_base_class", () => {
    const text = "export class Base {\n    user_check() { return 1; }\n}\nexport class Box extends Base {\n    user_check() { return 2; }\n}\nBox.prototype.user_check();\n";
    const repo = createRepo({ "mod.ts": text });
    const run = executeRenameProgram(repo, ["mod.ts", "user_check", "validateUser", "5"]);
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readRepoFile(repo, "mod.ts"), text.replaceAll("user_check", "validateUser"));
});

test("test_a_method_that_overrides_a_library_method_is_refused", () => {
    const text = "export class Box extends Array<number> {\n    push() { return 1; }\n}\n";
    const repo = createRepo({ "mod.ts": text });
    const run = executeRenameProgram(repo, ["mod.ts", "push", "addItem"]);
    assert.equal(run.status, 1, run.stderr);
    assert.ok(run.stderr.includes("A library type declares push"), run.stderr);
});

test("test_a_method_of_each_object_is_refused", () => {
    const text = "export class Box implements Disposable {\n    [Symbol.dispose]() {}\n    toString() { return 'box'; }\n}\n";
    const repo = createRepo({ "mod.ts": text });
    const run = executeRenameProgram(repo, ["mod.ts", "toString", "getText"]);
    assert.equal(run.status, 1, run.stderr);
    assert.ok(run.stderr.includes("toString"), run.stderr);
    assert.equal(run.stderr.includes("    at "), false, run.stderr);
    assert.equal(readRepoFile(repo, "mod.ts"), text);
});
