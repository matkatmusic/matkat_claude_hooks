import { test } from "node:test";
import { test_assertMultiPartTestCommandIsDenied, test_assertSingleTestCommandRunsInBackground } from "./blockNpmTestRulesCommandsAsserts.ts";

test("test_test_command_in_bash_c_behind_a_leading_word_is_blocked", { timeout: 120000 }, () => {
    const commands = [
        'X=1 bash -c "bun test"', 'time bash -c "bun test"', 'env X=1 bash -c "bun test"', 'env CI=1 sh -c "bun test"',
        'timeout 60 zsh -c "bun test"', 'X=1 eval "bun test"', '/bin/bash -c "bun test"', '/usr/bin/env bash -c "bun test"',
        'X=/a/rtk eval "bun test"',
    ];
    for (const command of commands)
        test_assertMultiPartTestCommandIsDenied(command);
});

test("test_rtk_by_full_path_with_quoted_script_is_blocked", () => {
    const quotedScripts = ['/opt/homebrew/bin/rtk proxy "bun test"', '/opt/homebrew/bin/rtk run -c "bun test"'];
    for (const command of quotedScripts)
        test_assertMultiPartTestCommandIsDenied(command);
});

test("test_rtk_by_full_path_with_plain_command_is_blocked", { timeout: 120000 }, () => {
    const plainCommands = [
        "/opt/homebrew/bin/rtk proxy bun test", "/opt/homebrew/bin/rtk bun test", '"/a b/bin/rtk" bun test',
        "/usr/bin/env bun test", "/opt/homebrew/bin/bun test", "./node_modules/.bin/vitest", '"/a b/bin/bun" test',
    ];
    for (const command of plainCommands)
        test_assertSingleTestCommandRunsInBackground(command);
});

test("test_test_command_behind_a_leading_word_with_flags_is_blocked", { timeout: 120000 }, () => {
    const commands = [
        "env -i bun test", "env -u HOME bun test", "command -p bun test", "timeout 60 bun test",
        "timeout -k 5 60 bun test", "timeout -s KILL 60 bun test", "timeout --signal=KILL 60 bun test",
        "nice -n 5 bun test", "time -p bun test", "exec -a x bun test", "nohup -- bun test",
    ];
    for (const command of commands)
        test_assertSingleTestCommandRunsInBackground(command);
});

test("test_test_command_in_bash_c_behind_other_flags_is_blocked", { timeout: 120000 }, () => {
    const commands = [
        'bash -x -c "bun test"', 'bash -e -c "bun test"', 'bash -lc "bun test"', 'bash -o pipefail -c "bun test"',
        'bash -eo pipefail -c "bun test"', 'bash --norc -c "bun test"', 'zsh -l -c "bun test"', 'env -i bash -x -c "bun test"',
    ];
    for (const command of commands)
        test_assertMultiPartTestCommandIsDenied(command);
});
