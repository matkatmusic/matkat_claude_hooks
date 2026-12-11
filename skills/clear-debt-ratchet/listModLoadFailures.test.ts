import { test } from "node:test";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
import { buildSplitTexts } from "./moveToNewFile.ts";
import { listModLoadFailures, listNewModLoadFailures, writeModLoadBaseline } from "./listModLoadFailures.ts";
import { createModRepo, getBadImportText, listFailedPaths } from "./listModLoadFailuresTestHelpers.ts";

test("test_a_mod_that_loads_has_no_failure", async () => assert.deepEqual(await listModLoadFailures(createModRepo({})), []));

test("test_a_changed_helper_that_no_test_imports_is_loaded", async () => {
    const repo = createModRepo({ "mod/hooks/bad.ts": getBadImportText() });
    const failures = await listModLoadFailures(repo);
    assert.deepEqual(listFailedPaths(failures), [`${repo}/mod/hooks/bad.ts`]);
    assert.equal(failures[0].errorText, `Export named 'Call' not found in module '${repo}/mod/hooks/types.ts'.`);
});

test("test_a_helper_that_imports_the_bad_file_is_not_a_failure_too", async () => {
    const repo = createModRepo({ "mod/hooks/bad.ts": getBadImportText(), "mod/hooks/user.ts": "import { call } from './bad.ts';\nexport const same = call;\n" });
    assert.deepEqual(listFailedPaths(await listModLoadFailures(repo)), [`${repo}/mod/hooks/bad.ts`]);
});

test("test_two_failing_files_that_import_each_other_are_both_failures", async () => {
    const repo = createModRepo({ "mod/hooks/bad.ts": `import './user.ts';\n${getBadImportText()}`, "mod/hooks/user.ts": "import './bad.ts';\n" });
    assert.equal((await listModLoadFailures(repo)).length, 2);
});

test("test_the_split_of_a_file_with_a_claude_code_type_loads",async () => {
    const repo = createModRepo({ "mod/hooks/helpers.ts": "import type { On } from 'claude-code';\nexport function getOne() { return 1; }\nexport function getHook(on: On) { return on; }\n", "mod/hooks/body.test.ts": "import { test, expect } from 'claude-code/testing';\nimport { getHook } from './helpersPart2.ts';\ntest('body', () => { expect(typeof getHook).toBe('function'); });\n" });
    await writeModLoadBaseline(repo);
    const texts = buildSplitTexts(repo, `${repo}/mod/hooks/helpers.ts`, 3, `${repo}/mod/hooks/helpersPart2.ts`)!;
    for (const [path, text] of texts)
        writeFileSync(path, text);
    assert.equal(texts.get(`${repo}/mod/hooks/helpersPart2.ts`)!.split("\n")[0], "import type { On } from 'claude-code';");
    assert.deepEqual(await listNewModLoadFailures(repo), []);
});

test("test_a_hooks_module_that_does_not_load_is_a_failure",async () => {
    const repo = createModRepo({ "mod/hooks/register.ts": `${getBadImportText()}export default function register() {}\n` });
    assert.deepEqual(listFailedPaths(await listModLoadFailures(repo)), [`${repo}/mod/hooks/register.ts`]);
});

test("test_a_hooks_file_that_names_a_missing_module_is_a_failure", async () => {
    const repo = createModRepo({ "mod/hooks/hooks.json": "{\"modules\":[\"./gone.ts\"]}" });
    assert.deepEqual(listFailedPaths(await listModLoadFailures(repo)), [`${repo}/mod/hooks/hooks.json`]);
});

test("test_a_bun_script_in_a_mod_is_no_load_failure", async () => assert.deepEqual(await listModLoadFailures(createModRepo({ "mod/hooks/script.ts": "import { readFileSync } from 'node:fs';\nexport const read = readFileSync;\n" })), []));

test("test_a_hooks_module_with_a_node_import_fails_in_its_test_file", async () => {
    const repo = createModRepo({ "mod/hooks/register.ts": "import { readFileSync } from 'node:fs';\nexport default function register() { return readFileSync; }\n", "mod/hooks/register.test.ts": "import { test } from 'claude-code/testing';\nimport './register.ts';\ntest('loads', () => {});\n" });
    assert.deepEqual(listFailedPaths(await listModLoadFailures(repo)), [`${repo}/mod/hooks/register.test.ts`]);
});

test("test_a_failed_test_is_no_load_failure", async () => assert.deepEqual(await listModLoadFailures(createModRepo({ "mod/hooks/red.test.ts": "import { test, expect } from 'claude-code/testing';\ntest('red', () => { expect(1).toBe(2); });\n" })), []));

test("test_a_test_file_with_no_test_is_no_load_failure", async () => assert.deepEqual(await listModLoadFailures(createModRepo({ "mod/hooks/off.test.ts": "// test('off', () => {});\n" })), []));

test("test_a_fault_from_before_the_run_is_not_new", async () => {
    const repo = createModRepo({ "mod/hooks/bad.ts": getBadImportText() });
    await writeModLoadBaseline(repo);
    assert.deepEqual(await listNewModLoadFailures(repo), []);
});

// The proof of the fault of run wf_3611bad7-394: the split moves a function that names only types.
test("test_the_split_of_a_mod_file_loads_in_the_mod_runner", async () => {
    const repo = createModRepo({ "mod/hooks/helpers.ts": "export interface FetchCall { init: string }\nexport function getOne() { return 1; }\nexport function readBody(call: FetchCall) { return call.init; }\n", "mod/hooks/body.test.ts": "import { test, expect } from 'claude-code/testing';\nimport { readBody } from './helpersPart2.ts';\ntest('body', () => { expect(readBody({ init: 'x' })).toBe('x'); });\n" });
    await writeModLoadBaseline(repo);
    for (const [path, text] of buildSplitTexts(repo, `${repo}/mod/hooks/helpers.ts`, 3, `${repo}/mod/hooks/helpersPart2.ts`)!)
        writeFileSync(path, text);
    assert.deepEqual(await listNewModLoadFailures(repo), []);
});
