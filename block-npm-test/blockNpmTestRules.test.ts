// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { HookOutcome, createProjectFolder, createProjectWithSubfolder, getCtxExecuteToolName, getDeployScript, getHookOutcome } from "./blockNpmTestRulesFixtures.ts";
import { listOtherLanguagePlainCode, listOtherLanguageTestCode } from "./blockNpmTestRulesTestHelpers.ts";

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

test("test_bun_own_test_runner_does_not_read_the_test_script", { timeout: 300000 }, () => {
    for (const command of ["bun test", "bun --cwd=x test", "bun test --cwd x"]) {
        const project = createProjectWithSubfolder({ test: getDeployScript() }, { test: getDeployScript() });
        assert.equal(getHookOutcome({ command }, project), HookOutcome.RunInBackground, command);
    }
});

test("test_ctx_execute_shell_single_test_command_runs_in_background", () => {
    const outcome = getHookOutcome({ language: "shell", code: "bun test" }, createProjectFolder({}), getCtxExecuteToolName());
    assert.equal(outcome, HookOutcome.RunInBackground);
});

test("test_ctx_execute_shell_multi_part_test_command_is_denied_without_a_run", () => {
    const outcome = getHookOutcome({ language: "shell", code: "bun test | tail" }, createProjectFolder({}), getCtxExecuteToolName());
    assert.equal(outcome, HookOutcome.DeniedWithoutRun);
});

test("test_ctx_execute_other_language_with_runner_word_is_denied", () => {
    for (const [language, code] of listOtherLanguageTestCode()) {
        const outcome = getHookOutcome({ language, code }, createProjectFolder({}), getCtxExecuteToolName());
        assert.equal(outcome, HookOutcome.DeniedWithoutRun, code);
    }
});

test("test_ctx_execute_other_language_without_runner_word_passes", () => {
    for (const [language, code] of listOtherLanguagePlainCode()) {
        const outcome = getHookOutcome({ language, code }, createProjectFolder({}), getCtxExecuteToolName());
        assert.equal(outcome, HookOutcome.Silent, code);
    }
});
