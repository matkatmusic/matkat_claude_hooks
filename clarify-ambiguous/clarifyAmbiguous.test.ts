#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { isAmbiguous, isClearVerdict } from "./clarifyAmbiguous.ts";
// process.env.CLAUDE_HOOKS_CLARIFY_AMBIGUOUS_MAX_WORDS = "15";

function test_is_clear_verdict(): void {
    const cases: [boolean, string][] = [
        [true, "  CLEAR\n"],
        [false, "UNCLEAR"],
        [false, ""],
    ];

    for (const [want, output] of cases) {
        assert.equal(isClearVerdict(output), want, `want=${want} output=${JSON.stringify(output)}`);
    }
}

function test_stop_with_non_zero_status_on_bad_stdin_json(): void {
    const result = spawnSync(process.execPath, [fileURLToPath(new URL("./clarifyAmbiguous.ts", import.meta.url))], {
        input: "not json",
        env: { ...process.env, CLAUDE_HOOKS_CLARIFY_AMBIGUOUS_MAX_WORDS: "15" },
    });
    assert.notEqual(result.status, 0);
}

function getAmbiguousCases(): [boolean, string][] {
    return [
        [false, "yes"],
        [true, "add a prefix to the handler name in src/config.ts"],
        [true, "fix the login bug"],
        [true, "do both"],
        [true, "go ahead"],
        [true, "proceed"],
        [false, "option A"],
        [false, "the second one"],
        [false, "typescript"],
        [false, "/jot park this idea for later"],
        [false, "<task-notification>\n<task-id>abc</task-id>\n</task-notification>"],
        [false, "Another Claude session sent a message:\nthe report is done"],
        [true, "add a newline to src/config.ts at the end of the emitted output"],
        [false, "clean up this file jdi"],
        [true, "fix the login bug and make sure the tests still pass afterward"],
        [true, "add a newline to the config"],
        [true, "make this better"],
    ];
}

function test_is_ambiguous(): void {
    const cases = getAmbiguousCases();

    for (const [want, prompt] of cases) {
        assert.equal(isAmbiguous(prompt), want, `want=${want} prompt=${prompt}`);
    }
}

function main(): void {
    test("isClearVerdict", test_is_clear_verdict);
    test("bad stdin JSON exits non-zero", test_stop_with_non_zero_status_on_bad_stdin_json);
    test("isAmbiguous", test_is_ambiguous);
}

if (import.meta.main) {
    main();
}
