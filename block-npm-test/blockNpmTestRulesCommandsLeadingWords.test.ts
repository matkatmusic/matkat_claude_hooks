import { describe, test } from "node:test";
import { test_assertMultiPartTestCommandIsDenied, test_assertSingleTestCommandRunsInBackground } from "./blockNpmTestRulesCommandsAsserts.ts";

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
