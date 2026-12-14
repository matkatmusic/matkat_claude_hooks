// No live file of the skill asks a helper for a "left for you" line.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";

test("test_no_live_file_asks_for_left_for_you", () => {
    // each form that asks for the line. A line that only holds the data has a path after the colon.
    const askPattern = /^.*(?:left for you: <|as left for you|write one.*left for you).*$/gim;
    const askingLines: string[] = [];
    for (const fileName of readdirSync(import.meta.dirname)) {
        const isSource = /(?<!\.test)\.(ts|js)$/.test(fileName);
        if (!isSource)
            continue;
        // the block comments and the line comments are not live
        const liveText = readFileSync(`${import.meta.dirname}/${fileName}`, "utf8").replace(/^\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
        for (const [line] of liveText.matchAll(askPattern))
            askingLines.push(`${fileName}: ${line.trim()}`);
    }
    assert.deepEqual(askingLines, []);
});
