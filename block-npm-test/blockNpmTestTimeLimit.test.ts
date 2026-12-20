import { test } from "node:test";
import { strict as assert } from "node:assert";
import { addTestTimeLimit } from "./blockNpmTestTimeLimit.ts";

test("test_bun_test_gets_the_time_limit_flag_right_after_test", () => {
    // Scenario: a plain bun test command gets the flag before the file names.
    assert.equal(addTestTimeLimit("bun test"), "bun test --timeout=120000");
    assert.equal(addTestTimeLimit("bun test a.test.ts b.test.ts"), "bun test --timeout=120000 a.test.ts b.test.ts");
});

test("test_bun_test_with_a_double_dash_gets_the_flag_before_the_double_dash", () => {
    assert.equal(addTestTimeLimit("bun test -- a.test.ts"), "bun test --timeout=120000 -- a.test.ts");
});

test("test_bun_test_with_a_folder_flag_or_env_words_gets_the_flag", () => {
    assert.equal(addTestTimeLimit("bun --cwd=/tmp/x test a.test.ts"), "bun --cwd=/tmp/x test --timeout=120000 a.test.ts");
    assert.equal(addTestTimeLimit("A=1 bun test a.test.ts"), "A=1 bun test --timeout=120000 a.test.ts");
});

test("test_a_command_with_its_own_timeout_stays_as_it_is", () => {
    assert.equal(addTestTimeLimit("bun test --timeout=5000 a.test.ts"), "bun test --timeout=5000 a.test.ts");
    assert.equal(addTestTimeLimit("bun test --timeout 5000 a.test.ts"), "bun test --timeout 5000 a.test.ts");
});

test("test_package_scripts_and_other_runners_stay_as_they_are", () => {
    assert.equal(addTestTimeLimit("bun run test"), "bun run test");
    assert.equal(addTestTimeLimit("npm test"), "npm test");
    assert.equal(addTestTimeLimit("pytest tests/"), "pytest tests/");
    assert.equal(addTestTimeLimit("bun --cwd /tmp/x test"), "bun --cwd /tmp/x test");
});
