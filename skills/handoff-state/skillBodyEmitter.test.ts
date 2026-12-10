// The emitter prints the whole /handoff-state skill body with every value filled in.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { buildSkillBody } from "./skillBodyEmitter.ts";
import { buildBodyIn, createFolder, createRepo, executeGit, getEmitterPath, getSessionId, getTemplatePath } from "./skillBodyEmitterTestHelpers.ts";

function assertDefaultPathIsInRoot(workingFolder: string, projectRoot: string): void {
    const body = buildBodyIn(workingFolder);
    const defaultPath = `${projectRoot}/.idleState/2026-01-05-0703-abcdef12.json`;
    assert.ok(body.includes(`\`${defaultPath}\``), body);
}

function assertBodyHoldsNoUnreplacedValue(): void {
    const body = buildBodyIn(createRepo());
    assert.ok(!body.includes("${"), body);
    assert.ok(!body.includes("$ARGUMENTS"), body);
    assert.ok(!body.includes("!`"), body);
}

function assertSubfolderUsesTheRepositoryRoot(): void {
    const repo = createRepo();
    const subfolder = join(repo, "inner");
    mkdirSync(subfolder);
    assertDefaultPathIsInRoot(subfolder, repo);
}

function assertSubmoduleUsesItsOwnRoot(): void {
    const repo = createRepo();
    executeGit(repo, ["submodule", "--quiet", "add", createRepo(), "lib"]);
    assertDefaultPathIsInRoot(join(repo, "lib"), join(repo, "lib"));
}

function assertLinkedWorktreeUsesItsOwnRoot(): void {
    const worktree = join(createFolder(), "tree");
    executeGit(createRepo(), ["worktree", "add", "-q", "-b", "side", worktree]);
    assertDefaultPathIsInRoot(worktree, worktree);
}

function assertFolderOutsideARepositoryIsTheRoot(): void {
    const folder = createFolder();
    assertDefaultPathIsInRoot(folder, folder);
}

function assertStampUsesLocalTime(): void {
    // 2026-01-01 00:00 UTC is 14:00 on the same day at UTC+14
    const snippet = `import { buildSkillBody } from ${JSON.stringify(getEmitterPath())};
console.log(buildSkillBody(${JSON.stringify(getSessionId())}, "/", new Date("2026-01-01T00:00:00Z"), ${JSON.stringify(getTemplatePath())}));`;
    const env = { ...process.env, TZ: "Pacific/Kiritimati" };
    const result = spawnSync(process.execPath, ["-e", snippet], { env, encoding: "utf8" });
    assert.match(result.stdout, /2026-01-01-1400-abcdef12\.json/, result.stderr);
}

function assertBodyHoldsTheTemplateFile(): void {
    const body = buildBodyIn(createRepo());
    assert.ok(body.includes(readFileSync(getTemplatePath(), "utf8").trim()), body);
}

function buildBodyWithoutASessionId(): void {
    buildSkillBody("", createRepo(), new Date(), getTemplatePath());
}

function assertEmptySessionIdThrows(): void {
    assert.throws(buildBodyWithoutASessionId, /session id/);
}

function assertScriptWithoutASessionIdFails(): void {
    const result = spawnSync(process.execPath, [getEmitterPath()], { cwd: createRepo(), encoding: "utf8" });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /session id/);
}

function buildBodyWithoutATemplate(): void {
    buildSkillBody(getSessionId(), createRepo(), new Date(), join(createFolder(), "missing.json"));
}

function assertMissingTemplateThrows(): void {
    assert.throws(buildBodyWithoutATemplate, /missing\.json/);
}

function assertChatLogPathHoldsTheSessionId(): void {
    const body = buildBodyIn(createRepo());
    assert.ok(body.includes(`~/.claude/projects/*/${getSessionId()}.jsonl`), body);
}

// These tests start processes: on a busy machine they can pass the 5 second default limit.
test("test_body_holds_no_unreplaced_value", { timeout: 30000 }, assertBodyHoldsNoUnreplacedValue);
test("test_subfolder_uses_the_repository_root", { timeout: 30000 }, assertSubfolderUsesTheRepositoryRoot);
test("test_submodule_uses_its_own_root", { timeout: 30000 }, assertSubmoduleUsesItsOwnRoot);
test("test_linked_worktree_uses_its_own_root", { timeout: 30000 }, assertLinkedWorktreeUsesItsOwnRoot);
test("test_folder_outside_a_repository_is_the_root", { timeout: 30000 }, assertFolderOutsideARepositoryIsTheRoot);
test("test_stamp_uses_local_time", { timeout: 30000 }, assertStampUsesLocalTime);
test("test_body_holds_the_template_file", { timeout: 30000 }, assertBodyHoldsTheTemplateFile);
test("test_empty_session_id_throws", { timeout: 30000 }, assertEmptySessionIdThrows);
test("test_script_without_a_session_id_fails", { timeout: 30000 }, assertScriptWithoutASessionIdFails);
test("test_missing_template_throws", { timeout: 30000 }, assertMissingTemplateThrows);
test("test_chat_log_path_holds_the_session_id", { timeout: 30000 }, assertChatLogPathHoldsTheSessionId);
