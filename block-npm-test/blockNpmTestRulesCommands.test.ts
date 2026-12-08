import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { HookOutcome, createProjectFolder, getHookOutcome } from "./blockNpmTestRulesFixtures.ts";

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
