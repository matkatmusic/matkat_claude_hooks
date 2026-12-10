import assert from "node:assert/strict";
import { test } from "node:test";
import { getAnsiPattern } from "./strangerScenarioConstants.ts";

function assertAnsiPatternRemovesColorCodes() {
    assert.equal("\x1b[31mred\x1b[0m".replace(getAnsiPattern(), ""), "red");
}
test("getAnsiPattern removes color codes", assertAnsiPatternRemovesColorCodes);
