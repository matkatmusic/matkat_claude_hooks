// The body builder helper of the /handoff-state skill body tests does what its name says.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { buildBodyIn, createFolder, createRepo, getSessionId } from "./skillBodyEmitterTestHelpers.ts";

function test_buildBodyIn_uses_the_fixed_stamp(): void {
    // Make a folder that is not a git repo.
    const folder = createFolder();
    // Build the body.
    const body = buildBodyIn(folder);
    // The body holds the stamp of 2026-01-05 at 07:03.
    assert.ok(body.includes("2026-01-05-0703"));
}

function test_buildBodyIn_uses_the_fixed_session_id(): void {
    // Make a folder that is not a git repo.
    const folder = createFolder();
    // Build the body.
    const body = buildBodyIn(folder);
    // The state file name holds the first 8 characters of the session id.
    assert.ok(body.includes(`2026-01-05-0703-${getSessionId().slice(0, 8)}.json`));
}

function test_buildBodyIn_uses_the_folder_as_project_root_when_it_is_not_a_repo(): void {
    // Make a folder that is not a git repo.
    const folder = createFolder();
    // Build the body.
    const body = buildBodyIn(folder);
    // The state file path starts with that folder.
    assert.ok(body.includes(`${folder}/.idleState/2026-01-05-0703-`));
}

function test_buildBodyIn_uses_the_repo_root_as_project_root_for_a_subfolder(): void {
    // Make a repo with a subfolder.
    const repo = createRepo();
    const subfolder = join(repo, "inner");
    mkdirSync(subfolder);
    // Build the body in the subfolder.
    const body = buildBodyIn(subfolder);
    // The state file path starts with the repo root, not with the subfolder.
    assert.ok(body.includes(`${repo}/.idleState/2026-01-05-0703-`));
    assert.ok(!body.includes(`${subfolder}/.idleState`));
}

function test_buildBodyIn_holds_the_template_text(): void {
    // Make a folder that is not a git repo.
    const folder = createFolder();
    // Build the body.
    const body = buildBodyIn(folder);
    // The body holds the section of the template.
    assert.ok(body.includes("## JSON template\n{"));
}

test("test_buildBodyIn_uses_the_fixed_stamp", test_buildBodyIn_uses_the_fixed_stamp);
test("test_buildBodyIn_uses_the_fixed_session_id", test_buildBodyIn_uses_the_fixed_session_id);
test("test_buildBodyIn_uses_the_folder_as_project_root_when_it_is_not_a_repo", test_buildBodyIn_uses_the_folder_as_project_root_when_it_is_not_a_repo);
test("test_buildBodyIn_uses_the_repo_root_as_project_root_for_a_subfolder", test_buildBodyIn_uses_the_repo_root_as_project_root_for_a_subfolder);
test("test_buildBodyIn_holds_the_template_text", test_buildBodyIn_holds_the_template_text);
