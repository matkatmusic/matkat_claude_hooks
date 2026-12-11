#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isAmbiguous } from "./ambiguousPrompt.ts";

test("isAmbiguous: short replies and requests", () => {
    const cases: [boolean, string][] = [
        [false, "yes"],
        [true, "add a prefix to the handler name in src/config.ts"],
        [true, "fix the login bug"],
        [true, "do both"],
        [true, "go ahead"],
        [true, "proceed"],
    ];

    for (const [want, prompt] of cases) {
        assert.equal(isAmbiguous(prompt), want, `want=${want} prompt=${prompt}`);
    }
});

test("isAmbiguous: choices and system messages", () => {
    const cases: [boolean, string][] = [
        [false, "option A"],
        [false, "the second one"],
        [false, "typescript"],
        [false, "/jot park this idea for later"],
        [false, "<task-notification>\n<task-id>abc</task-id>\n</task-notification>"],
        [false, "Another Claude session sent a message:\nthe report is done"],
    ];

    for (const [want, prompt] of cases) {
        assert.equal(isAmbiguous(prompt), want, `want=${want} prompt=${prompt}`);
    }
});

test("isAmbiguous: longer requests", () => {
    const cases: [boolean, string][] = [
        [true, "add a newline to src/config.ts at the end of the emitted output"],
        [false, "clean up this file jdi"],
        [true, "fix the login bug and make sure the tests still pass afterward"],
        [true, "add a newline to the config"],
        [true, "make this better"],
    ];

    for (const [want, prompt] of cases) {
        assert.equal(isAmbiguous(prompt), want, `want=${want} prompt=${prompt}`);
    }
});
