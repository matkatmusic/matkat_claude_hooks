// Who repairs a type error: the fix helper of its file, else a repair helper.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { basename } from "node:path";
import { readRunState } from "./runState.ts";
import { SketchBlock } from "./sketchBlock.ts";
import { executeSketchLap } from "./startSketchLapTestHelpers.ts";
import { createSubmoduleSource } from "./submoduleTestsTestHelpers.ts";

test("test_a_file_with_other_debt_and_a_type_error_gets_one_helper", { timeout: 120000 }, async () => {
    // a.ts has no test (other debt) and a type error
    const wrongType = "export function getValue(): number {\n    return \"1\";\n}\n";
    const tsconfig = "{ \"compilerOptions\": { \"noEmit\": true, \"types\": [] }, \"files\": [\"a.ts\"] }\n";
    const answer = await executeSketchLap(createSubmoduleSource({ "a.ts": wrongType, "tsconfig.json": tsconfig }));
    assert.ok(answer.fixScriptPath);
    assert.equal(answer.repairJobs, undefined);
});

test("test_a_file_with_only_a_type_error_gets_one_repair_helper_beside_the_fix_helpers", { timeout: 120000 }, async () => {
    // a.ts has other debt, b.ts has a test and only a type error
    const source = "export function getValue(): number {\n    return 1;\n}\n";
    const wrongType = "export function getCount(): number {\n    return \"1\";\n}\n";
    const testText = "import { test } from \"node:test\";\nimport { getCount } from \"./b.ts\";\n\ntest(\"alpha\", () => {\n    getCount();\n});\n";
    const tsconfig = "{ \"compilerOptions\": { \"noEmit\": true, \"types\": [] }, \"files\": [\"b.ts\"] }\n";
    const repo = createSubmoduleSource({ "a.ts": source, "b.ts": wrongType, "b.test.ts": testText, "tsconfig.json": tsconfig });
    const answer = await executeSketchLap(repo);
    assert.ok(answer.fixScriptPath);
    const repairNames: string[] = [];
    for (const job of answer.repairJobs ?? [])
        repairNames.push(basename(job.filePath));
    assert.deepEqual(repairNames, ["b.ts"]);
});

test("test_the_other_debt_box_loads_the_type_error_file_and_the_other_debt_file", { timeout: 120000 }, async () => {
    const source = "export function getValue(): number {\n    return 1;\n}\n";
    const wrongType = "export function getCount(): number {\n    return \"1\";\n}\n";
    const tsconfig = "{ \"compilerOptions\": { \"noEmit\": true, \"types\": [] }, \"files\": [\"b.ts\"] }\n";
    const repo = createSubmoduleSource({ "a.ts": source, "b.ts": wrongType, "tsconfig.json": tsconfig });
    await executeSketchLap(repo);
    const loadedNames: string[] = [];
    for (const filePath of readRunState(repo).loadableFiles)
        loadedNames.push(basename(filePath));
    loadedNames.sort();
    assert.deepEqual(loadedNames, ["a.ts", "b.ts"]);
});

test("test_a_python_type_error_gets_a_repair_helper", { timeout: 120000 }, async () => {
    const wrongType = "def get_value() -> int:\n    return \"1\"\n";
    const testText = "from a import get_value\n\n\ndef test_get_value():\n    get_value()\n";
    const answer = await executeSketchLap(createSubmoduleSource({ "a.py": wrongType, "test_a.py": testText }));
    assert.equal(answer.debtCounts.typeError, 1);
    assert.equal(answer.block, SketchBlock.B_FIX_OTHER_DEBT);
    assert.equal(answer.repairJobs?.length, 1);
    assert.equal(answer.fixScriptPath, undefined);
});
