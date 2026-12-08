// The plugin folder and the git repository of the target skill.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { buildBody, getComputingSkill, createFolder, createRepo, createSkill, readPrintedCommand } from "./skillBodyEmitterTestSupport.ts";

function assertTwoRunsAddTheGitignoreLineOneTime(): void {
    // .gitignore exists with no last line break
    const repo = createRepo();
    writeFileSync(join(repo, ".gitignore"), "node_modules");
    const skillFolder = createSkill(repo, getComputingSkill());
    // run the build two times
    buildBody(skillFolder, repo);
    buildBody(skillFolder, repo);
    // the new line is there one time, on its own line
    assert.equal(readFileSync(join(repo, ".gitignore"), "utf8"), "node_modules\n.claude_hooks/skill-body-emitter/\n");
}

function assertSkillInAPluginGetsThePluginFolderInTheChatCommand(): void {
    // the skill is inside a plugin folder
    const repo = createRepo();
    mkdirSync(join(repo, "plugin", ".claude-plugin"), { recursive: true });
    writeFileSync(join(repo, "plugin", ".claude-plugin", "plugin.json"), "{}\n");
    const body = buildBody(createSkill(join(repo, "plugin"), getComputingSkill()), repo);
    // the chat command names that plugin folder
    assert.ok(readPrintedCommand(body, "tmux new-session ").includes(`--plugin-dir '${join(repo, "plugin")}'`), body);
}

function assertSkillOutsideAPluginGetsNoPluginFolderInTheChatCommand(): void {
    // the skill is in no plugin
    const repo = createRepo();
    const body = buildBody(createSkill(repo, getComputingSkill()), repo);
    // the chat command has no plugin flag
    assert.ok(!readPrintedCommand(body, "tmux new-session ").includes("--plugin-dir"), body);
}

function buildBodyOfSkillOutsideAGitRepository(): void {
    const skillFolder = createSkill(createFolder(), getComputingSkill());
    buildBody(skillFolder, dirname(skillFolder));
}

function assertSkillOutsideAGitRepositoryThrows(): void {
    // the skill is in a folder with no git repository, and the build throws and says why
    assert.throws(buildBodyOfSkillOutsideAGitRepository, /git repository/);
}

test("test_two_runs_add_the_gitignore_line_one_time", { timeout: 30000 }, assertTwoRunsAddTheGitignoreLineOneTime);
test("test_skill_in_a_plugin_gets_the_plugin_folder_in_the_chat_command", { timeout: 30000 }, assertSkillInAPluginGetsThePluginFolderInTheChatCommand);
test("test_skill_outside_a_plugin_gets_no_plugin_folder_in_the_chat_command", { timeout: 30000 }, assertSkillOutsideAPluginGetsNoPluginFolderInTheChatCommand);
test("test_skill_outside_a_git_repository_throws", { timeout: 30000 }, assertSkillOutsideAGitRepositoryThrows);
