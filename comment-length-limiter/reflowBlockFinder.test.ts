// Blocks that must not be reflowed. Run: node --test "*.test.ts"
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyReflowToSource } from "./reflowSource.ts";

test("commented-out CSS inside a block is left alone", () => {
    const source = ["  /* .bubble {", "       color: red;", "     } */"].join("\n");
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
});

test("a JSDoc-style block is left alone", () => {
    const source = ["/**", " * Does a thing that wraps", " * across two lines.", " */"].join("\n");
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
});

test("commented-out markup inside an HTML comment is left alone", () => {
    const source = ['  <!-- <div class="x">', "         <span>hi</span>", "       </div> -->"].join("\n");
    assert.deepEqual(applyReflowToSource(source), { text: source, runs: [] });
});
