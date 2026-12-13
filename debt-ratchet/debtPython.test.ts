#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getPythonCommand, listRuffMessages } from "./debtPython.ts";

test("test_python_command_runs_python_3_13", () => {
    const [command, ...commandArguments] = getPythonCommand();
    const version = execFileSync(command, [...commandArguments, "--version"], { encoding: "utf8" });
    assert.match(version, /^Python 3\.13\./);
});

test("test_ruff_messages_ignore_the_project_settings", () => {
    // temp folder with project settings that would change the result
    const folder = mkdtempSync(join(tmpdir(), "ruff-"));
    writeFileSync(join(folder, "pyproject.toml"), "[tool.ruff]\nline-length = 20\nforce-exclude = true\nexclude = [\"*.py\"]\n[tool.ruff.lint]\nselect = [\"ALL\"]\n");
    // write sample.py with one unused import
    writeFileSync(join(folder, "sample.py"), "import os\n");
    // expect exactly one message that starts with F401
    const messages = listRuffMessages(join(folder, "sample.py"), folder);
    assert.equal(messages.length, 1);
    assert.match(messages[0].message, /^F401 /);
});

test("test_ruff_messages_do_not_flag_camel_case_names", () => {
    // sample.py with a camelCase function name and argument name
    const folder = mkdtempSync(join(tmpdir(), "ruff-"));
    writeFileSync(join(folder, "sample.py"), "def getUserName(userId):\n    return userId\n");
    // expect no message
    assert.deepEqual(listRuffMessages(join(folder, "sample.py"), folder), []);
});
