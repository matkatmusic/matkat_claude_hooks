import { test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createDeadFile, createFolder, getCleanSource, getDeadSource, getEmitterPath, spawnEmitter } from "./skillBodyEmitterFixtures.ts";

// function test_getEmitterPath_names_a_file_that_exists(): void {
//     assert.ok(existsSync(getEmitterPath()));
// }
// test("test_getEmitterPath_names_a_file_that_exists", test_getEmitterPath_names_a_file_that_exists);

// function test_getDeadSource_returns_one_dead_line_and_one_live_line(): void {
//     assert.equal(getDeadSource(), "// const dead = 1;\nconst alive = 2;\n");
// }
// test("test_getDeadSource_returns_one_dead_line_and_one_live_line", test_getDeadSource_returns_one_dead_line_and_one_live_line);

// function test_getCleanSource_returns_the_live_line(): void {
//     assert.equal(getCleanSource(), "const alive = 2;\n");
// }
// test("test_getCleanSource_returns_the_live_line", test_getCleanSource_returns_the_live_line);

// function test_createFolder_makes_an_empty_folder(): void {
//     assert.deepEqual(readdirSync(createFolder()), []);
// }
// test("test_createFolder_makes_an_empty_folder", test_createFolder_makes_an_empty_folder);

// function test_createDeadFile_writes_the_dead_source(): void {
//     const { folder, path } = createDeadFile("plain.ts");
//     assert.equal(path, `${folder}/plain.ts`);
//     assert.equal(readFileSync(path, "utf8"), getDeadSource());
// }
// test("test_createDeadFile_writes_the_dead_source", test_createDeadFile_writes_the_dead_source);

function test_spawnEmitter_runs_the_emitter_in_the_folder(): void {
    const { folder, path } = createDeadFile("plain.ts");
    assert.equal(spawnEmitter(folder, "plain.ts").status, 0);
    assert.equal(readFileSync(path, "utf8"), getCleanSource());
}
test("test_spawnEmitter_runs_the_emitter_in_the_folder", { timeout: 30000 }, test_spawnEmitter_runs_the_emitter_in_the_folder);
