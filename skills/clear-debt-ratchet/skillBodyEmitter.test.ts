// The emitter prints the loop steps and starts each call with no old laps.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { basename } from "node:path";
import { buildSkillBody } from "./skillBodyEmitter.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { getLoopWorkflowCopyPath } from "./fixWorkflowFolder.ts";
// import { LapKind } from "./lapAction.ts";
import { readLapState, writeLapState } from "./lapState.ts";
import { buildLapState } from "./lapTestHelper.ts";
// import { buildBodyFromLog, createFolder, getCopyPath, getMaxFileLines, getOrderPath, getReportPath, getWritePath, writeDebtLog } from "./skillBodyTestHelper.ts";
import { createFolder, getMaxFileLines, writeDebtLog } from "./skillBodyTestHelper.ts";

// Obsolete: startLap.ts makes the log, so a missing log is not a stop.
// function assertMissingLogGivesOnlyDebtRatchetOrder(): void {
//     // build the body for a log that does not exist
//     const repo = createFolder();
//     const body = buildSkillBody("", repo, `${repo}/none.json`, getMaxFileLines());
//     // the body names /debt-ratchet and no script, and no copy is written
//     assert.ok(body.includes("/debt-ratchet"));
//     assert.equal(body.includes(".ts"), false);
//     assert.equal(body.includes(".workflow.js"), false);
//     assert.equal(existsSync(getCopyPath(repo)), false);
// }
// test("test_a missing log gives only the order to run /debt-ratchet", assertMissingLogGivesOnlyDebtRatchetOrder);

// Obsolete: the body does not read the log.
// function assertLogThatIsNotJsonThrows(): void {
//     const repo = createFolder();
//     writeFileSync(`${repo}/log.json`, "{");
//     function buildBodyFromBrokenLog(): string {
//         return buildSkillBody("", repo, `${repo}/log.json`, getMaxFileLines());
//     }
//     assert.throws(buildBodyFromBrokenLog, SyntaxError);
// }
// test("test_a log that is not JSON throws", assertLogThatIsNotJsonThrows);

function assertEveryRunAddsGitignoreLineOneTime(): void {
    // a run with no log and a run with no file to fix, in the same repo
    const repo = createFolder();
    buildSkillBody("", repo, `${repo}/none.json`, getMaxFileLines());
    writeDebtLog(repo, `${repo}/log.json`, [], []);
    buildSkillBody("", repo, `${repo}/log.json`, getMaxFileLines());
    assert.equal(readFileSync(`${repo}/.gitignore`, "utf8"), ".claude_hooks/clear-debt-ratchet/\n");
}
test("test_every_run_adds_the_gitignore_line_one_time", assertEveryRunAddsGitignoreLineOneTime);

// Obsolete: startLap.ts writes the workflow copy in each lap.
// function assertNoSplitFileWritesCopyAndGivesItsPath(): void {
//     const { body, repo, logPath } = buildBodyFromLog("", ["a.ts"], []);
//     // the copy exists and holds the absolute file path
//     assert.ok(readFileSync(getCopyPath(repo), "utf8").includes(JSON.stringify(`${repo}/a.ts`)));
//     // the body holds the ready Workflow input, the log path, the project folder and the real script paths
//     assert.ok(body.includes(JSON.stringify({ scriptPath: getCopyPath(repo) })));
//     assert.ok(body.includes(logPath));
//     assert.ok(body.includes(`\`${repo}\``));
//     assert.ok(body.includes(`bun "${getOrderPath()}" --renames`));
//     assert.ok(body.includes(`bun "${getReportPath()}"`));
//     // there is no command left that writes the copy
//     assert.equal(body.includes(getWritePath()), false);
// }
// test("test_no split file writes the copy and gives its path", assertNoSplitFileWritesCopyAndGivesItsPath);

// Obsolete: the emitter writes no workflow copy.
// function assertSecondRunWritesOverOldCopy(): void {
//     const { repo, logPath } = buildBodyFromLog("", ["old.ts"], []);
//     writeDebtLog(repo, logPath, ["new.ts"], []);
//     buildSkillBody("", repo, logPath, getMaxFileLines());
//     const copy = readFileSync(getCopyPath(repo), "utf8");
//     assert.ok(copy.includes("new.ts"));
//     assert.equal(copy.includes("old.ts"), false);
// }
// test("test_a second run writes over the old copy", assertSecondRunWritesOverOldCopy);

// Obsolete: the loop workflow runs the programs, the body names only the workflow copy.
// function assertSkillBodyNamesTheProgramPath(commandEnd: string): void {
//     const repo = createFolder();
//     const body = buildSkillBody("6 3", repo, `${repo}/log.json`, getMaxFileLines());
//     assert.ok(body.includes(`bun "${import.meta.dirname}/${commandEnd}`));
// }
// test("test_skill_body_names_the_start_lap_program_path", assertSkillBodyNamesTheProgramPath.bind(null, `startLap.ts" 6 3`));
// test("test_skill_body_names_the_check_lap_program_path", assertSkillBodyNamesTheProgramPath.bind(null, `checkLap.ts"`));

function assertSkillBodyWritesTheLoopCopyAndNamesIt(): void {
    // build the body for 6 helpers and 3 files for each helper
    const repo = createFolder();
    const body = buildSkillBody("6 3", repo, `${repo}/log.json`, getMaxFileLines());
    // the copy holds the numbers, and the body holds the ready Workflow input
    const copyPath = getLoopWorkflowCopyPath(readDebtPaths(repo).repoRoot);
    assert.ok(readFileSync(copyPath, "utf8").includes("const maxHelpers = 6\nconst filesPerAgent = 3\n"));
    assert.ok(body.includes(JSON.stringify({ scriptPath: copyPath })));
}
test("test_skill_body_writes_the_loop_copy_and_names_it", assertSkillBodyWritesTheLoopCopyAndNamesIt);

function assertSkillBodyWithoutADebtLogStillHasTheLoopSteps(): void {
    // a repo with no debt log
    const repo = createFolder();
    const body = buildSkillBody("", repo, `${repo}/none.json`, getMaxFileLines());
    // two numbered steps
    assert.equal(body.match(/^### Step \d+$/gm)?.length, 2);
}
test("test_skill_body_without_a_debt_log_still_has_the_loop_steps", assertSkillBodyWithoutADebtLogStillHasTheLoopSteps);

function assertBuildSkillBodyRemovesAnOldLapStateFile(): void {
    // a lap state that an earlier call left
    const repo = createFolder();
    writeLapState(repo, buildLapState({ lapCount: 1 }));
    buildSkillBody("", repo, `${repo}/none.json`, getMaxFileLines());
    assert.equal(readLapState(repo).lapCount, 0);
}
test("test_build_skill_body_removes_an_old_lap_state_file", assertBuildSkillBodyRemovesAnOldLapStateFile);

function assertScriptReadsCommandTextFromStdinAndPrintsOnlyBody(): void {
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
    // assert.ok(readFileSync(getCopyPath(repo), "utf8").includes("const maxHelpers = 6\n"));
    // assert.ok(run.stdout.includes(`startLap.ts" 6 1`));
    assert.ok(run.stdout.includes("clearDebtLoop.workflow.js"));
    assert.equal(existsSync(`${subfolder}/.claude_hooks`), false);
}
test("test_the script reads the command text from stdin and prints only the body", assertScriptReadsCommandTextFromStdinAndPrintsOnlyBody);
