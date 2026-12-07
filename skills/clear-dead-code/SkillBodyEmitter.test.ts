// The emitter prints the skill body, and the printed command works on the typed path.
// Each command runs in a new temp folder, because the script removes lines from files.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildSkillBody } from "./SkillBodyEmitter.ts";

const PLUGIN_ROOT = `${import.meta.dirname}/../..`;
const DEAD_SOURCE = "// const dead = 1;\nconst alive = 2;\n";
const CLEAN_SOURCE = "const alive = 2;\n";

function createFolder(): string {
    return realpathSync(mkdtempSync(`${tmpdir()}/clear dead body-`));
}

function getPrintedCommand(body: string): string {
    return body.split("```bash\n")[1].split("\n```")[0];
}

function runPrintedCommand(folder: string, typedText: string): ReturnType<typeof spawnSync> {
    return spawnSync("sh", ["-c", getPrintedCommand(buildSkillBody(typedText))], { cwd: folder, encoding: "utf8" });
}

const FILE_NAMES = ["plain.ts", "with space.ts", "it's.ts", "$HOME.ts", "`touch marker`.ts", "$(touch marker).ts", "a;touch marker.ts", "two words.ts"];

for (const fileName of FILE_NAMES) {
    test(`test_the printed command cleans the relative file ${fileName} and runs nothing else`, { timeout: 30000 }, () => {
        // a file with one dead line in the working folder
        const folder = createFolder();
        writeFileSync(`${folder}/${fileName}`, DEAD_SOURCE);
        const result = runPrintedCommand(folder, `${fileName}\n`);
        assert.equal(result.status, 0, String(result.stderr));
        assert.equal(readFileSync(`${folder}/${fileName}`, "utf8"), CLEAN_SOURCE);
        // no text of the name ran as a command
        assert.equal(existsSync(`${folder}/marker`), false);
    });
}

test("test_spaces around the typed path are not part of the path", { timeout: 30000 }, () => {
    const folder = createFolder();
    writeFileSync(`${folder}/plain.ts`, DEAD_SOURCE);
    assert.equal(runPrintedCommand(folder, "  plain.ts  \n\n").status, 0);
    assert.equal(readFileSync(`${folder}/plain.ts`, "utf8"), CLEAN_SOURCE);
});

test("test_the printed command cleans an absolute file path from another folder", { timeout: 30000 }, () => {
    const folder = createFolder();
    writeFileSync(`${folder}/plain.ts`, DEAD_SOURCE);
    assert.equal(runPrintedCommand(createFolder(), `${folder}/plain.ts`).status, 0);
    assert.equal(readFileSync(`${folder}/plain.ts`, "utf8"), CLEAN_SOURCE);
});

test("test_the printed command cleans a relative folder", { timeout: 30000 }, () => {
    // a folder with one tracked file in a git repo
    const folder = createFolder();
    mkdirSync(`${folder}/sub folder`);
    writeFileSync(`${folder}/sub folder/plain.ts`, DEAD_SOURCE);
    spawnSync("git", ["init", "-q"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    assert.equal(runPrintedCommand(folder, "sub folder").status, 0);
    assert.equal(readFileSync(`${folder}/sub folder/plain.ts`, "utf8"), CLEAN_SOURCE);
});

test("test_a path that does not exist gets a command, and the command fails", { timeout: 30000 }, () => {
    const result = runPrintedCommand(createFolder(), "none.ts");
    assert.notEqual(result.status, 0);
    assert.ok(String(result.stderr).includes("ENOENT"));
});

for (const typedText of ["", "\n", "   \n  \n"]) {
    test(`test_typed text ${JSON.stringify(typedText)} prints no command`, { timeout: 30000 }, () => {
        const body = buildSkillBody(typedText);
        assert.equal(body.includes("```bash"), false);
        assert.equal(body.includes("clearDeadCode.ts"), false);
    });
}

for (const typedText of ["", "plain.ts"]) {
    test(`test_the body for ${JSON.stringify(typedText)} holds no value that is not filled in`, { timeout: 30000 }, () => {
        const body = buildSkillBody(typedText);
        assert.equal(body.includes("${"), false);
        assert.equal(body.includes("<path>"), false);
        assert.equal(body.includes("$ARGUMENTS"), false);
    });
}

// Claude Code fills $ARGUMENTS and the plugin root in the block, then the shell runs it.
test("test_the block of SKILL.md passes the typed text to the emitter", { timeout: 30000 }, () => {
    const skill = readFileSync(`${import.meta.dirname}/SKILL.md`, "utf8");
    const block = skill.split("```!\n")[1].split("\n```")[0];
    const typedText = "it's `x` $HOME.ts";
    const command = block.replace("$ARGUMENTS", () => typedText);
    const result = spawnSync("sh", ["-c", command], { env: { ...process.env, CLAUDE_PLUGIN_ROOT: PLUGIN_ROOT }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    // the block resolves the plugin root with /skills/clear-dead-code/ in the path
    assert.equal(getPrintedCommand(result.stdout).split(" ").slice(2).join(" "), getPrintedCommand(buildSkillBody(typedText)).split(" ").slice(2).join(" "));
});

test("test_the allowed-tools entry covers only the block command", { timeout: 30000 }, () => {
    const skill = readFileSync(`${import.meta.dirname}/SKILL.md`, "utf8");
    const entry = skill.match(/^allowed-tools: Bash\((.*) \*\)$/m)![1];
    assert.ok(skill.split("```!\n")[1].startsWith(`${entry} `));
});
