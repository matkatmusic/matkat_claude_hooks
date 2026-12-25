#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { listNeedsNames } from "./parseDiagram.ts";
import { launchDefaultWalk } from "./needsDefaultTestHelpers.ts";

test("test_start_without_a_value_saves_the_default_of_the_needs_line", () => {
    assert.deepEqual(launchDefaultWalk(["word=hi"]).order, ["first"]);
});

test("test_start_with_a_value_saves_that_value_not_the_default", () => {
    assert.deepEqual(launchDefaultWalk(["word=hi", "order=second"]).order, ["second"]);
});

test("test_listNeedsNames_gives_names_without_defaults", () => {
    assert.deepEqual(listNeedsNames("word, order=first"), ["word", "order"]);
});
