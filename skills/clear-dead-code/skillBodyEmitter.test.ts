// The emitter removes dead code of the typed path and prints the skill body.
// Each test uses a new temp folder, because the emitter removes lines from files.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { buildSkillBody } from "./skillBodyEmitter.ts";

function getPluginRoot(): string {
    return `${import.meta.dirname}/../..`;
}

function getEmitterPath(): string {
    return `${import.meta.dirname}/skillBodyEmitter.ts`;
}

function getDeadSource(): string {
    return "// const dead = 1;\nconst alive = 2;\n";
}

function getCleanSource(): string {
    return "const alive = 2;\n";
}

function getFileNames(): string[] {
    return ["plain.ts", "with space.ts", "it's.ts", "$HOME.ts", "`touch marker`.ts", "$(touch marker).ts", "a;touch marker.ts"];
}

function createFolder(): string {
    return realpathSync(mkdtempSync(`${tmpdir()}/clear dead body-`));
}

function createDeadFile(fileName: string): { folder: string; path: string } {
    const folder = createFolder();
    writeFileSync(`${folder}/${fileName}`, getDeadSource());
    return { folder, path: `${folder}/${fileName}` };
}

function spawnEmitter(folder: string, typedText: string, home = process.env.HOME): ReturnType<typeof spawnSync> {
    return spawnSync("bun", [getEmitterPath()], { cwd: folder, input: typedText, env: { ...process.env, HOME: home }, encoding: "utf8" });
}

function getTypedFileNameOfSkillBlock(): string {
    return "it's `x` $HOME.ts";
}

function buildBodyOfMissingFile(): string {
    return buildSkillBody(`${createFolder()}/none.ts`);
}

function assertEmitterRemovesDeadCodeOfFile(fileName: string): void {
    const { path } = createDeadFile(fileName);
    const body = buildSkillBody(`${path}\n`);
    assert.equal(readFileSync(path, "utf8"), getCleanSource());
    assert.ok(body.includes(`${path}: removed 1 lines`));
}

function assertCleanFileStaysTheSameAndBodyHoldsTotal(): void {
    const folder = createFolder();
    writeFileSync(`${folder}/plain.ts`, getCleanSource());
    const body = buildSkillBody(`${folder}/plain.ts`);
    assert.equal(readFileSync(`${folder}/plain.ts`, "utf8"), getCleanSource());
    assert.ok(body.includes("total: removed 0 lines"));
}

function assertRelativePathClearsWorkingFolderFileOnly(): void {
    // two files with the same name: one in the working folder, one in another folder
    const used = createDeadFile("plain.ts");
    const other = createDeadFile("plain.ts");
    assert.equal(spawnEmitter(used.folder, "plain.ts\n").status, 0);
    assert.equal(readFileSync(used.path, "utf8"), getCleanSource());
    assert.equal(readFileSync(other.path, "utf8"), getDeadSource());
}

function assertFolderPathClearsTrackedFiles(): void {
    const folder = createFolder();
    mkdirSync(`${folder}/sub folder`);
    writeFileSync(`${folder}/sub folder/plain.ts`, getDeadSource());
    spawnSync("git", ["init", "-q"], { cwd: folder });
    spawnSync("git", ["add", "-A"], { cwd: folder });
    assert.equal(spawnEmitter(folder, "sub folder").status, 0);
    assert.equal(readFileSync(`${folder}/sub folder/plain.ts`, "utf8"), getCleanSource());
}

function assertTypedTextNamesFileWithSpace(typedText: string): void {
    const { folder, path } = createDeadFile("with space.ts");
    const result = spawnEmitter(folder, typedText);
    assert.equal(result.status, 0, String(result.stderr));
    assert.equal(readFileSync(path, "utf8"), getCleanSource());
}

function assertTypedTextNamesHomeFile(typedText: string): void {
    const home = createDeadFile("plain.ts");
    const result = spawnEmitter(createFolder(), typedText, home.folder);
    assert.equal(result.status, 0, String(result.stderr));
    assert.equal(readFileSync(home.path, "utf8"), getCleanSource());
}

function assertEmptyTypedTextChangesNoFile(typedText: string): void {
    const { folder, path } = createDeadFile("plain.ts");
    const result = spawnEmitter(folder, typedText);
    assert.equal(result.status, 0, String(result.stderr));
    assert.equal(readFileSync(path, "utf8"), getDeadSource());
    assert.equal(String(result.stdout).includes("removed"), false);
}

function assertMissingPathFailsEmitter(): void {
    assert.throws(buildBodyOfMissingFile);
    const result = spawnEmitter(createFolder(), "none.ts");
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, "");
    assert.ok(String(result.stderr).includes("Path does not exist: none.ts"));
}

function assertBodyHoldsNoCommandForAgent(): void {
    const body = buildSkillBody(createDeadFile("plain.ts").path);
    assert.equal(body.includes("clearDeadCode.ts"), false);
    assert.equal(body.includes("```bash"), false);
    assert.equal(body.includes("${"), false);
}

// Claude Code fills $ARGUMENTS and the plugin root in the block, then the shell runs it.
function assertSkillBlockClearsDeadCodeOfTypedPath(): void {
    const { folder, path } = createDeadFile(getTypedFileNameOfSkillBlock());
    const skill = readFileSync(`${import.meta.dirname}/SKILL.md`, "utf8");
    const command = skill.split("```!\n")[1].split("\n```")[0].replace("$ARGUMENTS", getTypedFileNameOfSkillBlock);
    const result = spawnSync("sh", ["-c", command], { cwd: folder, env: { ...process.env, CLAUDE_PLUGIN_ROOT: getPluginRoot() }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(readFileSync(path, "utf8"), getCleanSource());
}

function assertAllowedToolsEntryCoversOnlyBlockCommand(): void {
    const skill = readFileSync(`${import.meta.dirname}/SKILL.md`, "utf8");
    const entry = skill.match(/^allowed-tools: Bash\((.*) \*\)$/m)![1];
    assert.ok(skill.split("```!\n")[1].startsWith(`${entry} `));
}

function registerFileNameTests(): void {
    for (const fileName of getFileNames()) {
        const assertRemovesDeadCode = assertEmitterRemovesDeadCodeOfFile.bind(null, fileName);
        test(`test_the emitter removes the dead code of ${fileName} and puts the output in the body`, { timeout: 30000 }, assertRemovesDeadCode);
    }
}

function registerTypedTextTests(): void {
    for (const typedText of ['"with space.ts"', "'with space.ts'", "  with space.ts  \n\n"]) {
        const assertNamesFile = assertTypedTextNamesFileWithSpace.bind(null, typedText);
        test(`test_typed text ${JSON.stringify(typedText)} names the file with space.ts`, { timeout: 30000 }, assertNamesFile);
    }
    for (const typedText of ["~/plain.ts", '"~/plain.ts"']) {
        const assertNamesHomeFile = assertTypedTextNamesHomeFile.bind(null, typedText);
        test(`test_typed text ${JSON.stringify(typedText)} names a file of the home folder`, { timeout: 30000 }, assertNamesHomeFile);
    }
    for (const typedText of ["", "\n", "   \n  \n", '""']) {
        const assertChangesNoFile = assertEmptyTypedTextChangesNoFile.bind(null, typedText);
        test(`test_typed text ${JSON.stringify(typedText)} changes no file`, { timeout: 30000 }, assertChangesNoFile);
    }
}

function main(): void {
    registerFileNameTests();
    test("test_a file with nothing to remove stays the same and the body holds the total", { timeout: 30000 }, assertCleanFileStaysTheSameAndBodyHoldsTotal);
    test("test_a relative path removes code in the file of the working folder only", { timeout: 30000 }, assertRelativePathClearsWorkingFolderFileOnly);
    test("test_a folder path removes the dead code of its tracked files", { timeout: 30000 }, assertFolderPathClearsTrackedFiles);
    registerTypedTextTests();
    test("test_a path that does not exist fails the emitter", { timeout: 30000 }, assertMissingPathFailsEmitter);
    test("test_the body holds no command for the agent to run", { timeout: 30000 }, assertBodyHoldsNoCommandForAgent);
    test("test_the block of SKILL.md removes the dead code of the typed path", { timeout: 30000 }, assertSkillBlockClearsDeadCodeOfTypedPath);
    test("test_the allowed-tools entry covers only the block command", { timeout: 30000 }, assertAllowedToolsEntryCoversOnlyBlockCommand);
}

if (import.meta.main) {
    main();
}
