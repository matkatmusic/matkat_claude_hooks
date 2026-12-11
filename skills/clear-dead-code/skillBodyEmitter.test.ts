// Each test uses a new temp folder, because the emitter removes lines from files.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildSkillBody } from "./skillBodyEmitter.ts";
import { createDeadFile, createFolder, getCleanSource, getDeadSource, spawnEmitter } from "./skillBodyEmitterFixtures.ts";
import { assertEmitterRemovesDeadCodeOfFile } from "./skillBodyEmitterTestHelpers.ts";

test("test_the emitter removes the dead code of plain.ts and puts the output in the body", { timeout: 30000 }, () => {
    assertEmitterRemovesDeadCodeOfFile("plain.ts");
});

test("test_the emitter removes the dead code of with space.ts and puts the output in the body", { timeout: 30000 }, () => {
    assertEmitterRemovesDeadCodeOfFile("with space.ts");
});

test("test_the emitter removes the dead code of it's.ts and puts the output in the body", { timeout: 30000 }, () => {
    assertEmitterRemovesDeadCodeOfFile("it's.ts");
});

test("test_the emitter removes the dead code of $HOME.ts and puts the output in the body", { timeout: 30000 }, () => {
    assertEmitterRemovesDeadCodeOfFile("$HOME.ts");
});

test("test_the emitter removes the dead code of `touch marker`.ts and puts the output in the body", { timeout: 30000 }, () => {
    assertEmitterRemovesDeadCodeOfFile("`touch marker`.ts");
});

test("test_the emitter removes the dead code of $(touch marker).ts and puts the output in the body", { timeout: 30000 }, () => {
    assertEmitterRemovesDeadCodeOfFile("$(touch marker).ts");
});

test("test_the emitter removes the dead code of a;touch marker.ts and puts the output in the body", { timeout: 30000 }, () => {
    assertEmitterRemovesDeadCodeOfFile("a;touch marker.ts");
});

test("test_a file with nothing to remove stays the same and the body holds the total", { timeout: 30000 }, () => {
    const folder = createFolder();
    writeFileSync(`${folder}/plain.ts`, getCleanSource());
    const body = buildSkillBody(`${folder}/plain.ts`);
    assert.equal(readFileSync(`${folder}/plain.ts`, "utf8"), getCleanSource());
    assert.ok(body.includes("total: removed 0 lines"));
});

test("test_a relative path removes code in the file of the working folder only", { timeout: 30000 }, () => {
    // two files with the same name: one in the working folder, one in another folder
    const used = createDeadFile("plain.ts");
    const other = createDeadFile("plain.ts");
    assert.equal(spawnEmitter(used.folder, "plain.ts\n").status, 0);
    assert.equal(readFileSync(used.path, "utf8"), getCleanSource());
    assert.equal(readFileSync(other.path, "utf8"), getDeadSource());
});

test("test_a folder path removes the dead code of its tracked files", { timeout: 30000 }, () => {
    const folder = createFolder();
    mkdirSync(`${folder}/sub folder`);
    writeFileSync(`${folder}/sub folder/plain.ts`, getDeadSource());
    spawnSync("git", ["init", "-q"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    assert.equal(spawnEmitter(folder, "sub folder").status, 0);
    assert.equal(readFileSync(`${folder}/sub folder/plain.ts`, "utf8"), getCleanSource());
});

test("test_a path that does not exist fails the emitter", { timeout: 30000 }, () => {
    function buildBodyOfMissingFile(): string {
        return buildSkillBody(`${createFolder()}/none.ts`);
    }
    assert.throws(buildBodyOfMissingFile);
    const result = spawnEmitter(createFolder(), "none.ts");
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, "");
    assert.ok(String(result.stderr).includes("Path does not exist: none.ts"));
});

test("test_the body holds no command for the agent to run", { timeout: 30000 }, () => {
    const body = buildSkillBody(createDeadFile("plain.ts").path);
    assert.equal(body.includes("clearDeadCode.ts"), false);
    assert.equal(body.includes("```bash"), false);
    assert.equal(body.includes("${"), false);
});

// Claude Code fills $ARGUMENTS and the plugin root in the block, then the shell runs it.
test("test_the block of SKILL.md removes the dead code of the typed path", { timeout: 30000 }, () => {
    const typedFileName = "it's `x` $HOME.ts";
    const { folder, path } = createDeadFile(typedFileName);
    const skill = readFileSync(`${import.meta.dirname}/SKILL.md`, "utf8");
    const command = skill.split("```!\n")[1].split("\n```")[0].split("$ARGUMENTS").join(typedFileName);
    const pluginRoot = `${import.meta.dirname}/../..`;
    const result = spawnSync("sh", ["-c", command], { cwd: folder, env: { ...process.env, CLAUDE_PLUGIN_ROOT: pluginRoot }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(path, "utf8"), getCleanSource());
});

test("test_the allowed-tools entry covers only the block command", { timeout: 30000 }, () => {
    const skill = readFileSync(`${import.meta.dirname}/SKILL.md`, "utf8");
    const entry = skill.match(/^allowed-tools: Bash\((.*) \*\)$/m)![1];
    assert.ok(skill.split("```!\n")[1].startsWith(`${entry} `));
});
