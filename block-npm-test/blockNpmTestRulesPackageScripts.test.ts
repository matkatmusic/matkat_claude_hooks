import { describe, test } from "node:test";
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

function test_assertNpmTestRunsInBackground(script: string): void {
    const project = createProjectFolder({ test: script });
    assert.equal(getHookOutcome({ command: "npm test" }, project), HookOutcome.RunInBackground);
}

function registerNpmTestScriptTests(): void {
    for (const script of [getDeployScript(), "bun test | tee out.txt", "./deploy.sh", "node fake-jest.cjs"]) {
        test(`test_npm_test_runs_in_background_whatever_the_test_script_holds: ${script}`, test_assertNpmTestRunsInBackground.bind(null, script));
    }
}

describe("npm test scripts", registerNpmTestScriptTests);

function listPackageTestCommands(): string[] {
    return [
        "npm t", "npm run test", "bun run test", "yarn test", "pnpm test",
        "npm run-script test", "npm run test:unit",
        "npm --prefix x test", "npm test --prefix x", "npm --prefix=x test",
        "bun --cwd x test", "bun --cwd x run test", "yarn --cwd x test",
    ];
}

function test_assertPackageTestCommandRunsInBackground(command: string): void {
    const scripts = { test: getDeployScript(), "test:unit": getDeployScript() };
    const project = createProjectWithSubfolder(scripts, scripts);
    assert.equal(getHookOutcome({ command }, project), HookOutcome.RunInBackground);
}

function registerPackageTestCommandTests(): void {
    for (const command of listPackageTestCommands()) {
        test(`test_package_test_command_runs_in_background_without_reading_the_script: ${command}`, test_assertPackageTestCommandRunsInBackground.bind(null, command));
    }
}

describe("package test commands", registerPackageTestCommandTests);

function listOtherScriptNameCommands(): string[] {
    return [
        "bun run check",
        "npm run check",
        "pnpm run check",
        "yarn run check",
        "npm run deploy",
        "bun run check | tail",
        "bun --cwd x run check",
        "npm run check --prefix x",
    ];
}

function test_assertOtherScriptNamePasses(command: string): void {
    const scripts = { check: "bun test", deploy: getDeployScript() };
    const project = createProjectWithSubfolder(scripts, scripts);
    assert.equal(getHookOutcome({ command }, project), HookOutcome.Silent);
}

function registerOtherScriptNameTests(): void {
    for (const command of listOtherScriptNameCommands()) {
        test(`test_other_script_name_is_not_a_test_command: ${command}`, test_assertOtherScriptNamePasses.bind(null, command));
    }
}

describe("other script names", registerOtherScriptNameTests);

function test_assertSingleTestScriptRunsInBackground(command: string): void {
    const project = createProjectFolder({ test: "bun test" });
    assert.equal(getHookOutcome({ command }, project), HookOutcome.RunInBackground);
}

function registerSingleTestScriptTests(): void {
    for (const command of ["npm test", "bun run test", "yarn run test"]) {
        test(`test_single_test_command_script_runs_in_background: ${command}`, test_assertSingleTestScriptRunsInBackground.bind(null, command));
    }
}

describe("single test command scripts", registerSingleTestScriptTests);
