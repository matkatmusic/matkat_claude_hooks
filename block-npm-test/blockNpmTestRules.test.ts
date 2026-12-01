// #!/usr/bin/env bun
import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { execSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

function getHookSettings(): Record<string, string> {
    return {
        CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_DIR: "/tmp/tasktools-npm-test",
        CLAUDE_HOOKS_BLOCK_NPM_TEST_KILL_AFTER_SECONDS: "3600",
        CLAUDE_HOOKS_BLOCK_NPM_TEST_TEST_TIMEOUT_MS: "120000",
        CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_MAX_AGE_MS: "604800000",
    };
}

function getCtxExecuteToolName(): string {
    return "mcp__plugin_context-mode_context-mode__ctx_execute";
}

function getRealBunPath(): string {
    return execSync("command -v bun", { encoding: "utf8" }).trim();
}

enum HookOutcome {
    Silent = "silent",
    RunInBackground = "run in background",
    DeniedWithoutRun = "denied without run",
}

// Fake runners, so no real test runner starts and nothing is downloaded.
function createFakeProgramFolder(): string {
    const folder = mkdtempSync(`${tmpdir()}/fake-runners-`);
    const fakePrograms = ["bun", "bunx", "npm", "npx", "pnpm", "yarn", "node", "tsx", "pytest", "python", "python3", "make", "jest", "rtk", "timeout"];
    for (const program of fakePrograms) {
        writeFileSync(`${folder}/${program}`, "#!/bin/sh\nexit 0\n");
        chmodSync(`${folder}/${program}`, 0o755);
    }
    return folder;
}

function createProjectFolder(scripts?: Record<string, string>): string {
    const folder = mkdtempSync(`${tmpdir()}/rules-project-`);
    if (scripts !== undefined)
        writeFileSync(`${folder}/package.json`, JSON.stringify({ scripts }));
    return folder;
}

function spawnHook(toolInput: Record<string, string>, project: string, toolName: string) {
    const fakeFolder = createFakeProgramFolder();
    const env = { ...process.env, HOME: fakeFolder, PATH: `${fakeFolder}:${process.env.PATH}` };
    const input = JSON.stringify({ cwd: project, tool_name: toolName, tool_input: toolInput, settings: getHookSettings() });
    return spawnSync(getRealBunPath(), [`${import.meta.dirname}/blockNpmTest.ts`], { input, encoding: "utf8", env });
}

function getHookOutcome(toolInput: Record<string, string>, project: string, toolName = "Bash"): HookOutcome {
    const hook = spawnHook(toolInput, project, toolName);
    assert.equal(hook.status, 0, hook.stderr);
    if (hook.stdout === "")
        return HookOutcome.Silent;
    const output = JSON.parse(hook.stdout).hookSpecificOutput;
    assert.equal(output.permissionDecision, "deny");
    const monitorCommand = output.permissionDecisionReason.match(/monitorTestRun\.ts (\S+\.log)/);
    if (monitorCommand === null)
        return HookOutcome.DeniedWithoutRun;
    const monitor = spawnSync(getRealBunPath(), [`${import.meta.dirname}/monitorTestRun.ts`, monitorCommand[1], "30"], { encoding: "utf8" });
    assert.match(monitor.stdout, /TEST RUN FINISHED/);
    return HookOutcome.RunInBackground;
}

function listSingleTestCommands(): string[] {
    return [
        "bun test", "npm test", "npm run test", "bun run test",
        "npx vitest", "npx jest", "node --test", "tsx --test",
        "pytest", "python -m pytest", "make test", "VAR=x bun test",
        "bun test\n", "python3 -m pytest", "npx --yes jest", "bun --cwd x test",
        "npm --prefix x test", "npm run-script test", "bun run --silent test", "./node_modules/.bin/jest",
        "~/bun test", "bunx vitest", "bun x jest", "pnpm exec jest",
        "npm exec jest", "yarn jest", "time bun test", "env CI=1 bun test",
        "timeout 60 bun test", "exec bun test", "nohup bun test", "command bun test",
        "rtk bun test", "! bun test",
    ];
}

function test_assertSingleTestCommandRunsInBackground(command: string): void {
    assert.equal(getHookOutcome({ command }, createProjectFolder({})), HookOutcome.RunInBackground);
}

function registerSingleTestCommandTests(): void {
    for (const command of listSingleTestCommands()) {
        test(`test_single_test_command_runs_in_background: ${JSON.stringify(command)}`, test_assertSingleTestCommandRunsInBackground.bind(null, command));
    }
}

describe("single test commands", registerSingleTestCommandTests);

function listMultiPartTestCommands(): string[] {
    return [
        "cd x && bun test", "touch marker && bun test", "bun test; touch marker", "bun test\ntouch marker",
        "bun test || touch marker", "bun test | tail", "bun test 2>&1", "bun test > out.txt",
        "bun test>marker", "bun test < marker", "bun test &", "$(bun test)",
        "`bun test`", "bun test `touch marker`", "(bun test)", "{ bun test; }",
        "if true; then bun test; fi", "for x in 1; do bun test; done", 'bash -c "touch marker && bun test"',
        'A="x bun test x" touch marker; bun test', "A=x bun test touch marker; bun test", 'bun test -t "a|b"',
        // the inner shell reads this text again, so it can hold more commands
        'bash -c "bun test"', 'eval "bun test"', "bash -c 'bun test '$'\\x3b'' touch marker'",
        "eval bun test $'\\x3b' touch marker", "if bun test; then echo ok; fi",
        "while ! bun test; do sleep 1; done", "until npm test; do sleep 5; done",
    ];
}

function test_assertMultiPartTestCommandIsDenied(command: string): void {
    const project = createProjectFolder({});
    assert.equal(getHookOutcome({ command }, project), HookOutcome.DeniedWithoutRun);
    assert.equal(existsSync(`${project}/marker`), false);
}

function registerMultiPartTestCommandTests(): void {
    for (const command of listMultiPartTestCommands()) {
        test(`test_multi_part_test_command_is_denied_without_a_run: ${JSON.stringify(command)}`, test_assertMultiPartTestCommandIsDenied.bind(null, command));
    }
}

describe("multi part test commands", registerMultiPartTestCommandTests);

function listOtherCommands(): string[] {
    return [
        "git status", "ls tests/", "git status && ls tests/ | head", "echo bun test",
        'echo "bun test" | cat', "cat <<'EOF'\nbun test\nEOF", "bun build viewer.ts", "npm install",
        "bun run build", "bun run missing", "bun run test:baseline", "npm run test:baseline",
        // these search or stop running processes, and run no test
        `for p in $(pgrep -f 'bun test --timeout=120000'); do echo "$p $(lsof -a -p $p -d cwd -Fn | rg '^n')"; done`,
        'pgrep -f "bun test"',
        'ps aux | rg "npm test"',
        'pkill -f "bun test"',
    ];
}

function test_assertOtherCommandPasses(command: string): void {
    const project = createProjectFolder({ build: "bun build viewer.ts", "test:baseline": "bun test" });
    assert.equal(getHookOutcome({ command }, project), HookOutcome.Silent);
}

function registerOtherCommandTests(): void {
    for (const command of listOtherCommands()) {
        test(`test_command_that_is_not_a_test_passes: ${JSON.stringify(command)}`, test_assertOtherCommandPasses.bind(null, command));
    }
}

describe("commands that are not tests", registerOtherCommandTests);

function test_assertBunRunScriptPassesWithoutPackageJson(): void {
    assert.equal(getHookOutcome({ command: "bun run script.ts" }, createProjectFolder()), HookOutcome.Silent);
}

test("test_bun_run_script_passes_in_a_folder_without_package_json", test_assertBunRunScriptPassesWithoutPackageJson);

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

function getDeployScript(): string {
    return "bun test && ./deploy.sh";
}

// The chat folder and its subfolder x each get their own package.json.
function createProjectWithSubfolder(chatScripts: Record<string, string>, subfolderScripts: Record<string, string>): string {
    const folder = createProjectFolder(chatScripts);
    mkdirSync(`${folder}/x`);
    writeFileSync(`${folder}/x/package.json`, JSON.stringify({ scripts: subfolderScripts }));
    return folder;
}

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
