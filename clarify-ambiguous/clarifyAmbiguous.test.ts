#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { isClearVerdict } from "./clarifyAmbiguous.ts";

test("isClearVerdict", () => {
    const cases: [boolean, string][] = [
        [true, "  CLEAR\n"],
        [false, "UNCLEAR"],
        [false, ""],
    ];

    for (const [want, output] of cases) {
        assert.equal(isClearVerdict(output), want, `want=${want} output=${JSON.stringify(output)}`);
    }
});

test("bad stdin JSON exits non-zero", () => {
    const result = spawnSync(process.execPath, [fileURLToPath(new URL("./clarifyAmbiguous.ts", import.meta.url))], {
        input: "not json",
        env: { ...process.env, CLAUDE_HOOKS_CLARIFY_AMBIGUOUS_MAX_WORDS: "15" },
    });
    assert.notEqual(result.status, 0);
});
