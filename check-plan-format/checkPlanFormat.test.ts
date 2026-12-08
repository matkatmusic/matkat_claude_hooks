#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";

function getHookFile() {
    return `${import.meta.dirname}/checkPlanFormat.ts`;
}

function getValidPlan() {
    return { title: "A plan", sections: [{ id: "step-1", intent: "Fix it.", how: "Edit a.ts." }] };
}

function createPlansFolder(): string {
    const projectFolder = mkdtempSync(`${tmpdir()}/planFormat-`);
    mkdirSync(`${projectFolder}/plans`);
    return `${projectFolder}/plans`;
}

function executeHook(toolName: string, toolInput: Record<string, string>) {
    const input = JSON.stringify({ hook_event_name: "PreToolUse", tool_name: toolName, tool_input: toolInput });
    const hook = spawnSync("bun", [getHookFile()], { input, encoding: "utf8" });
    assert.equal(hook.status, 0, hook.stderr);
    const hasOutput = hook.stdout.trim() !== "";
    if (hasOutput)
        return JSON.parse(hook.stdout).hookSpecificOutput;
    return undefined;
}

function writePlanJson(plansFolder: string, plan: unknown) {
    return executeHook("Write", { file_path: `${plansFolder}/a.plan.json`, content: JSON.stringify(plan) });
}

function assertDeniesWriteOfMarkdownFileInPlansFolder() {
    // Steps: a Write targets plans/a.md.
    const output = executeHook("Write", { file_path: `${createPlansFolder()}/a.md`, content: "# plan" });
    // The hook denies it and names the .plan.json file to write instead.
    assert.equal(output.permissionDecision, "deny");
    assert.match(output.permissionDecisionReason, /a\.plan\.json/);
}

function assertDeniesEditOfMarkdownFileInPlansFolder() {
    const output = executeHook("Edit", { file_path: `${createPlansFolder()}/a.md`, old_string: "x", new_string: "y" });
    assert.equal(output.permissionDecision, "deny");
}

function assertAllowsMarkdownFileOutsidePlansFolder() {
    assert.equal(executeHook("Write", { file_path: "/work/docs/a.md", content: "# doc" }), undefined);
}

function assertAllowsMarkdownFileInClaudePlansFolderOfHome() {
    assert.equal(executeHook("Write", { file_path: `${homedir()}/.claude/plans/a.md`, content: "# plan" }), undefined);
}

function assertAllowsValidPlanJson() {
    assert.equal(writePlanJson(createPlansFolder(), getValidPlan()), undefined);
}

function assertDeniesPlanJsonThatIsNotValidJson() {
    const output = executeHook("Write", { file_path: `${createPlansFolder()}/a.plan.json`, content: "{not json" });
    assert.equal(output.permissionDecision, "deny");
}

function assertDeniesPlanJsonWithoutSections() {
    const output = writePlanJson(createPlansFolder(), { title: "A plan" });
    assert.equal(output.permissionDecision, "deny");
    assert.match(output.permissionDecisionReason, /sections/);
}

function assertDeniesPlanJsonWithSectionWithoutIntent() {
    const output = writePlanJson(createPlansFolder(), { title: "A plan", sections: [{ id: "step-1", how: "Edit a.ts." }] });
    assert.equal(output.permissionDecision, "deny");
    assert.match(output.permissionDecisionReason, /intent/);
}

function assertDeniesPlanJsonWithDuplicateSectionIds() {
    const section = { id: "step-1", intent: "Fix it.", how: "Edit a.ts." };
    const output = writePlanJson(createPlansFolder(), { title: "A plan", sections: [section, section] });
    assert.equal(output.permissionDecision, "deny");
    assert.match(output.permissionDecisionReason, /step-1/);
}

function assertAllowsJsonInPlansFolderThatIsNotAPlanFile() {
    const output = executeHook("Write", { file_path: `${createPlansFolder()}/papercuts-prune.json`, content: JSON.stringify([1, 2]) });
    assert.equal(output, undefined);
}

function assertChecksTheResultOfAnEditOfPlanJson() {
    // Steps: a valid plan file exists on disk.
    const plansFolder = createPlansFolder();
    writeFileSync(`${plansFolder}/a.plan.json`, JSON.stringify(getValidPlan()));
    const filePath = `${plansFolder}/a.plan.json`;
    // An edit that renames the "how" key leaves a section without how: denied.
    const badOutput = executeHook("Edit", { file_path: filePath, old_string: '"how"', new_string: '"hoo"' });
    assert.equal(badOutput.permissionDecision, "deny");
    // An edit that changes the title text keeps the plan valid: allowed.
    assert.equal(executeHook("Edit", { file_path: filePath, old_string: "A plan", new_string: "Another plan" }), undefined);
}

function main() {
    test("test_denies_write_of_markdown_file_in_plans_folder", assertDeniesWriteOfMarkdownFileInPlansFolder);
    test("test_denies_edit_of_markdown_file_in_plans_folder", assertDeniesEditOfMarkdownFileInPlansFolder);
    test("test_allows_markdown_file_outside_plans_folder", assertAllowsMarkdownFileOutsidePlansFolder);
    test("test_allows_markdown_file_in_claude_plans_folder_of_home", assertAllowsMarkdownFileInClaudePlansFolderOfHome);
    test("test_allows_valid_plan_json", assertAllowsValidPlanJson);
    test("test_denies_plan_json_that_is_not_valid_json", assertDeniesPlanJsonThatIsNotValidJson);
    test("test_denies_plan_json_without_sections", assertDeniesPlanJsonWithoutSections);
    test("test_denies_plan_json_with_section_without_intent", assertDeniesPlanJsonWithSectionWithoutIntent);
    test("test_denies_plan_json_with_duplicate_section_ids", assertDeniesPlanJsonWithDuplicateSectionIds);
    test("test_allows_json_in_plans_folder_that_is_not_a_plan_file", assertAllowsJsonInPlansFolderThatIsNotAPlanFile);
    test("test_checks_the_result_of_an_edit_of_plan_json", assertChecksTheResultOfAnEditOfPlanJson);
}

if (import.meta.main) {
    main();
}
