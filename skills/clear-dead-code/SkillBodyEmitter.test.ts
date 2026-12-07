// The emitter removes the dead code of the typed path at invoke time, and prints the skill body with the output.
// Each run is in a new temp folder, because the emitter removes lines from files.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildSkillBody } from "./SkillBodyEmitter.ts";

const PLUGIN_ROOT = `${import.meta.dirname}/../..`;
const EMITTER = `${import.meta.dirname}/SkillBodyEmitter.ts`;
const DEAD_SOURCE = "// const dead = 1;\nconst alive = 2;\n";
const CLEAN_SOURCE = "const alive = 2;\n";

function createFolder(): string {
    return realpathSync(mkdtempSync(`${tmpdir()}/clear dead body-`));
}

function createDeadFile(fileName: string): { folder: string; path: string } {
    const folder = createFolder();
    writeFileSync(`${folder}/${fileName}`, DEAD_SOURCE);
    return { folder, path: `${folder}/${fileName}` };
}

function runEmitter(folder: string, typedText: string, home = process.env.HOME): ReturnType<typeof spawnSync> {
    return spawnSync("bun", [EMITTER], { cwd: folder, input: typedText, env: { ...process.env, HOME: home }, encoding: "utf8" });
}

const FILE_NAMES = ["plain.ts", "with space.ts", "it's.ts", "$HOME.ts", "`touch marker`.ts", "$(touch marker).ts", "a;touch marker.ts"];

for (const fileName of FILE_NAMES) {
    test(`test_the emitter removes the dead code of ${fileName} and puts the output in the body`, { timeout: 30000 }, () => {
        const { path } = createDeadFile(fileName);
        const body = buildSkillBody(`${path}\n`);
        assert.equal(readFileSync(path, "utf8"), CLEAN_SOURCE);
        assert.ok(body.includes(`${path}: removed 1 lines`));
    });
}

test("test_a file with nothing to remove stays the same and the body holds the total", { timeout: 30000 }, () => {
    const folder = createFolder();
    writeFileSync(`${folder}/plain.ts`, CLEAN_SOURCE);
    const body = buildSkillBody(`${folder}/plain.ts`);
    assert.equal(readFileSync(`${folder}/plain.ts`, "utf8"), CLEAN_SOURCE);
    assert.ok(body.includes("total: removed 0 lines"));
});

test("test_a relative path removes code in the file of the working folder only", { timeout: 30000 }, () => {
    // two files with the same name: one in the working folder, one in another folder
    const used = createDeadFile("plain.ts");
    const other = createDeadFile("plain.ts");
    assert.equal(runEmitter(used.folder, "plain.ts\n").status, 0);
    assert.equal(readFileSync(used.path, "utf8"), CLEAN_SOURCE);
    assert.equal(readFileSync(other.path, "utf8"), DEAD_SOURCE);
});

test("test_a folder path removes the dead code of its tracked files", { timeout: 30000 }, () => {
    const folder = createFolder();
    mkdirSync(`${folder}/sub folder`);
    writeFileSync(`${folder}/sub folder/plain.ts`, DEAD_SOURCE);
    spawnSync("git", ["init", "-q"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    assert.equal(runEmitter(folder, "sub folder").status, 0);
    assert.equal(readFileSync(`${folder}/sub folder/plain.ts`, "utf8"), CLEAN_SOURCE);
});

for (const typedText of ['"with space.ts"', "'with space.ts'", "  with space.ts  \n\n"]) {
    test(`test_typed text ${JSON.stringify(typedText)} names the file with space.ts`, { timeout: 30000 }, () => {
        const { folder, path } = createDeadFile("with space.ts");
        const result = runEmitter(folder, typedText);
        assert.equal(result.status, 0, String(result.stderr));
        assert.equal(readFileSync(path, "utf8"), CLEAN_SOURCE);
    });
}

for (const typedText of ["~/plain.ts", '"~/plain.ts"']) {
    test(`test_typed text ${JSON.stringify(typedText)} names a file of the home folder`, { timeout: 30000 }, () => {
        const home = createDeadFile("plain.ts");
        const result = runEmitter(createFolder(), typedText, home.folder);
        assert.equal(result.status, 0, String(result.stderr));
        assert.equal(readFileSync(home.path, "utf8"), CLEAN_SOURCE);
    });
}

for (const typedText of ["", "\n", "   \n  \n", '""']) {
    test(`test_typed text ${JSON.stringify(typedText)} changes no file`, { timeout: 30000 }, () => {
        const { folder, path } = createDeadFile("plain.ts");
        const result = runEmitter(folder, typedText);
        assert.equal(result.status, 0, String(result.stderr));
        assert.equal(readFileSync(path, "utf8"), DEAD_SOURCE);
        assert.equal(String(result.stdout).includes("removed"), false);
    });
}

test("test_a path that does not exist fails the emitter", { timeout: 30000 }, () => {
    assert.throws(() => buildSkillBody(`${createFolder()}/none.ts`));
    const result = runEmitter(createFolder(), "none.ts");
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, "");
    // assert.ok(String(result.stderr).includes("ENOENT"));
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
    const { folder, path } = createDeadFile("it's `x` $HOME.ts");
    const skill = readFileSync(`${import.meta.dirname}/SKILL.md`, "utf8");
    const command = skill.split("```!\n")[1].split("\n```")[0].replace("$ARGUMENTS", () => "it's `x` $HOME.ts");
    const result = spawnSync("sh", ["-c", command], { cwd: folder, env: { ...process.env, CLAUDE_PLUGIN_ROOT: PLUGIN_ROOT }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(path, "utf8"), CLEAN_SOURCE);
});

test("test_the allowed-tools entry covers only the block command", { timeout: 30000 }, () => {
    const skill = readFileSync(`${import.meta.dirname}/SKILL.md`, "utf8");
    const entry = skill.match(/^allowed-tools: Bash\((.*) \*\)$/m)![1];
    assert.ok(skill.split("```!\n")[1].startsWith(`${entry} `));
});
