// No live file of the skill asks a helper for a "left for you" line.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readdirSync, readFileSync } from "node:fs";

// test("test_no_live_file_asks_for_left_for_you", () => {
//     // each form that asks for the line. A line that only holds the data has a path after the colon.
//     const askPattern = /^.*(?:left for you: <|as left for you|write one.*left for you).*$/gim;
//     const askingLines: string[] = [];
//     for (const fileName of readdirSync(import.meta.dirname)) {
//         const isSource = /(?<!\.test)\.(ts|js)$/.test(fileName);
//         if (!isSource)
//             continue;
//         // the block comments and the line comments are not live
//         const liveText = readFileSync(`${import.meta.dirname}/${fileName}`, "utf8").replace(/^\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
//         for (const [line] of liveText.matchAll(askPattern))
//             askingLines.push(`${fileName}: ${line.trim()}`);
//     }
//     assert.deepEqual(askingLines, []);
// });

test("test_no_live_file_holds_left_for_you", () => {
    // each source and test file of the skill, this file excluded
    const scannedPattern = /^(?!noLeftForYou\.test\.ts$).*\.(ts|js|py|md)$/;
    // the block comments, the "//" lines and the "#" lines are not live
    const commentPattern = /^\/\*[\s\S]*?\*\/|^\s*(?:\/\/|#).*$/gm;
    const foundLines: string[] = [];
    for (const fileName of readdirSync(import.meta.dirname)) {
        const isScanned = scannedPattern.test(fileName);
        if (!isScanned)
            continue;
        const liveText = readFileSync(`${import.meta.dirname}/${fileName}`, "utf8").replace(commentPattern, "");
        for (const [line] of liveText.matchAll(/^.*left for you.*$/gim))
            foundLines.push(`${fileName}: ${line.trim()}`);
    }
    // no live line holds the words
    assert.deepEqual(foundLines, []);
});
