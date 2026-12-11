// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { splitSimpleCommands } from "./blockNpmTestSplit.ts";

import { isNodeProject } from "../block-npm-test/blockNpmTestScripts.ts";

function test_isNodeProjectInCwd() {
    const dir = mkdtempSync(`${tmpdir()}/node-project-`);
    writeFileSync(`${dir}/package.json`, "{}");
    assert.equal(isNodeProject(dir), true);
}

test("isNodeProject: package.json in cwd", test_isNodeProjectInCwd);

function test_isNodeProjectInParentFolder() {
    const root = mkdtempSync(`${tmpdir()}/node-project-`);
    writeFileSync(`${root}/package.json`, "{}");
    mkdirSync(`${root}/src/deep`, { recursive: true });
    assert.equal(isNodeProject(`${root}/src/deep`), true);
}

test("isNodeProject: package.json in a parent folder", test_isNodeProjectInParentFolder);

function test_isNodeProjectWithoutPackageJson() {
    const dir = mkdtempSync(`${tmpdir()}/cpp-project-`);
    assert.equal(isNodeProject(dir), false);
}

test("isNodeProject: no package.json anywhere above (a C++ or PHP tree)", test_isNodeProjectWithoutPackageJson);

function test_splitSimpleCommandsAtUnquotedSeparators() {
    // The & in 2>&1 splits too; the stray ["1"] segment is harmless for runner detection.
    assert.deepEqual(splitSimpleCommands("cd /x && npm test 2>&1 | tail -50"), [
        ["cd", "/x"],
        ["npm", "test", "2>"],
        ["1"],
        ["tail", "-50"],
    ]);
    assert.deepEqual(splitSimpleCommands('echo "a && npm test" ; ls'), [["echo", "a && npm test"], ["ls"]]);
    assert.deepEqual(splitSimpleCommands("echo 'x | jest' | cat"), [["echo", "x | jest"], ["cat"]]);
    assert.deepEqual(splitSimpleCommands("echo a\\;b"), [["echo", "a;b"]]);
    assert.deepEqual(splitSimpleCommands("run $(npm test)"), [["run", "$"], ["npm", "test"]]);
}

test("splitSimpleCommands splits at unquoted separators only", test_splitSimpleCommandsAtUnquotedSeparators);

test("splitSimpleCommands keeps the lines after a <<< here-string", () => {
    assert.deepEqual(splitSimpleCommands('grep x <<< "y"\nnpm test'), [["grep", "x", "<<<", "y"], ["npm", "test"]]);
});
