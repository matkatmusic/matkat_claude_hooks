// The "Test rules" section of the instructions file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildBody, getComputingSkill, createPlugin, createRepo, createSkill } from "./skillBodyEmitterTestSupport.ts";
import { assertRootNameAfterTheTestLines, createPrintedTestFile, executePrintedCopyFolder, extractPrintedLines, readSection } from "./testRulesTextTestHelpers.ts";

test("test_printed_test_lines_run_and_collect_the_other_commands", { timeout: 30000 }, () => {
    // build the body for a skill
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    const body = buildBody(skillFolder, repo);
    // write the files that exist after the conversion
    writeFileSync(join(skillFolder, "skillBodyEmitter.ts"), "process.stdout.write('ok');\n");
    writeFileSync(join(skillFolder, "SKILL.md"), "allowed-tools: Bash(bun \"${CLAUDE_PLUGIN_ROOT}/skillBodyEmitter.ts\" *), Bash(bun \"${CLAUDE_SKILL_DIR}/other.ts\" *)\n");
    // run the printed lines as a test file would
    const testFile = createPrintedTestFile(repo, extractPrintedLines(body), "join", "console.log(JSON.stringify(commands));");
    const result = spawnSync("bun", [testFile], { encoding: "utf8" });
    // the lines run, and leave out the entry of the script itself
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), ["bun \"${CLAUDE_SKILL_DIR}/other.ts\""]);
});

test("test_the_test_rules_name_the_script_to_run", { timeout: 30000 }, () => {
    // build a full body
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    // the test rules name the script of the target skill
    const testRules = readSection(buildBody(skillFolder, repo), "## Test rules", "## Script rules");
    assert.ok(testRules.includes(`\`${join(skillFolder, "skillBodyEmitter.ts")}\``), testRules);
});

test("test_plugin_skill_test_lines_copy_the_skill_to_its_real_folder", { timeout: 30000 }, () => {
    // the skill is two folders below skills/, and the names have spaces
    const repo = createRepo();
    createPlugin(join(repo, "plugin"));
    const skillFolder = createSkill(join(repo, "plugin", "skills", "a group"), getComputingSkill());
    // the printed lines use the same folder path below the plugin
    assert.equal(executePrintedCopyFolder(buildBody(skillFolder, repo), repo, skillFolder), "skills/a group/skills/demo skill");
});

test("test_plugin_folder_skill_test_lines_copy_the_skill_to_the_plugin_root", { timeout: 30000 }, () => {
    // the plugin file is in the skill folder itself
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    createPlugin(skillFolder);
    // the copy folder is the copy of the plugin
    assert.equal(executePrintedCopyFolder(buildBody(skillFolder, repo), repo, skillFolder), "");
});

test("test_skill_outside_a_plugin_test_lines_copy_the_skill_below_skills", { timeout: 30000 }, () => {
    // the skill is in no plugin
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    // the copy folder is skills/<name>
    assert.equal(executePrintedCopyFolder(buildBody(skillFolder, repo), repo, skillFolder), "skills/demo skill");
});

test("test_plugin_skill_gets_the_plugin_root_name_after_the_test_lines", { timeout: 30000 }, () => {
    // the skill is in a plugin
    const repo = createRepo();
    createPlugin(join(repo, "plugin"));
    const body = buildBody(createSkill(join(repo, "plugin"), getComputingSkill()), repo);
    // the plugin root is the name to replace
    assertRootNameAfterTheTestLines(body, "CLAUDE_PLUGIN_ROOT", "CLAUDE_SKILL_DIR");
});

test("test_skill_outside_a_plugin_gets_the_skill_folder_name_after_the_test_lines", { timeout: 30000 }, () => {
    // the skill is in no plugin
    const repo = createRepo();
    const body = buildBody(createSkill(repo, getComputingSkill()), repo);
    // the skill folder is the name to replace
    assertRootNameAfterTheTestLines(body, "CLAUDE_SKILL_DIR", "CLAUDE_PLUGIN_ROOT");
});
