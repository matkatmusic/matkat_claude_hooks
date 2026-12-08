// The "Test rules" section of the instructions file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildBody, getComputingSkill, createPlugin, createRepo, createSkill } from "./skillBodyEmitterTestSupport.ts";

function readSection(body: string, heading: string, nextHeading: string): string {
    return body.slice(body.indexOf(`\n${heading}\n`), body.indexOf(`\n${nextHeading}\n`));
}

function extractPrintedLines(body: string): string {
    return body.split("```ts\nconst pluginRoot")[1]!.split("\n```")[0]!;
}

function createPrintedTestFile(repo: string, printedLines: string, pathImports: string, lastLine: string): string {
    const testFile = join(repo, "printed.ts");
    writeFileSync(testFile, `import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { ${pathImports} } from "node:path";
const pluginRoot${printedLines}
${lastLine}
`);
    return testFile;
}

function assertPrintedTestLinesRunAndCollectTheOtherCommands(): void {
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
}

function assertTheTestRulesNameTheScriptToRun(): void {
    // build a full body
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    // the test rules name the script of the target skill
    const testRules = readSection(buildBody(skillFolder, repo), "## Test rules", "## Script rules");
    assert.ok(testRules.includes(`\`${join(skillFolder, "skillBodyEmitter.ts")}\``), testRules);
}

// Runs the printed test lines and returns the copy folder, as a path below the copy of the plugin.
function executePrintedCopyFolder(body: string, repo: string, skillFolder: string): string {
    writeFileSync(join(skillFolder, "skillBodyEmitter.ts"), "process.stdout.write('ok');\n");
    const testFile = createPrintedTestFile(repo, extractPrintedLines(body), "join, relative", "process.stdout.write(relative(pluginRoot, skillFolder));");
    const result = spawnSync("bun", [testFile], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
}

function assertRootNameAfterTheTestLines(body: string, presentName: string, absentName: string): void {
    const testRules = readSection(body, "## Test rules", "## Script rules");
    const afterTheLines = testRules.split("```ts\nconst pluginRoot")[1]!.split("\n```")[1]!;
    assert.ok(afterTheLines.includes(`\`\${${presentName}}\``), afterTheLines);
    assert.ok(!afterTheLines.includes(`\`\${${absentName}}\``), afterTheLines);
}

function assertPluginSkillTestLinesCopyTheSkillToItsRealFolder(): void {
    // the skill is two folders below skills/, and the names have spaces
    const repo = createRepo();
    createPlugin(join(repo, "plugin"));
    const skillFolder = createSkill(join(repo, "plugin", "skills", "a group"), getComputingSkill());
    // the printed lines use the same folder path below the plugin
    assert.equal(executePrintedCopyFolder(buildBody(skillFolder, repo), repo, skillFolder), "skills/a group/skills/demo skill");
}

function assertPluginFolderSkillTestLinesCopyTheSkillToThePluginRoot(): void {
    // the plugin file is in the skill folder itself
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    createPlugin(skillFolder);
    // the copy folder is the copy of the plugin
    assert.equal(executePrintedCopyFolder(buildBody(skillFolder, repo), repo, skillFolder), "");
}

function assertSkillOutsideAPluginTestLinesCopyTheSkillBelowSkills(): void {
    // the skill is in no plugin
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    // the copy folder is skills/<name>
    assert.equal(executePrintedCopyFolder(buildBody(skillFolder, repo), repo, skillFolder), "skills/demo skill");
}

function assertPluginSkillGetsThePluginRootNameAfterTheTestLines(): void {
    // the skill is in a plugin
    const repo = createRepo();
    createPlugin(join(repo, "plugin"));
    const body = buildBody(createSkill(join(repo, "plugin"), getComputingSkill()), repo);
    // the plugin root is the name to replace
    assertRootNameAfterTheTestLines(body, "CLAUDE_PLUGIN_ROOT", "CLAUDE_SKILL_DIR");
}

function assertSkillOutsideAPluginGetsTheSkillFolderNameAfterTheTestLines(): void {
    // the skill is in no plugin
    const repo = createRepo();
    const body = buildBody(createSkill(repo, getComputingSkill()), repo);
    // the skill folder is the name to replace
    assertRootNameAfterTheTestLines(body, "CLAUDE_SKILL_DIR", "CLAUDE_PLUGIN_ROOT");
}

test("test_printed_test_lines_run_and_collect_the_other_commands", { timeout: 30000 }, assertPrintedTestLinesRunAndCollectTheOtherCommands);
test("test_the_test_rules_name_the_script_to_run", { timeout: 30000 }, assertTheTestRulesNameTheScriptToRun);
test("test_plugin_skill_test_lines_copy_the_skill_to_its_real_folder", { timeout: 30000 }, assertPluginSkillTestLinesCopyTheSkillToItsRealFolder);
test("test_plugin_folder_skill_test_lines_copy_the_skill_to_the_plugin_root", { timeout: 30000 }, assertPluginFolderSkillTestLinesCopyTheSkillToThePluginRoot);
test("test_skill_outside_a_plugin_test_lines_copy_the_skill_below_skills", { timeout: 30000 }, assertSkillOutsideAPluginTestLinesCopyTheSkillBelowSkills);
test("test_plugin_skill_gets_the_plugin_root_name_after_the_test_lines", { timeout: 30000 }, assertPluginSkillGetsThePluginRootNameAfterTheTestLines);
test("test_skill_outside_a_plugin_gets_the_skill_folder_name_after_the_test_lines", { timeout: 30000 }, assertSkillOutsideAPluginGetsTheSkillFolderNameAfterTheTestLines);
