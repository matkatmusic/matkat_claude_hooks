// No test, because the function starts a program the script could not name: - executeShell
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { createFolder, createPlugin, createRepo, createSkill } from "./skillBodyEmitterTestSupport.ts";

// function assertCreateFolderMakesAnExistingFolder(): void {
//     // make a folder
//     const folder = createFolder();
//     // the folder exists on disk
//     assert.ok(statSync(folder).isDirectory());
// }

// function assertCreateFolderUsesTheFixedNamePrefix(): void {
//     // make a folder
//     const folder = createFolder();
//     // the folder name starts with the fixed prefix
//     assert.ok(basename(folder).startsWith("emitter body "), folder);
// }

// function assertCreateFolderMakesADifferentFolderEachTime(): void {
//     // make two folders
//     const firstFolder = createFolder();
//     const secondFolder = createFolder();
//     // the two paths differ
//     assert.notEqual(firstFolder, secondFolder);
// }

// function assertCreateRepoMakesAGitFolder(): void {
//     // make a repo
//     const repo = createRepo();
//     // the repo holds a .git folder
//     assert.ok(statSync(join(repo, ".git")).isDirectory());
// }

// function assertCreateSkillWritesTheSkillText(): void {
//     // make a skill with known text
//     const parent = createFolder();
//     const skillFolder = createSkill(parent, "skill text\n");
//     // the SKILL.md file holds that text
//     assert.equal(readFileSync(join(skillFolder, "SKILL.md"), "utf8"), "skill text\n");
// }

// function assertCreateSkillUsesTheDefaultName(): void {
//     // make a skill without a name
//     const parent = createFolder();
//     const skillFolder = createSkill(parent, "x");
//     // the folder is parent/skills/demo skill
//     assert.equal(skillFolder, join(parent, "skills", "demo skill"));
// }

// function assertCreateSkillUsesAGivenName(): void {
//     // make a skill with a name that holds a space
//     const parent = createFolder();
//     const skillFolder = createSkill(parent, "x", "other name");
//     // the folder uses that name
//     assert.equal(skillFolder, join(parent, "skills", "other name"));
//     assert.ok(existsSync(join(skillFolder, "SKILL.md")));
// }

// function assertCreateSkillWorksWhenTheParentFolderIsDeep(): void {
//     // make a skill below a parent that does not exist yet
//     const parent = join(createFolder(), "a", "b", "c");
//     const skillFolder = createSkill(parent, "x");
//     // the file exists
//     assert.ok(existsSync(join(skillFolder, "SKILL.md")));
// }

// function assertCreatePluginWritesAnEmptyPluginJson(): void {
//     // make a plugin in a folder that does not exist yet
//     const folder = join(createFolder(), "new plugin");
//     createPlugin(folder);
//     // the manifest holds an empty object
//     assert.equal(readFileSync(join(folder, ".claude-plugin", "plugin.json"), "utf8"), "{}\n");
// }

// function assertCreatePluginWorksWhenTheFolderAlreadyExists(): void {
//     // make a plugin twice in the same folder
//     const folder = createFolder();
//     createPlugin(folder);
//     createPlugin(folder);
//     // the manifest still exists
//     assert.ok(existsSync(join(folder, ".claude-plugin", "plugin.json")));
// }

// function main(): void {
//     test("test_create_folder_makes_an_existing_folder", assertCreateFolderMakesAnExistingFolder);
//     test("test_create_folder_uses_the_fixed_name_prefix", assertCreateFolderUsesTheFixedNamePrefix);
//     test("test_create_folder_makes_a_different_folder_each_time", assertCreateFolderMakesADifferentFolderEachTime);
//     test("test_create_repo_makes_a_git_folder", assertCreateRepoMakesAGitFolder);
//     test("test_create_skill_writes_the_skill_text", assertCreateSkillWritesTheSkillText);
//     test("test_create_skill_uses_the_default_name", assertCreateSkillUsesTheDefaultName);
//     test("test_create_skill_uses_a_given_name", assertCreateSkillUsesAGivenName);
//     test("test_create_skill_works_when_the_parent_folder_is_deep", assertCreateSkillWorksWhenTheParentFolderIsDeep);
//     test("test_create_plugin_writes_an_empty_plugin_json", assertCreatePluginWritesAnEmptyPluginJson);
//     test("test_create_plugin_works_when_the_folder_already_exists", assertCreatePluginWorksWhenTheFolderAlreadyExists);
// }

// if (import.meta.main) {
//     main();
// }
