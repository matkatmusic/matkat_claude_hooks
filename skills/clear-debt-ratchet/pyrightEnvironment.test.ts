// pyright reads the packages of the checked project from its .venv.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { symlinkSync, writeFileSync } from "node:fs";
import { executePythonChecks, listPythonPaths } from "./pythonChecks.ts";
import { createFolder, createVirtualEnvironment, listImportMessages } from "./pyrightEnvironmentTestHelpers.ts";

test("test_executePythonChecks_finds_a_package_of_the_project_venv", { timeout: 60000 }, async () => {
    const repo = createFolder("venv-project-");
    createVirtualEnvironment(repo);
    assert.deepEqual(await listImportMessages(repo, "venvonlypackage"), []);
});

test("test_executePythonChecks_finds_a_package_of_a_linked_venv", { timeout: 60000 }, async () => {
    const owner = createFolder("venv-owner-");
    createVirtualEnvironment(owner);
    const repo = createFolder("venv-worktree-");
    symlinkSync(`${owner}/.venv`, `${repo}/.venv`);
    assert.deepEqual(await listImportMessages(repo, "venvonlypackage"), []);
});

test("test_executePythonChecks_finds_a_venv_package_in_a_path_with_a_space", { timeout: 60000 }, async () => {
    const repo = createFolder("venv project with spaces-");
    createVirtualEnvironment(repo);
    assert.deepEqual(await listImportMessages(repo, "venvonlypackage"), []);
});

test("test_executePythonChecks_reports_a_package_that_the_project_venv_does_not_have", { timeout: 60000 }, async () => {
    const repo = createFolder("venv-project-");
    createVirtualEnvironment(repo);
    const messages = await listImportMessages(repo, "reallymissingpackage");
    assert.equal(messages.length, 1);
    assert.ok(messages[0].includes("reallymissingpackage"));
});

test("test_executePythonChecks_reports_a_missing_package_in_a_project_with_no_venv", { timeout: 60000 }, async () => {
    const repo = createFolder("no-venv-");
    const messages = await listImportMessages(repo, "venvonlypackage");
    assert.equal(messages.length, 1);
    assert.ok(messages[0].includes("venvonlypackage"));
});

// A pyright run would report the broken file.
test("test_executePythonChecks_does_not_run_pyright_for_a_typescript_only_project", { timeout: 60000 }, async () => {
    const repo = createFolder("typescript-only-");
    execFileSync("git", ["init", "-q"], { cwd: repo });
    writeFileSync(`${repo}/a.ts`, "const broken: number = \"text\";\n");
    createVirtualEnvironment(repo);
    execFileSync("git", ["add", "a.ts"], { cwd: repo });
    assert.deepEqual(await executePythonChecks(repo, listPythonPaths(repo), true), []);
});
