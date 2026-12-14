// The emitter prints the loop steps and starts each call with no old laps.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { buildSkillBody } from "./skillBodyEmitter.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { getLoopWorkflowCopyPath } from "./fixWorkflowFolder.ts";
// import { readLapState, writeLapState } from "./lapState.ts";
// import { buildLapState } from "./lapTestHelper.ts";
import { createEmptyRunState, readRunState, writeRunState } from "./runState.ts";
import { createFolder, getMaxFileLines, writeDebtLog } from "./skillBodyTestHelper.ts";

// Obsolete: startLap.ts makes the log, so a missing log is not a stop.

// Obsolete: the body does not read the log.

test("test_every_run_adds_the_gitignore_line_one_time", () => {
    // a run with no log and a run with no file to fix, in the same repo
    const repo = createFolder();
    buildSkillBody("", repo, `${repo}/none.json`, getMaxFileLines());
    writeDebtLog(repo, `${repo}/log.json`, [], []);
    buildSkillBody("", repo, `${repo}/log.json`, getMaxFileLines());
    assert.equal(readFileSync(`${repo}/.gitignore`, "utf8"), ".claude_hooks/clear-debt-ratchet/\n");
});

// Obsolete: startLap.ts writes the workflow copy in each lap.

// Obsolete: the emitter writes no workflow copy.

// Obsolete: the loop workflow runs the programs, the body names only the workflow copy.

test("test_skill_body_writes_the_loop_copy_and_names_it", () => {
    // build the body for 6 helpers and 3 files for each helper
    const repo = createFolder();
    const body = buildSkillBody("6 3", repo, `${repo}/log.json`, getMaxFileLines());
    // the copy holds the numbers, and the body holds the ready Workflow input
    const copyPath = getLoopWorkflowCopyPath(readDebtPaths(repo).repoRoot);
    assert.ok(readFileSync(copyPath, "utf8").includes("const maxHelpers = 6\nconst filesPerAgent = 3\n"));
    assert.ok(body.includes(JSON.stringify({ scriptPath: copyPath })));
});

test("test_B_USER_INVOKES_CLEAR_DEBT_RATCHET_to_B_DEBT_FIXING_LOOP_START", () => {
    const repo = createFolder();
    buildSkillBody("2 3", repo, `${repo}/log.json`, getMaxFileLines());
    const copyPath = getLoopWorkflowCopyPath(readDebtPaths(repo).repoRoot);
    assert.ok(readFileSync(copyPath, "utf8").includes("startSketchLap.ts"));
});

test("test_the_skill_body_names_the_missing_tools_field_of_the_report", () => {
    const repo = createFolder();
    assert.ok(buildSkillBody("", repo, `${repo}/none.json`, getMaxFileLines()).includes("missingTools"));
});

test("test_skill_body_without_a_debt_log_still_has_the_loop_steps", () => {
    // a repo with no debt log
    const repo = createFolder();
    const body = buildSkillBody("", repo, `${repo}/none.json`, getMaxFileLines());
    // two numbered steps
    assert.equal(body.match(/^### Step \d+$/gm)?.length, 2);
});

// The lap state is turned off: the run state holds the lap count now.
// test("test_build_skill_body_removes_an_old_lap_state_file", () => {
//     // a lap state that an earlier call left
//     const repo = createFolder();
//     writeLapState(repo, buildLapState({ lapCount: 1 }));
//     buildSkillBody("", repo, `${repo}/none.json`, getMaxFileLines());
//     assert.equal(readLapState(repo).lapCount, 0);
// });
test("test_build_skill_body_removes_an_old_run_state_file", () => {
    // a run state that an earlier call left
    const repo = createFolder();
    writeRunState(repo, { ...createEmptyRunState(), lapCount: 1 });
    buildSkillBody("", repo, `${repo}/none.json`, getMaxFileLines());
    assert.equal(readRunState(repo).lapCount, 0);
});

test("test_skill_start_clears_old_answers", () => {
    // an answer file and a left for you file that an earlier call left
    const repo = createFolder();
    const folder = `${repo}/.claude_hooks/clear-debt-ratchet`;
    mkdirSync(`${folder}/answers`, { recursive: true });
    writeFileSync(`${folder}/answers/1.workflow.js`, "old\n");
    writeFileSync(`${folder}/leftForYou.txt`, "old\n");
    // the skill starts again
    buildSkillBody("", repo, `${repo}/none.json`, getMaxFileLines());
    // both are gone
    assert.equal(existsSync(`${folder}/answers/1.workflow.js`), false);
    assert.equal(existsSync(`${folder}/leftForYou.txt`), false);
});

test("test_the script reads the command text from stdin and prints only the body", () => {
    // a git repo with a debt log, and a session working folder below the git root
    const repo = createFolder();
    const subfolder = `${repo}/sub`;
    mkdirSync(subfolder);
    const { logPath, maxFileLines } = readDebtPaths(subfolder);
    writeDebtLog(repo, logPath, ["a.ts"], []);
    const run = spawnSync("bun", [`${import.meta.dirname}/skillBodyEmitter.ts`], { cwd: subfolder, input: "6\n", encoding: "utf8" });
    const expected = buildSkillBody("6", subfolder, logPath, maxFileLines);
    rmSync(logPath);
    assert.equal(run.stderr, "");
    assert.equal(run.stdout, expected);
    // the log and the project files use the git root, not the subfolder
    assert.equal(basename(logPath), `repo-${basename(repo)}.json`);
    assert.ok(run.stdout.includes("clearDebtLoop.workflow.js"));
    assert.equal(existsSync(`${subfolder}/.claude_hooks`), false);
});
