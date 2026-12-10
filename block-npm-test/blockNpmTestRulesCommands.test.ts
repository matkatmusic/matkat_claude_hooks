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
        "rtk proxy bun test", "rtk proxy npm test", "rtk proxy bun test path/a.test.ts",
        "rtk test bun test", "rtk err bun test", "rtk summary bun test", "rtk run bun test", "rtk bypass bun test", "rtk -vv --skip-env bun test", "rtk bypass --skip-env bun test", "rtk -v npm test", "rtk --verbose proxy npx vitest",    ];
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
        "touch marker; rtk proxy bun test", "cd x && rtk bypass bun test", "cd x && rtk -v bun test",
        ...listRtkScriptCommands(),
    ];
}

// rtk reads the text of these again, so it can hold more commands.
function listRtkScriptCommands(): string[] {
    return [
        'rtk run -c "cd x && bun test"', "rtk run -c 'bun test'", 'rtk run -c "npm test"', 'rtk run --command="bun test"',
        'rtk run --shell zsh -c "bun test"', 'rtk -v run -c "npx vitest"', 'cd x && rtk run -c "bun test"',
        'rtk bypass "bun test"', "rtk proxy 'npm test'", 'touch marker; rtk proxy "bun test"', 'rtk -v proxy "bun test"',
        'rtk bypass rtk run -c "bun test"', 'rtk proxy bash -c "bun test"',
        'X=1 rtk proxy "bun test"', 'time rtk run -c "bun test"', 'env CI=1 rtk run --command "bun test"', 'rtk run -c "bun test" --skip-env',
        'rtk run --shell /bin/zsh -c "bun test"', 'rtk run --shell fish -c "bun test"', "rtk run --command=pytest", "rtk run -c=pytest",    ];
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
        "rtk proxy git add x", "rtk proxy echo bun test", "rtk test -f x",
        "rtk -v git status", 'rtk run -c "git status"', 'rtk proxy "echo hi"',
        'rtk rg "bun test" .', 'rtk proxy git commit -m "bun test"', "rtk proxy git -c core.pager=cat log",
        'X=1 bash -c "git status"', "/opt/homebrew/bin/rtk proxy git add x", "/usr/bin/env git status", "/usr/bin/git status",
        "env -i git status", "timeout -k 5 60 git status", 'bash -x -c "git status"', 'bash -lc "git status"',
        // -v and -V only print where the program is
        "command -v pytest", "command -V jest", 'bash -o pipefail -c "git status"',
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

function test_assertTestCommandBehindRtkProxyIsBlocked(): void {
    // The command shape that passed the hook: a cd chain, rtk proxy before the test, and a pipe.
    const command = "cd x && rtk proxy git add y && rtk proxy bun test 2>&1 | head -5";
    assert.equal(getHookOutcome({ command }, createProjectFolder({})), HookOutcome.DeniedWithoutRun);
}

test("test_test_command_behind_rtk_proxy_is_blocked", test_assertTestCommandBehindRtkProxyIsBlocked);

function test_assertTestCommandInRtkRunCIsBlocked(): void {
    // rtk gives the text after -c or --command to a shell, like bash -c.
    assert.equal(getHookOutcome({ command: 'rtk run -c "bun test"' }, createProjectFolder({})), HookOutcome.DeniedWithoutRun);
    assert.equal(getHookOutcome({ command: 'rtk run --command "bun test"' }, createProjectFolder({})), HookOutcome.DeniedWithoutRun);
}

test("test_test_command_in_rtk_run_c_is_blocked", test_assertTestCommandInRtkRunCIsBlocked);

function test_assertTestCommandBehindAnRtkFlagIsBlocked(): void {
    // A flag of rtk can stand before the subcommand, or before the test command.
    assert.equal(getHookOutcome({ command: "rtk -v proxy bun test" }, createProjectFolder({})), HookOutcome.RunInBackground);
    assert.equal(getHookOutcome({ command: "rtk -v bun test" }, createProjectFolder({})), HookOutcome.RunInBackground);
}

test("test_test_command_behind_an_rtk_flag_is_blocked", test_assertTestCommandBehindAnRtkFlagIsBlocked);

function test_assertQuotedTestCommandBehindRtkProxyIsBlocked(): void {
    // The whole test command is one quoted word.
    assert.equal(getHookOutcome({ command: 'rtk proxy "bun test"' }, createProjectFolder({})), HookOutcome.DeniedWithoutRun);
}

test("test_quoted_test_command_behind_rtk_proxy_is_blocked", test_assertQuotedTestCommandBehindRtkProxyIsBlocked);

function listShellScriptsBehindLeadingWords(): string[] {
    return [
        'X=1 bash -c "bun test"', 'time bash -c "bun test"', 'env X=1 bash -c "bun test"', 'env CI=1 sh -c "bun test"',
        'timeout 60 zsh -c "bun test"', 'X=1 eval "bun test"', '/bin/bash -c "bun test"', '/usr/bin/env bash -c "bun test"',
        'X=/a/rtk eval "bun test"',
    ];
}

function registerShellScriptsBehindLeadingWordsTests(): void {
    for (const command of listShellScriptsBehindLeadingWords())
        test(`test_test_command_in_bash_c_behind_a_leading_word_is_blocked: ${JSON.stringify(command)}`, test_assertMultiPartTestCommandIsDenied.bind(null, command));
}

describe("shell scripts behind leading words", registerShellScriptsBehindLeadingWordsTests);

function registerRtkByFullPathTests(): void {
    const quotedScripts = ['/opt/homebrew/bin/rtk proxy "bun test"', '/opt/homebrew/bin/rtk run -c "bun test"'];
    for (const command of quotedScripts)
        test(`test_rtk_by_full_path_is_blocked: ${JSON.stringify(command)}`, test_assertMultiPartTestCommandIsDenied.bind(null, command));
    const plainCommands = [
        "/opt/homebrew/bin/rtk proxy bun test", "/opt/homebrew/bin/rtk bun test", '"/a b/bin/rtk" bun test',
        "/usr/bin/env bun test", "/opt/homebrew/bin/bun test", "./node_modules/.bin/vitest", '"/a b/bin/bun" test',
    ];
    for (const command of plainCommands)
        test(`test_rtk_by_full_path_is_blocked: ${JSON.stringify(command)}`, test_assertSingleTestCommandRunsInBackground.bind(null, command));
}

describe("programs by full path", registerRtkByFullPathTests);

function listTestCommandsBehindLeadingWordsWithFlags(): string[] {
    return [
        "env -i bun test", "env -u HOME bun test", "command -p bun test", "timeout 60 bun test",
        "timeout -k 5 60 bun test", "timeout -s KILL 60 bun test", "timeout --signal=KILL 60 bun test",
        "nice -n 5 bun test", "time -p bun test", "exec -a x bun test", "nohup -- bun test",
    ];
}

function registerLeadingWordsWithFlagsTests(): void {
    for (const command of listTestCommandsBehindLeadingWordsWithFlags())
        test(`test_test_command_behind_a_leading_word_with_flags_is_blocked: ${JSON.stringify(command)}`, test_assertSingleTestCommandRunsInBackground.bind(null, command));
}

describe("leading words with flags", registerLeadingWordsWithFlagsTests);

function listShellScriptsBehindOtherFlags(): string[] {
    return [
        'bash -x -c "bun test"', 'bash -e -c "bun test"', 'bash -lc "bun test"', 'bash -o pipefail -c "bun test"',
        'bash -eo pipefail -c "bun test"', 'bash --norc -c "bun test"', 'zsh -l -c "bun test"', 'env -i bash -x -c "bun test"',
    ];
}

function registerShellScriptsBehindOtherFlagsTests(): void {
    for (const command of listShellScriptsBehindOtherFlags())
        test(`test_test_command_in_bash_c_behind_other_flags_is_blocked: ${JSON.stringify(command)}`, test_assertMultiPartTestCommandIsDenied.bind(null, command));
}

describe("shell scripts behind other flags", registerShellScriptsBehindOtherFlagsTests);
