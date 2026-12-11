import assert from "node:assert/strict";
import { test } from "node:test";
import { getAnsiPattern } from "./strangerScenarioConstants.ts";

test("getAnsiPattern removes color codes", () => {
    assert.equal("\x1b[31mred\x1b[0m".replace(getAnsiPattern(), ""), "red");
});
