// The steps of the skill body for files to split and for no file to fix.
// Obsolete: the skill body now has the loop steps of skillBodyLoopSteps.ts. startLap.ts reads the log.
// import { test } from "node:test";
// import { strict as assert } from "node:assert";
// import { existsSync } from "node:fs";
// import { buildBodyFromLog, getCopyPath, getMaxFileLines, getOrderPath, getPromptsFolder, getReportPath, getWritePath } from "./skillBodyTestHelper.ts";
//
// function assertTwoSplitFilesAreListedAndNoCopyIsWritten(): void {
//     const { body, repo } = buildBodyFromLog("7", [], ["long one.ts", "b.ts"]);
//     assert.ok(body.includes(`\`${repo}/long one.ts\``));
//     assert.ok(body.includes(`\`${repo}/b.ts\``));
//     assert.ok(body.includes(String(getMaxFileLines())));
//     // the commands to run after the splits are complete
//     assert.ok(body.includes(`bun "${getReportPath()}"`));
//     assert.ok(body.includes(`bun "${getWritePath()}" 7 1`));
//     assert.ok(body.includes(JSON.stringify({ scriptPath: getCopyPath(repo) })));
//     assert.ok(body.includes(`rm -rf '${getPromptsFolder(repo)}'`));
//     assert.equal(existsSync(getCopyPath(repo)), false);
// }
// test("test_two split files are listed with absolute paths and no copy is written", assertTwoSplitFilesAreListedAndNoCopyIsWritten);
//
// function assertNoFileToFixWritesNoCopyAndKeepsRenameStep(): void {
//     const { body, repo } = buildBodyFromLog("", [], []);
//     assert.equal(existsSync(getCopyPath(repo)), false);
//     assert.equal(body.includes(".workflow.js"), false);
//     assert.ok(body.includes(`bun "${getOrderPath()}" --renames`));
// }
// test("test_no file to fix writes no copy and keeps the rename step", assertNoFileToFixWritesNoCopyAndKeepsRenameStep);
