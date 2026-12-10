#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { homedir } from "node:os";

import { isPlanEdit, buildReminder } from "./planFileReminder.ts";

function test_assert_plan_mode_does_not_make_a_non_plan_file_a_plan(): void {
    assert.equal(isPlanEdit({ permission_mode: "plan", cwd: "/x", tool_input: { file_path: "/x/notes.md" } }), false);
}

function test_assert_absolute_path_in_the_project_plans_folder(): void {
    assert.equal(isPlanEdit({ cwd: "/x", tool_input: { file_path: "/x/plans/a.md" } }), true);
}

function test_assert_relative_path_in_the_plans_folder(): void {
    assert.equal(isPlanEdit({ cwd: "/x", tool_input: { file_path: "plans/brief-3.md" } }), true);
}

function test_assert_a_plans_folder_outside_the_project_does_not_count(): void {
    assert.equal(isPlanEdit({ cwd: "/x", tool_input: { file_path: "/other/plans/a.md" } }), false);
}

function test_assert_a_nested_folder_named_plans_does_not_count(): void {
    assert.equal(isPlanEdit({ cwd: "/x", tool_input: { file_path: "/x/src/plans/a.md" } }), false);
}

function test_assert_a_folder_that_only_starts_with_plans_does_not_count(): void {
    assert.equal(isPlanEdit({ cwd: "/x", tool_input: { file_path: "/x/plans-old/a.md" } }), false);
}

function test_assert_a_dot_dot_path_that_leaves_the_plans_folder_does_not_count(): void {
    assert.equal(isPlanEdit({ cwd: "/x", tool_input: { file_path: "plans/../src/a.ts" } }), false);
}

function test_assert_notebook_edit_uses_notebook_path(): void {
    assert.equal(isPlanEdit({ cwd: "/x", tool_input: { notebook_path: "/x/plans/a.ipynb" } }), true);
    assert.equal(isPlanEdit({ cwd: "/x", tool_input: { notebook_path: "/x/src/a.ipynb" } }), false);
}

function test_assert_normal_edit(): void {
    assert.equal(isPlanEdit({ cwd: "/x", tool_input: { file_path: "/x/src/a.ts" } }), false);
}

function test_assert_no_file_path(): void {
    assert.equal(isPlanEdit({ cwd: "/x" }), false);
}

function test_assert_reminder_names_the_guide_path_from_env(): void {
    assert.ok(buildReminder({ settings: { CLAUDE_HOOKS_PLANNING_GUIDE_PATH: "/guides/planning.md" } }).includes("/guides/planning.md"));
}

function test_assert_tilde_in_the_guide_path_expands_to_the_home_folder(): void {
    const reminder = buildReminder({ settings: { CLAUDE_HOOKS_PLANNING_GUIDE_PATH: "~/guides/planning.md" } });
    assert.ok(reminder.includes(`${homedir()}/guides/planning.md`));
    assert.ok(!reminder.includes("~"));
}

function main(): void {
    test("plan mode does not make a non-plan file a plan", test_assert_plan_mode_does_not_make_a_non_plan_file_a_plan);
    test("absolute path in the project plans folder", test_assert_absolute_path_in_the_project_plans_folder);
    test("relative path in the plans folder", test_assert_relative_path_in_the_plans_folder);
    test("a plans folder outside the project does not count", test_assert_a_plans_folder_outside_the_project_does_not_count);
    test("a nested folder named plans does not count", test_assert_a_nested_folder_named_plans_does_not_count);
    test("a folder that only starts with plans does not count", test_assert_a_folder_that_only_starts_with_plans_does_not_count);
    test("a dot dot path that leaves the plans folder does not count", test_assert_a_dot_dot_path_that_leaves_the_plans_folder_does_not_count);
    test("notebook edit uses notebook_path", test_assert_notebook_edit_uses_notebook_path);
    test("normal edit", test_assert_normal_edit);
    test("no file path", test_assert_no_file_path);
    test("reminder names the guide path from env", test_assert_reminder_names_the_guide_path_from_env);
    test("tilde in the guide path expands to the home folder", test_assert_tilde_in_the_guide_path_expands_to_the_home_folder);
}

if (import.meta.main) {
    main();
}
