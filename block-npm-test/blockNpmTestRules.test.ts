// #!/usr/bin/env bun
import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { HookOutcome, createProjectFolder, createProjectWithSubfolder, getCtxExecuteToolName, getDeployScript, getHookOutcome } from "./blockNpmTestRulesFixtures.ts";

/* obsolete: the hook no longer reads package.json script text
const SUBFOLDER_SCRIPT_RUNS = [
    "npm --prefix x run check",
    "npm run check --prefix x",
    "npm --prefix=x run check",
    "bun --cwd x run check",
    "bun run --cwd x check",
    "bun --cwd=x run check",
    "yarn --cwd x run check",
];

for (const command of SUBFOLDER_SCRIPT_RUNS) {
    test(`test_script_is_read_from_the_folder_flag: ${command}`, () => {
        const project = createProjectWithSubfolder({}, { check: "bun test" });
        assert.equal(getHookOutcome({ command }, project), HookOutcome.RunInBackground);
    });
}

const UNSAFE_SUBFOLDER_TEST_RUNS = [
    "npm --prefix x test",
    "npm test --prefix x",
    "npm --prefix=x test",
    "bun --cwd x test",
    "bun --cwd x run test",
    "yarn --cwd x test",
];

for (const command of UNSAFE_SUBFOLDER_TEST_RUNS) {
    test(`test_unsafe_script_in_the_folder_flag_folder_is_denied: ${command}`, () => {
        const project = createProjectWithSubfolder({ test: "bun test" }, { test: DEPLOY_SCRIPT });
        assert.equal(getHookOutcome({ command }, project), HookOutcome.DeniedWithoutRun);
    });
}

for (const command of ["npm --prefix x run check", "bun --cwd x run check"]) {
    test(`test_chat_folder_script_is_ignored_when_a_folder_flag_is_given: ${command}`, () => {
        const project = createProjectWithSubfolder({ check: "bun test" }, { check: "tsc" });
        assert.equal(getHookOutcome({ command }, project), HookOutcome.Silent);
    });
}

// bun, yarn and pnpm give the words after the script name to the script
for (const command of ["bun run check --cwd x", "yarn run check --cwd x"]) {
    test(`test_folder_flag_after_the_script_name_is_ignored: ${command}`, () => {
        const project = createProjectWithSubfolder({ check: DEPLOY_SCRIPT }, { check: "bun test" });
        assert.equal(getHookOutcome({ command }, project), HookOutcome.DeniedWithoutRun);
    });
}
*/

function test_assertBunTestRunnerIgnoresTestScript(command: string): void {
    const project = createProjectWithSubfolder({ test: getDeployScript() }, { test: getDeployScript() });
    assert.equal(getHookOutcome({ command }, project), HookOutcome.RunInBackground);
}

function registerBunTestRunnerTests(): void {
    for (const command of ["bun test", "bun --cwd=x test", "bun test --cwd x"]) {
        test(`test_bun_own_test_runner_does_not_read_the_test_script: ${command}`, test_assertBunTestRunnerIgnoresTestScript.bind(null, command));
    }
}

describe("bun own test runner", registerBunTestRunnerTests);

function test_assertCtxExecuteShellSingleTestRunsInBackground(): void {
    const outcome = getHookOutcome({ language: "shell", code: "bun test" }, createProjectFolder({}), getCtxExecuteToolName());
    assert.equal(outcome, HookOutcome.RunInBackground);
}

test("test_ctx_execute_shell_single_test_command_runs_in_background", test_assertCtxExecuteShellSingleTestRunsInBackground);

function test_assertCtxExecuteShellMultiPartTestIsDenied(): void {
    const outcome = getHookOutcome({ language: "shell", code: "bun test | tail" }, createProjectFolder({}), getCtxExecuteToolName());
    assert.equal(outcome, HookOutcome.DeniedWithoutRun);
}

test("test_ctx_execute_shell_multi_part_test_command_is_denied_without_a_run", test_assertCtxExecuteShellMultiPartTestIsDenied);

function listOtherLanguageTestCode(): string[][] {
    return [
        ["javascript", 'spawn("bun", ["test"])'],
        ["javascript", 'execSync("npx jest")'],
        ["javascript", 'spawn("node", ["--test"])'],
        ["javascript", 'execSync("/usr/local/bin/bun test")'],
        ["python", 'subprocess.run(["pytest"])'],
        ["python", 'subprocess.run(["python", "-m", "pytest"])'],
        ["typescript", "await $`npm run test:unit`"],
        ["bash", "bun test"],
    ];
}

function test_assertOtherLanguageRunnerWordIsDenied(language: string, code: string): void {
    const outcome = getHookOutcome({ language, code }, createProjectFolder({}), getCtxExecuteToolName());
    assert.equal(outcome, HookOutcome.DeniedWithoutRun);
}

function registerOtherLanguageTestCodeTests(): void {
    for (const [language, code] of listOtherLanguageTestCode()) {
        test(`test_ctx_execute_other_language_with_runner_word_is_denied: ${code}`, test_assertOtherLanguageRunnerWordIsDenied.bind(null, language, code));
    }
}

describe("other language code with a runner word", registerOtherLanguageTestCodeTests);

function listOtherLanguagePlainCode(): string[][] {
    return [
        ["javascript", "console.log(/x/.test(text))"],
        ["javascript", 'require("./a.test.ts")'],
        ["javascript", 'spawn("bun", ["build"])'],
        ["python", "def test_x(): pass"],
        ["javascript", 'run("npm run test:baseline")'],
    ];
}

function test_assertOtherLanguagePlainCodePasses(language: string, code: string): void {
    const outcome = getHookOutcome({ language, code }, createProjectFolder({}), getCtxExecuteToolName());
    assert.equal(outcome, HookOutcome.Silent);
}

function registerOtherLanguagePlainCodeTests(): void {
    for (const [language, code] of listOtherLanguagePlainCode()) {
        test(`test_ctx_execute_other_language_without_runner_word_passes: ${code}`, test_assertOtherLanguagePlainCodePasses.bind(null, language, code));
    }
}

describe("other language code without a runner word", registerOtherLanguagePlainCodeTests);
