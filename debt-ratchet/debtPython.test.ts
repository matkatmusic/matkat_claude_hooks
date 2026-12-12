#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import { getPythonCommand } from "./debtPython.ts";

test("test_python_command_runs_python_3_13", () => {
    const [command, ...commandArguments] = getPythonCommand();
    const version = execFileSync(command, [...commandArguments, "--version"], { encoding: "utf8" });
    assert.match(version, /^Python 3\.13\./);
});
