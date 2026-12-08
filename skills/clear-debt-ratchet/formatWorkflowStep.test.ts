// Obsolete: checkLap.ts --last now removes the prompts folder, and the skill body has no rm command.
// import { test } from "node:test";
// import { strict as assert } from "node:assert";
// import { spawnSync } from "node:child_process";
// import { existsSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
// import { tmpdir } from "node:os";
// import { buildSkillBody } from "./skillBodyEmitter.ts";
//
// function getMaxFileLines(): number {
//     return 100;
// }
//
// // A new git repo outside dotfiles.
// function createFolder(): string {
//     const folder = realpathSync(mkdtempSync(`${tmpdir()}/clear debt body-`));
//     spawnSync("git", ["init", "-q"], { cwd: folder });
//     return folder;
// }
//
// // Creates each source file. Each has one debt item; a path in longPaths is over the line limit.
// function writeDebtLog(repo: string, logPath: string, shortPaths: string[], longPaths: string[]): void {
//     const files: Record<string, number> = {};
//     const details: Record<string, object> = {};
//     for (const path of [...shortPaths, ...longPaths]) {
//         writeFileSync(`${repo}/${path}`, "x\n");
//         const lineCount = longPaths.includes(path) ? getMaxFileLines() + 1 : 10;
//         files[path] = 1;
//         details[path] = { eslintLines: [1], eslintMessages: [], longCommentLines: [], lineCount, missingTest: false };
//     }
//     writeFileSync(logPath, JSON.stringify({ files, total: Object.keys(files).length, details }));
// }
//
// function getCopyPath(repo: string): string {
//     return `${repo}/.claude_hooks/clear-debt-ratchet/clearDebtFixFiles.workflow.js`;
// }
//
// function getPromptsFolder(repo: string): string {
//     return `${repo}/.claude_hooks/clear-debt-ratchet/prompts`;
// }
//
// function buildBodyFromLog(commandText: string, shortPaths: string[], longPaths: string[]): { body: string; repo: string; logPath: string } {
//     const repo = createFolder();
//     const logPath = `${repo}/log.json`;
//     writeDebtLog(repo, logPath, shortPaths, longPaths);
//     const body = buildSkillBody(commandText, repo, logPath, getMaxFileLines());
//     return { body, repo, logPath };
// }
//
// function assertTheBodyRemovesThePromptsFolderBeforeTheFullTestRun(): void {
//     const { body, repo } = buildBodyFromLog("", ["a.ts"], []);
//     const command = `rm -rf '${getPromptsFolder(repo)}'`;
//     assert.ok(body.includes(command));
//     assert.ok(body.indexOf(command) < body.indexOf("full test suite"));
//     assert.ok(body.indexOf(command) > body.indexOf("filesWithoutReport"));
//     // the command removes the folder, and does not fail when the folder is already gone
//     assert.equal(existsSync(getPromptsFolder(repo)), true);
//     assert.equal(spawnSync("sh", ["-c", command]).status, 0);
//     assert.equal(existsSync(getPromptsFolder(repo)), false);
//     assert.equal(spawnSync("sh", ["-c", command]).status, 0);
//     assert.equal(existsSync(getCopyPath(repo)), true);
// }
//
// test("test_the_body_removes_the_prompts_folder_before_the_full_test_run", assertTheBodyRemovesThePromptsFolderBeforeTheFullTestRun);
