// The stop checks of the target skill.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { assertStopped, buildBody, getComputingSkill, createFolder, createRepo, createSkill, getFullBodyMark, getBackupPath, getPlainSkill } from "./skillBodyEmitterTestSupport.ts";

test("test_no_typed_path_gives_the_stop_body", { timeout: 30000 }, () => {
    // the user types only an empty line
    const repo = createRepo();
    // the body says stop, and nothing is copied or changed
    assertStopped(buildBody("\n", repo), repo, "");
});

test("test_path_that_does_not_exist_gives_the_stop_body", { timeout: 30000 }, () => {
    // the user types a path with no folder behind it
    const repo = createRepo();
    // the stop body names the full path
    assertStopped(buildBody("missing/skill", repo), repo, join(repo, "missing", "skill"));
});

test("test_folder_without_a_skill_file_gives_the_stop_body", { timeout: 30000 }, () => {
    // a folder exists, with no SKILL.md in it
    const repo = createRepo();
    mkdirSync(join(repo, "empty"));
    // the stop body names the folder
    assertStopped(buildBody("empty", repo), repo, join(repo, "empty"));
});

test("test_a_file_that_is_not_the_skill_file_gives_the_stop_body", { timeout: 30000 }, () => {
    // the user types the path of another file
    const repo = createRepo();
    writeFileSync(join(repo, "notes.md"), "text\n");
    // the stop body names that file
    assertStopped(buildBody("notes.md", repo), repo, join(repo, "notes.md"));
});

test("test_skill_in_the_plugin_cache_gives_the_stop_body", { timeout: 30000 }, () => {
    // a skill is below the plugin cache folder
    const repo = createRepo();
    const skillFolder = createSkill(join(repo, "plugins", "cache", "p"), getComputingSkill());
    // the stop body names the skill folder
    assertStopped(buildBody(skillFolder, repo, join(repo, "plugins", "cache")), repo, skillFolder);
});

test("test_link_into_the_plugin_cache_gives_the_stop_body", { timeout: 30000 }, () => {
    // a link outside the cache points to a skill inside the cache
    const repo = createRepo();
    const cacheRoot = createFolder();
    const link = join(repo, "linked");
    symlinkSync(createSkill(cacheRoot, getComputingSkill()), link);
    // the link stops too
    assertStopped(buildBody(link, repo, cacheRoot), repo, link);
});

test("test_skill_that_already_runs_the_emitter_gives_the_stop_body", { timeout: 30000 }, () => {
    // SKILL.md holds a block that runs the emitter
    const repo = createRepo();
    const skillFolder = createSkill(repo, "---\nname: demo\n---\n```!\nbun \"${CLAUDE_SKILL_DIR}/skillBodyEmitter.ts\"\n```\n");
    // the skill is already converted
    assertStopped(buildBody(skillFolder, repo), repo, skillFolder);
});

test("test_emitter_file_that_the_skill_does_not_run_gives_the_stop_body", { timeout: 30000 }, () => {
    // a script file exists, but SKILL.md does not run it
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    writeFileSync(join(skillFolder, "skillBodyEmitter.ts"), "export {};\n");
    // the stop body names the script file
    assertStopped(buildBody(skillFolder, repo), repo, join(skillFolder, "skillBodyEmitter.ts"));
});

test("test_emitter_name_in_prose_does_not_stop", { timeout: 30000 }, () => {
    // SKILL.md only talks about the script name
    const repo = createRepo();
    const skillFolder = createSkill(repo, "---\nname: demo\n---\nA `skillBodyEmitter.ts` file is a script. !`date`\n");
    // the full body comes
    assert.ok(buildBody(skillFolder, repo).includes(getFullBodyMark()));
});

test("test_skill_with_nothing_to_compute_gives_the_stop_body", { timeout: 30000 }, () => {
    // the only ${...} is in the frontmatter, so the skill text has nothing to compute
    const repo = createRepo();
    const skillFolder = createSkill(repo, getPlainSkill());
    // the body says stop, and nothing is copied or changed
    assertStopped(buildBody(skillFolder, repo), repo, join(skillFolder, "SKILL.md"));
});

test("test_the_nothing_to_compute_body_names_the_force_command", { timeout: 30000 }, () => {
    // a skill with nothing to compute
    const repo = createRepo();
    const skillFolder = createSkill(repo, getPlainSkill());
    // the stop body gives the command that converts the skill anyway
    assert.ok(buildBody(skillFolder, repo).includes(`/skill-body-emitter ${skillFolder} --force`));
});

test("test_force_gives_the_full_body_for_a_skill_with_nothing_to_compute", { timeout: 30000 }, () => {
    // a skill with nothing to compute
    const repo = createRepo();
    const skillFolder = createSkill(repo, getPlainSkill());
    // --force after or before the path, with or without quotes
    for (const typedText of [`${skillFolder} --force`, `--force ${skillFolder}`, `"${skillFolder}"  --force\n`]) {
        const body = buildBody(typedText, repo);
        // the full body comes, and the copy is made
        assert.ok(body.includes(getFullBodyMark()), body);
        assert.ok(existsSync(getBackupPath(repo)), typedText);
    }
});

test("test_force_does_not_pass_the_other_stop_checks", { timeout: 30000 }, () => {
    // a script file exists, but SKILL.md does not run it
    const repo = createRepo();
    const skillFolder = createSkill(repo, getPlainSkill());
    writeFileSync(join(skillFolder, "skillBodyEmitter.ts"), "export {};\n");
    // the stop stays, with --force and with --force alone
    assertStopped(buildBody(`${skillFolder} --force`, repo), repo, join(skillFolder, "skillBodyEmitter.ts"));
    assertStopped(buildBody("--force", repo), repo, "");
});
