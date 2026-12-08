// The "New SKILL.md" section of the instructions file.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { buildBody, createPlugin, createRepo, createSkill, getComputingSkill } from "./skillBodyEmitterTestSupport.ts";

function assertNewSkillBlock(body: string, scriptPath: string): void {
    const section = body.slice(body.indexOf("\n## New SKILL.md\n"));
    const blockLines: string[] = [];
    for (const match of section.matchAll(/^bun ".*$/gm))
        blockLines.push(match[0]);
    assert.deepEqual(blockLines, [`bun "${scriptPath}" <<'HEREDOC'`], section);
    const entries: string[] = [];
    for (const match of section.matchAll(/Bash\(bun [^`]*\)/g))
        entries.push(match[0]);
    assert.deepEqual(entries, [`Bash(bun "${scriptPath}" *)`], section);
}

function assertSkillOutsideAPluginGetsOnlyTheSkillFolderBlock(): void {
    // the skill is in no plugin
    const repo = createRepo();
    const body = buildBody(createSkill(repo, getComputingSkill()), repo);
    // one block and one entry, both with the skill folder name of Claude Code
    assertNewSkillBlock(body, "${CLAUDE_SKILL_DIR}/skillBodyEmitter.ts");
}

function assertPluginSkillGetsOnlyThePluginBlockWithItsRealFolder(): void {
    // the skill is two folders below skills/, and the names have spaces
    const repo = createRepo();
    createPlugin(join(repo, "plugin"));
    const body = buildBody(createSkill(join(repo, "plugin", "skills", "a group"), getComputingSkill()), repo);
    // one block and one entry, both with the folder path below the plugin
    assertNewSkillBlock(body, "${CLAUDE_PLUGIN_ROOT}/skills/a group/skills/demo skill/skillBodyEmitter.ts");
}

function assertSkillFolderThatIsThePluginFolderGetsNoExtraSlash(): void {
    // the plugin file is in the skill folder itself
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    createPlugin(skillFolder);
    // the path has one slash
    assertNewSkillBlock(buildBody(skillFolder, repo), "${CLAUDE_PLUGIN_ROOT}/skillBodyEmitter.ts");
}

test("test_skill_outside_a_plugin_gets_only_the_skill_folder_block", { timeout: 30000 }, assertSkillOutsideAPluginGetsOnlyTheSkillFolderBlock);
test("test_plugin_skill_gets_only_the_plugin_block_with_its_real_folder", { timeout: 30000 }, assertPluginSkillGetsOnlyThePluginBlockWithItsRealFolder);
test("test_skill_folder_that_is_the_plugin_folder_gets_no_extra_slash", { timeout: 30000 }, assertSkillFolderThatIsThePluginFolderGetsNoExtraSlash);
