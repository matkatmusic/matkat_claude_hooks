import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { RUN_VALUE_NAMES } from "../../claude-tmux/individualSession/singleChat.ts";
import { buildRunChatEnvironmentWords } from "./startDebtSession.ts";

function readRunValue(name: string): string {
    const [program, ...words] = buildRunChatEnvironmentWords();
    return spawnSync(program, [...words, "printenv", name], { encoding: "utf8" }).stdout.trimEnd();
}

test("test_run_chat_environment_words_set_every_run_value", () => {
    for (const runValueName of RUN_VALUE_NAMES)
        assert.notEqual(readRunValue(runValueName), "", runValueName);
});

test("test_run_chat_environment_words_turn_the_reports_off", () => {
    assert.equal(readRunValue("CLAUDE_TMUX_REPORTS"), "off");
});

test("test_run_chat_environment_words_turn_the_advisor_off", () => {
    assert.equal(readRunValue("CLAUDE_CODE_DISABLE_ADVISOR_TOOL"), "1");
});

test("test_the_advisor_switch_is_a_run_value_that_a_swap_keeps", () => {
    assert.ok(RUN_VALUE_NAMES.includes("CLAUDE_CODE_DISABLE_ADVISOR_TOOL"));
});

test("test_run_chat_flags_name_a_settings_file_that_exists", () => {
    const settingsPath = /--settings '([^']+)'/.exec(readRunValue("CLAUDE_TMUX_CHAT_FLAGS"))?.[1] ?? "";
    assert.ok(existsSync(settingsPath));
});
