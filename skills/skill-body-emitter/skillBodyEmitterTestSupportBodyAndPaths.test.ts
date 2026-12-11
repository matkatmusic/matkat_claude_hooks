import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { assertStopped, buildBody, createRepo, createSkill, getBackupPath, getComputingSkill, getFullBodyMark, getInstructionsPath, getNewBodyPath, getPlainSkill } from "./skillBodyEmitterTestSupport.ts";

function assertBuildBodyReturnsTheFullBodyForAComputingSkill(): void {
    // build the body of a skill that computes a value
    const repo = createRepo();
    const body = buildBody(createSkill(repo, getComputingSkill()), repo);
    // the body is the full body
    assert.ok(body.includes(getFullBodyMark()), body);
}

function assertBuildBodyReturnsTheStopBodyForAPlainSkill(): void {
    // build the body of a skill with nothing to compute
    const repo = createRepo();
    const skillFolder = createSkill(repo, getPlainSkill());
    const body = buildBody(skillFolder, repo);
    // the body is the stop body
    assertStopped(body, repo, join(skillFolder, "SKILL.md"));
}

// function assertBuildBodyReadsTheInstructionsFileForAFullBody(): void {
//     // build the body of a skill that computes a value
//     const repo = createRepo();
//     const body = buildBody(createSkill(repo, getComputingSkill()), repo);
//     // the body equals the text of the instructions file
//     assert.equal(body, readFileSync(getInstructionsPath(repo), "utf8"));
// }

// function assertGetInstructionsPathHoldsTheFixedNames(): void {
//     // ask for the path
//     const repo = "/some/repo";
//     // the path has the fixed folder and file name
//     assert.equal(getInstructionsPath(repo), "/some/repo/.claude_hooks/skill-body-emitter/demo skill-instructions.md");
// }

// function assertGetBackupPathUsesTheDefaultName(): void {
//     // ask for the path without a name
//     const path = getBackupPath("/some/repo");
//     // the path uses the default skill name
//     assert.equal(path, "/some/repo/.claude_hooks/skill-body-emitter/demo skill-SKILL.md");
// }

// function assertGetBackupPathUsesAGivenName(): void {
//     // ask for the path with a name
//     const path = getBackupPath("/some/repo", "other");
//     // the path uses that name
//     assert.equal(path, "/some/repo/.claude_hooks/skill-body-emitter/other-SKILL.md");
// }

// function assertGetNewBodyPathUsesTheDefaultName(): void {
//     // ask for the path without a name
//     const path = getNewBodyPath("/some/repo");
//     // the path uses the default skill name
//     assert.equal(path, "/some/repo/.claude_hooks/skill-body-emitter/demo skill-new-body.md");
// }

// function assertGetNewBodyPathUsesAGivenName(): void {
//     // ask for the path with a name
//     const path = getNewBodyPath("/some/repo", "other");
//     // the path uses that name
//     assert.equal(path, "/some/repo/.claude_hooks/skill-body-emitter/other-new-body.md");
// }

function main(): void {
    test("test_build_body_returns_the_full_body_for_a_computing_skill", assertBuildBodyReturnsTheFullBodyForAComputingSkill);
    test("test_build_body_returns_the_stop_body_for_a_plain_skill", assertBuildBodyReturnsTheStopBodyForAPlainSkill);
//     test("test_build_body_reads_the_instructions_file_for_a_full_body", assertBuildBodyReadsTheInstructionsFileForAFullBody);
//     test("test_get_instructions_path_holds_the_fixed_names", assertGetInstructionsPathHoldsTheFixedNames);
//     test("test_get_backup_path_uses_the_default_name", assertGetBackupPathUsesTheDefaultName);
//     test("test_get_backup_path_uses_a_given_name", assertGetBackupPathUsesAGivenName);
//     test("test_get_new_body_path_uses_the_default_name", assertGetNewBodyPathUsesTheDefaultName);
//     test("test_get_new_body_path_uses_a_given_name", assertGetNewBodyPathUsesAGivenName);
}

if (import.meta.main) {
    main();
}
