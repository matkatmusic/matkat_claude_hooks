// Turned off: a test that compares code with a .mmd file is not written any more.
// // #!/usr/bin/env bun
// import { test } from "node:test";
// import { strict as assert } from "node:assert";
// import { readFileSync } from "node:fs";
// import { resolve } from "node:path";
// import { SketchBlock } from "./sketchBlock.ts";
//
// // The Q_CHOICE_ ids of the sketch are answer labels, not blocks.
// test("test_the_sketch_blocks_are_the_block_and_question_ids_of_the_sketch", () => {
//     const sketch = readFileSync(resolve(import.meta.dirname, "clear-debt-ratchet-sketch.mmd"), "utf8");
//     const sketchIds = new Set(sketch.match(/\b(B_|Q_(?!CHOICE_))[A-Z0-9_]+/g));
//     assert.deepEqual(Object.values(SketchBlock).sort(), [...sketchIds].sort());
//     assert.deepEqual(Object.keys(SketchBlock), Object.values(SketchBlock));
// });
