// The fix facts hold the exported functions of one file that need a new name.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { collectFixFacts, type FixFacts } from "./buildFixPrompt.ts";
import { formatFixPrompt } from "./formatFixPrompt.ts";

// The facts of a.ts, which has one verb message, with the given rename entries.
function collectFactsOfA(repo: string, entries: { path: string; functionName: string }[]): FixFacts {
    writeFileSync(`${repo}/a.ts`, "x\n");
    const eslintMessages = [{ line: 1, column: 1, message: "Function names need a verb from FUNCTION_VERBS." }];
    const detail = { eslintLines: [1], eslintMessages, longCommentLines: [], lineCount: 1, missingTest: false };
    return collectFixFacts(`${repo}/a.ts`, repo, detail, undefined, entries);
}

function createRepo(): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/rename facts-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    return repo;
}

function assertFixFactsHoldTheExportedFunctionsThatNeedAName(): void {
    // One entry has the absolute path, one the path from the repo root, and one names another file.
    const repo = createRepo();
    const entries =[{ path: `${repo}/a.ts`, functionName: "thing" }, { path: "a.ts", functionName: "other" }, { path: `${repo}/b.ts`, functionName: "elsewhere" }];
    const facts = collectFactsOfA(repo, entries);
    // The facts hold the two functions of this file.
    assert.deepEqual(facts.exportedFunctionsToName, ["thing", "other"]);
    // Both names reach the prompt, and the name of the other file does not.
    const prompt = formatFixPrompt(facts);
    assert.ok(prompt.includes("thing, other"));
    assert.equal(prompt.includes("elsewhere"), false);
}

function assertFixFactsOfAFileWithoutRenameEntriesHoldNone(): void {
    // The only entry names another file.
    const repo = createRepo();
    const facts =collectFactsOfA(repo, [{ path: `${repo}/b.ts`, functionName: "elsewhere" }]);
    // The facts hold no function.
    assert.deepEqual(facts.exportedFunctionsToName, []);
}

test("test_fix_facts_hold_the_exported_functions_that_need_a_name", assertFixFactsHoldTheExportedFunctionsThatNeedAName);

test("test_fix_facts_of_a_file_without_rename_entries_hold_none", assertFixFactsOfAFileWithoutRenameEntriesHoldNone);
