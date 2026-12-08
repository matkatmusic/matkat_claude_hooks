#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { isClearVerdict } from "./clarifyAmbiguous.ts";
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

function main(): void {
    test("isClearVerdict", test_is_clear_verdict);
    test("bad stdin JSON exits non-zero", test_stop_with_non_zero_status_on_bad_stdin_json);
}

if (import.meta.main) {
    main();
}
