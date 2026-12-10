// The build reads each typed path form and saves a copy of SKILL.md.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildBody, getComputingSkill, createRepo, createSkill, getBackupPath } from "./skillBodyEmitterTestSupport.ts";

function assertBackupIsEqualToTheSkillFileByteForByte(): void {
    // SKILL.md has Windows line ends, a non-ASCII letter, trailing spaces and no last line break
    const repo = createRepo();
    const skillFolder = createSkill(repo, "---\r\nname: demo\r\n---\r\ncafé !`date`  \r\nno last line break");
    // run the build
    buildBody(skillFolder, repo);
    // the copy has the same bytes
    assert.deepEqual(readFileSync(getBackupPath(repo)), readFileSync(join(skillFolder, "SKILL.md")));
}

function assertSecondRunWritesTheNewSkillTextToTheBackup(): void {
    // a first run makes the copy
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    buildBody(skillFolder, repo);
    // SKILL.md changes, then a second run
    writeFileSync(join(skillFolder, "SKILL.md"), `${getComputingSkill()}changed\n`);
    buildBody(skillFolder, repo);
    // the copy holds the new text
    assert.equal(readFileSync(getBackupPath(repo), "utf8"), `${getComputingSkill()}changed\n`);
}

function assertAllTypedPathFormsNameTheSameSkill(): void {
    // build the body with the full folder path
    const repo = createRepo();
    const skillFolder = createSkill(repo, getComputingSkill());
    const expectedBody = buildBody(skillFolder, repo);
    // each other way to type the same skill gives the same body
    const typedForms = [`${skillFolder}/`, `${skillFolder}/SKILL.md`, "skills/demo skill", "./skills/demo skill/SKILL.md", `"${skillFolder}"`, `'skills/demo skill'`, `  ${skillFolder}  \n`];
    for (const typedText of typedForms)
        assert.equal(buildBody(typedText, repo), expectedBody, typedText);
}

test("test_backup_is_equal_to_the_skill_file_byte_for_byte", { timeout: 30000 }, assertBackupIsEqualToTheSkillFileByteForByte);

test("test_second_run_writes_the_new_skill_text_to_the_backup", { timeout: 30000 }, assertSecondRunWritesTheNewSkillTextToTheBackup);

test("test_all_typed_path_forms_name_the_same_skill", { timeout: 30000 }, assertAllTypedPathFormsNameTheSameSkill);
