import { test } from "node:test";
import { strict as assert } from "node:assert";
import { parseArgumentsBlock } from "./skillBodyEmitterTestHelpers.ts";

// function readJsonBetweenFences(): void {
//     // Setup: text before and after one JSON block.
//     const output = "before\n```json\n{\"scriptPath\": \"a\"}\n```\nafter\n";
//     // Action and verification: only the block is parsed.
//     assert.deepEqual(parseArgumentsBlock(output), { scriptPath: "a" });
// }

// test("parseArgumentsBlock reads the JSON between the fences", readJsonBetweenFences);
