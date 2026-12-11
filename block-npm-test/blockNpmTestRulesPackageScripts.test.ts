import { test } from "node:test";
import { strict as assert } from "node:assert";
import { HookOutcome, createProjectFolder, createProjectWithSubfolder, getDeployScript, getHookOutcome } from "./blockNpmTestRulesFixtures.ts";

/* obsolete: the hook no longer reads package.json script text
for (const tool of ["npm", "bun", "pnpm", "yarn"]) {
    test(`test_package_script_that_holds_a_runner_word_is_a_test: ${tool}`, () => {
        const project = createProjectFolder({ check: "bun test" });
        assert.equal(getHookOutcome({ command: `${tool} run check` }, project), HookOutcome.RunInBackground);
    });
}

for (const script of ["node --import tsx --test tests/", "npx jest --ci", "python -m pytest"]) {
    test(`test_package_script_text_is_read_for_runner_words: ${script}`, () => {
        const project = createProjectFolder({ check: script });
        assert.equal(getHookOutcome({ command: "bun run check" }, project), HookOutcome.RunInBackground);
    });
}

test("test_multi_part_package_script_run_is_denied_without_a_run", () => {
    const project = createProjectFolder({ check: "bun test" });
    assert.equal(getHookOutcome({ command: "bun run check | tail" }, project), HookOutcome.DeniedWithoutRun);
});
*/

/* obsolete: the hook no longer reads package.json script text
const UNSAFE_SCRIPT_RUNS = [
    ["npm run deploy", "deploy", DEPLOY_SCRIPT],
    ["bun run deploy", "deploy", DEPLOY_SCRIPT],
    ["npm test", "test", DEPLOY_SCRIPT],
    ["npm t", "test", DEPLOY_SCRIPT],
    ["npm run test", "test", DEPLOY_SCRIPT],
    ["bun run test", "test", DEPLOY_SCRIPT],
    ["yarn test", "test", DEPLOY_SCRIPT],
    ["pnpm test", "test", DEPLOY_SCRIPT],
    ["npm run test:unit", "test:unit", DEPLOY_SCRIPT],
    ["npm test", "test", "bun test; ./deploy.sh"],
    ["npm test", "test", "bun test | tee out.txt"],
    ["npm test", "test", "./deploy.sh"],
    ["npm run deploy", "deploy", 'bash -c "bun test"'],
];

for (const [command, name, script] of UNSAFE_SCRIPT_RUNS) {
    test(`test_script_that_is_not_a_single_test_command_is_denied: ${command} = ${script}`, () => {
        const project = createProjectFolder({ [name]: script });
        assert.equal(getHookOutcome({ command }, project), HookOutcome.DeniedWithoutRun);
    });
}
*/

test("test_npm_test_runs_in_background_whatever_the_test_script_holds", { timeout: 120000 }, () => {
    for (const script of [getDeployScript(), "bun test | tee out.txt", "./deploy.sh", "node fake-jest.cjs"]) {
        const project = createProjectFolder({ test: script });
        assert.equal(getHookOutcome({ command: "npm test" }, project), HookOutcome.RunInBackground);
    }
});

test("test_package_test_command_runs_in_background_without_reading_the_script", { timeout: 120000 }, () => {
    const commands = ["npm t", "npm run test", "bun run test", "yarn test", "pnpm test", "npm run-script test", "npm run test:unit"];
    for (const command of commands) {
        const scripts = { test: getDeployScript(), "test:unit": getDeployScript() };
        const project = createProjectWithSubfolder(scripts, scripts);
        assert.equal(getHookOutcome({ command }, project), HookOutcome.RunInBackground);
    }
});

test("test_package_test_command_with_folder_flag_runs_in_background_without_reading_the_script", { timeout: 120000 }, () => {
    const commands = [
        "npm --prefix x test", "npm test --prefix x", "npm --prefix=x test",
        "bun --cwd x test", "bun --cwd x run test", "yarn --cwd x test",
    ];
    for (const command of commands) {
        const scripts = { test: getDeployScript(), "test:unit": getDeployScript() };
        const project = createProjectWithSubfolder(scripts, scripts);
        assert.equal(getHookOutcome({ command }, project), HookOutcome.RunInBackground);
    }
});

test("test_other_script_name_is_not_a_test_command", { timeout: 120000 }, () => {
    const commands = [
        "bun run check", "npm run check", "pnpm run check", "yarn run check",
        "npm run deploy", "bun run check | tail", "bun --cwd x run check", "npm run check --prefix x",
    ];
    for (const command of commands) {
        const scripts = { check: "bun test", deploy: getDeployScript() };
        const project = createProjectWithSubfolder(scripts, scripts);
        assert.equal(getHookOutcome({ command }, project), HookOutcome.Silent);
    }
});

test("test_single_test_command_script_runs_in_background", { timeout: 120000 }, () => {
    for (const command of ["npm test", "bun run test", "yarn run test"]) {
        const project = createProjectFolder({ test: "bun test" });
        assert.equal(getHookOutcome({ command }, project), HookOutcome.RunInBackground);
    }
});
