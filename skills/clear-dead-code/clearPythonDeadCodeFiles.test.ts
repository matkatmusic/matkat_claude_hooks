#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createSourceFile, getToolOutput } from "./clearPythonDeadCodeTestHelpers.ts";

test("keeps a file that does not parse and names it in one line", () => {
    const source = "def get(:\n# x = 1\n";
    const path = createSourceFile(source);
    assert.equal(getToolOutput(path), `${path}: not changed: the file does not parse\ntotal: removed 0 lines\n`);
    assert.equal(readFileSync(path, "utf8"), source);
});

test("keeps a file when the removal changes the code", () => {
    const source = "x = 1 \\\n# y = 2\nprint(x)\n";
    const path = createSourceFile(source);
    assert.equal(getToolOutput(path), `${path}: not changed: the removal changes the code\ntotal: removed 0 lines\n`);
    assert.equal(readFileSync(path, "utf8"), source);
});

test("keeps the bytes of a file that is not UTF-8", () => {
    const source = Buffer.from("# -*- coding: latin-1 -*-\n# x = 1\ns = '\xe9'\n", "latin1");
    const path = createSourceFile(source);
    assert.equal(getToolOutput(path), `${path}: not changed: the file is not UTF-8\ntotal: removed 0 lines\n`);
    assert.deepEqual(readFileSync(path), source);
});

test("counts the lines of .ts and .py files of one folder", () => {
    const pythonPath = createSourceFile("# x = 1\nkeep()\n");
    const folder = dirname(pythonPath);
    writeFileSync(join(folder, "sample.ts"), "keep();\n// doThing();\n");
    execFileSync("git", ["init"], { cwd: folder });
    execFileSync("git", ["add", "."], { cwd: folder });
    assert.match(getToolOutput(folder), /total: removed 2 lines\n$/);
});

test("fails loud when uv is missing", () => {
    const path = createSourceFile("# x = 1\n");
    const toolPath = join(import.meta.dirname, "clearDeadCode.ts");
    const result = spawnSync(process.execPath, [toolPath, path], { encoding: "utf8", env: { PATH: "/nowhere" } });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /uv/);
});
