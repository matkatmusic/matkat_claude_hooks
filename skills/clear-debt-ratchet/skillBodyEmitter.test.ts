// The emitter turns the debt log into the skill body and writes the workflow copy.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { buildSkillBody } from "./skillBodyEmitter.ts";
import { readDebtPaths } from "./orderDebtFixes.ts";
import { buildBodyFromLog, createFolder, getCopyPath, getMaxFileLines, getOrderPath, getPromptsFolder, getReportPath, getWritePath, writeDebtLog } from "./skillBodyTestHelper.ts";

function assertMissingLogGivesOnlyDebtRatchetOrder(): void {
    // build the body for a log that does not exist
    const repo = createFolder();
    const body = buildSkillBody("", repo, `${repo}/none.json`, getMaxFileLines());
    // the body names /debt-ratchet and no script, and no copy is written
    assert.ok(body.includes("/debt-ratchet"));
    assert.equal(body.includes(".ts"), false);
    assert.equal(body.includes(".workflow.js"), false);
    assert.equal(existsSync(getCopyPath(repo)), false);
}
test("test_a missing log gives only the order to run /debt-ratchet", assertMissingLogGivesOnlyDebtRatchetOrder);

function assertLogThatIsNotJsonThrows(): void {
    const repo = createFolder();
    writeFileSync(`${repo}/log.json`, "{");
    function buildBodyFromBrokenLog(): string {
        return buildSkillBody("", repo, `${repo}/log.json`, getMaxFileLines());
    }
    assert.throws(buildBodyFromBrokenLog, SyntaxError);
}
test("test_a log that is not JSON throws", assertLogThatIsNotJsonThrows);

function assertEveryRunAddsGitignoreLineOneTime(): void {
    // a run with no log and a run with no file to fix, in the same repo
    const repo = createFolder();
    buildSkillBody("", repo, `${repo}/none.json`, getMaxFileLines());
    writeDebtLog(repo, `${repo}/log.json`, [], []);
    buildSkillBody("", repo, `${repo}/log.json`, getMaxFileLines());
    assert.equal(readFileSync(`${repo}/.gitignore`, "utf8"), ".claude_hooks/clear-debt-ratchet/\n");
}
test("test_every_run_adds_the_gitignore_line_one_time", assertEveryRunAddsGitignoreLineOneTime);

function assertNoSplitFileWritesCopyAndGivesItsPath(): void {
    const { body, repo, logPath } = buildBodyFromLog("", ["a.ts"], []);
    // the copy exists and holds the absolute file path
    assert.ok(readFileSync(getCopyPath(repo), "utf8").includes(JSON.stringify(`${repo}/a.ts`)));
    // the body holds the ready Workflow input, the log path, the project folder and the real script paths
    assert.ok(body.includes(JSON.stringify({ scriptPath: getCopyPath(repo) })));
    assert.ok(body.includes(logPath));
    assert.ok(body.includes(`\`${repo}\``));
    assert.ok(body.includes(`bun "${getOrderPath()}" --renames`));
    assert.ok(body.includes(`bun "${getReportPath()}"`));
    // there is no command left that writes the copy
    assert.equal(body.includes(getWritePath()), false);
}
test("test_no split file writes the copy and gives its path", assertNoSplitFileWritesCopyAndGivesItsPath);

function assertTwoSplitFilesAreListedAndNoCopyIsWritten(): void {
    const { body, repo } = buildBodyFromLog("7", [], ["long one.ts", "b.ts"]);
    assert.ok(body.includes(`\`${repo}/long one.ts\``));
    assert.ok(body.includes(`\`${repo}/b.ts\``));
    assert.ok(body.includes(String(getMaxFileLines())));
    // the commands to run after the splits are complete
    assert.ok(body.includes(`bun "${getReportPath()}"`));
    assert.ok(body.includes(`bun "${getWritePath()}" 7 1`));
    assert.ok(body.includes(JSON.stringify({ scriptPath: getCopyPath(repo) })));
    assert.ok(body.includes(`rm -rf '${getPromptsFolder(repo)}'`));
    assert.equal(existsSync(getCopyPath(repo)), false);
}
test("test_two split files are listed with absolute paths and no copy is written", assertTwoSplitFilesAreListedAndNoCopyIsWritten);

function assertNoFileToFixWritesNoCopyAndKeepsRenameStep(): void {
    const { body, repo } = buildBodyFromLog("", [], []);
    assert.equal(existsSync(getCopyPath(repo)), false);
    assert.equal(body.includes(".workflow.js"), false);
    assert.ok(body.includes(`bun "${getOrderPath()}" --renames`));
}
test("test_no file to fix writes no copy and keeps the rename step", assertNoFileToFixWritesNoCopyAndKeepsRenameStep);

function assertSecondRunWritesOverOldCopy(): void {
    const { repo, logPath } = buildBodyFromLog("", ["old.ts"], []);
    writeDebtLog(repo, logPath, ["new.ts"], []);
    buildSkillBody("", repo, logPath, getMaxFileLines());
    const copy = readFileSync(getCopyPath(repo), "utf8");
    assert.ok(copy.includes("new.ts"));
    assert.equal(copy.includes("old.ts"), false);
}
test("test_a second run writes over the old copy", assertSecondRunWritesOverOldCopy);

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
    // the log and the copy use the git root, not the subfolder
    assert.equal(basename(logPath), `repo-${basename(repo)}.json`);
    assert.ok(readFileSync(getCopyPath(repo), "utf8").includes("const maxHelpers = 6\n"));
    assert.equal(existsSync(`${subfolder}/.claude_hooks`), false);
}
test("test_the script reads the command text from stdin and prints only the body", assertScriptReadsCommandTextFromStdinAndPrintsOnlyBody);
