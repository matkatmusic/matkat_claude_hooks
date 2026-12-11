// No test, because the function starts tmux, claude, a network call or a live model: - registerCleanupAfterTest
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnScriptWithBun } from "./singleChatScriptsHelpers.ts";

// function test_spawnScriptWithBunLooksForTheScriptBesideTheHelper() {
//     // run a script name that does not exist
//     const result = spawnScriptWithBun("missingScript.ts", [], import.meta.dirname);
//     // the run fails
//     assert.notEqual(result.status, 0);
//     // the error names the path of the script in the folder of the helper
//     assert.ok(result.stderr.includes(`${import.meta.dirname}/missingScript.ts`));
// }

// test("spawnScriptWithBun: looks for the script beside the helper", test_spawnScriptWithBunLooksForTheScriptBesideTheHelper);

// function test_spawnScriptWithBunReturnsTextOutput() {
//     // run a script name that does not exist
//     const result = spawnScriptWithBun("missingScript.ts", [], import.meta.dirname);
//     // the error output is text, not a buffer
//     assert.equal(typeof result.stderr, "string");
// }

// test("spawnScriptWithBun: returns output as text", test_spawnScriptWithBunReturnsTextOutput);

// function test_spawnScriptWithBunReturnsExitStatusOfScript() {
//     // run a real script with no arguments, so the script fails
//     const result = spawnScriptWithBun("startClaudeTmux.ts", [], import.meta.dirname);
//     // the exit status of the script is a non-zero number
//     assert.equal(typeof result.status, "number");
//     assert.notEqual(result.status, 0);
// }

// test("spawnScriptWithBun: returns the exit status of the script", test_spawnScriptWithBunReturnsExitStatusOfScript);

// function test_spawnScriptWithBunUsesTheWorkDirectory() {
//     // choose a work folder that does not exist
//     const missingFolder = join(tmpdir(), "single-chat-helpers-no-such-folder");
//     // run a real script in that folder
//     const result = spawnScriptWithBun("startClaudeTmux.ts", [], missingFolder);
//     // the program never starts, so there is no exit status and there is an error
//     assert.equal(result.status, null);
//     assert.ok(result.error);
// }

// test("spawnScriptWithBun: runs in the work directory", test_spawnScriptWithBunUsesTheWorkDirectory);
