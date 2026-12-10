#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { createFixture, parseArgumentsBlock, runEmitter } from "./skillBodyEmitterTestHelpers.ts";

function assertTextAfterJsonBlockHoldsListScriptPathsAndClosedBy(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action: run the emitter and cut off everything up to the end of the JSON block.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, "fakelist");
    const parsed = parseArgumentsBlock(output);
    const closingFenceIndex = output.indexOf("\n```\n");
    const textAfterJsonBlock = output.slice(closingFenceIndex);
    // Verification: the path of the list script and the closedBy value appear in the text.
    assert.equal(textAfterJsonBlock.includes(join(import.meta.dirname, "listTasksClosedByRun.ts")), true);
    assert.equal(textAfterJsonBlock.includes(join(import.meta.dirname, "listTasksClosedByPruning.ts")), true);
    assert.equal(textAfterJsonBlock.includes((parsed.args as Record<string, unknown>).closedBy as string), true);
}

function assertTextAfterJsonBlockHoldsRealTaskFolder(): void {
    // Setup: a normal fixture.
    const fixture = createFixture();
    // Action: run the emitter and cut off everything up to the end of the JSON block.
    const output = runEmitter(fixture.homeFolder, fixture.repoFolder, "fakelist");
    const parsed = parseArgumentsBlock(output);
    const closingFenceIndex = output.indexOf("\n```\n");
    const textAfterJsonBlock = output.slice(closingFenceIndex);
    // Verification: the real task folder from the JSON appears in the text after the block.
    assert.equal(textAfterJsonBlock.includes((parsed.args as Record<string, unknown>).taskFolder as string), true);
}

function main(): void {
    test("the text after the JSON block holds the real listTasksClosedByRun path and closedBy value", assertTextAfterJsonBlockHoldsListScriptPathsAndClosedBy);
    test("the text after the JSON block holds the real taskFolder value", assertTextAfterJsonBlockHoldsRealTaskFolder);
}

if (import.meta.main) {
    main();
}
