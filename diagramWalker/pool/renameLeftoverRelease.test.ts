import { test } from "node:test";
import { strict as assert } from "node:assert";
import { realpathSync } from "node:fs";
import { join } from "node:path";
import { WorkType } from "../../skills/clear-debt-ratchet/workTypes.ts";
import { buildFunctionPicksText, createReleaseRepo, executeRelease } from "./releaseWorkTestHelpers.ts";
import { readAttention, readLeftoverQueue } from "./renameLeftoverTestHelpers.ts";

test("test_the_release_of_a_function_name_job_queues_the_lines_with_the_old_name", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.FunctionName, { "note.ts": 'console.log("get_user_name {tmp}");\n' });
    executeRelease(repo, [buildFunctionPicksText(repo), "[]", "none"]);
    const notePath = join(realpathSync.native(repo), "note.ts");
    assert.deepEqual(readLeftoverQueue(repo), [`${notePath}: The old name \`get_user_name\` is now \`getUserName\`. Line 1: console.log("get_user_name {tmp}");`]);
});

test("test_the_release_sends_a_decorator_note_to_the_attention_list", { timeout: 120000 }, () => {
    const repo = createReleaseRepo(WorkType.FunctionName, { "shape.py": "def keep(function):\n    return function\n\n\n@keep\ndef get_shape():\n    return 1\n" });
    const pick = { path: join(repo, "shape.py"), oldName: "get_shape", newName: "getShape", line: 6 };
    executeRelease(repo, [JSON.stringify([pick]), "[]", "none"]);
    assert.deepEqual(readLeftoverQueue(repo), []);
    assert.match(readAttention(repo).join("\n"), /shape\.py\trenameLeftover\t.*get_shape has a decorator/);
});
