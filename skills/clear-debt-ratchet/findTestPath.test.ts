// The test path of one fix prompt: a new test file, or the test file that exists.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import { collectFixFacts } from "./buildFixPrompt.ts";
import type { SourceFacts } from "./sourceFacts.ts";
import type { DebtLog } from "./orderDebtFixes.ts";

type Detail = DebtLog["details"][string];

function createRepo(files: Record<string, string>): string {
    const repo = realpathSync(mkdtempSync(`${tmpdir()}/fix prompt-`));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    for (const [path, text] of Object.entries(files)) {
        mkdirSync(dirname(`${repo}/${path}`), { recursive: true });
        writeFileSync(`${repo}/${path}`, text);
    }
    return repo;
}

function createDetail(values: Partial<Detail>): Detail {
    return { eslintLines: [], eslintMessages: [], longCommentLines: [], lineCount: 10, missingTest: false, ...values };
}

function createSourceFacts(values: Partial<SourceFacts>): SourceFacts {
    return { exportedNames: [], untestable: [], hasBlockedInitializer: false, exportedValues: [], ...values };
}

function assertAMissingTestGetsTheAbsoluteTestTsPath(): void {
    const repo = createRepo({ "sub/a.ts": "x\n" });
    const facts = collectFixFacts(`${repo}/sub/a.ts`, repo, createDetail({ missingTest: true }), createSourceFacts({}), []);
    assert.equal(facts.testPath, `${repo}/sub/a.test.ts`);
    assert.equal(facts.isNewTestFile, true);
}

function assertAFileThatClaudePluginTestCoversGetsASpecTsPath(): void {
    const packageJson = JSON.stringify({ scripts: { "test:mods": "x &&~/.local/bin/claude plugin test mine/mod" } });
    const repo = createRepo({ "package.json": packageJson, "mine/mod/lib/a.ts": "x\n", "other/b.ts": "x\n" });
    const detail = createDetail({ missingTest: true });
    assert.equal(collectFixFacts(`${repo}/mine/mod/lib/a.ts`, repo, detail, createSourceFacts({}), []).testPath, `${repo}/mine/mod/lib/a.spec.ts`);
    assert.equal(collectFixFacts(`${repo}/other/b.ts`, repo, detail, createSourceFacts({}), []).testPath, `${repo}/other/b.test.ts`);
}

function assertAnExistingTestInTheRootTestsFolderIsTheTestPath(): void {
    const repo = createRepo({ "sub/a.ts": "x\n", "tests/a.test.ts": "x\n" });
    const facts = collectFixFacts(`${repo}/sub/a.ts`, repo, createDetail({}), createSourceFacts({}), []);
    assert.equal(facts.testPath, `${repo}/tests/a.test.ts`);
    assert.equal(facts.isNewTestFile, false);
}

function assertACssFileHasNoTestPathAndNoFunctionLists(): void {
    const repo = createRepo({ "a.css": "a {}\n" });
    const facts = collectFixFacts(`${repo}/a.css`, repo, createDetail({}), undefined, []);
    assert.equal(facts.testPath, undefined);
    assert.deepEqual(facts.functionsToTest, []);
    assert.deepEqual(facts.untestable, []);
}

test("test_a_missing_test_gets_the_absolute_test_ts_path", assertAMissingTestGetsTheAbsoluteTestTsPath);

test("test_a_file_that_claude_plugin_test_covers_gets_a_spec_ts_path", assertAFileThatClaudePluginTestCoversGetsASpecTsPath);

test("test_an_existing_test_in_the_root_tests_folder_is_the_test_path", assertAnExistingTestInTheRootTestsFolderIsTheTestPath);

test("test_a_css_file_has_no_test_path_and_no_function_lists", assertACssFileHasNoTestPathAndNoFunctionLists);
