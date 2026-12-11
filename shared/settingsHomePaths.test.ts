import { test } from "node:test";
import { strict as assert } from "node:assert";
import { homedir } from "node:os";
import { getValues } from "./settings.ts";

test("test_session_state_folder_with_home_sign_is_the_full_home_path", () => {
    const user = { enablements: {}, values: { shared: { CLAUDE_HOOKS_SESSION_STATE_DIR: "~/.claude/claude_hooks" } }, hooks: [] };
    const defaults = { enablements: {}, values: {}, hooks: [] };
    const values = getValues({ defaults, user, dispatcherDir: "/unused" }, "unlistedItems");
    assert.equal(values.CLAUDE_HOOKS_SESSION_STATE_DIR, `${homedir()}/.claude/claude_hooks`);
});

test("test_debt_log_folder_with_home_sign_is_the_full_home_path", () => {
    const user = { enablements: {}, values: { debtRatchet: { CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR: "~/.claude/array-debt" } }, hooks: [] };
    const defaults = { enablements: {}, values: {}, hooks: [] };
    const values = getValues({ defaults, user, dispatcherDir: "/unused" }, "debtRatchet");
    assert.equal(values.CLAUDE_HOOKS_DEBT_RATCHET_LEDGER_DIR, `${homedir()}/.claude/array-debt`);
});

test("test_tasks_folder_with_home_sign_is_the_full_home_path", () => {
    const user = { enablements: {}, values: { unlistedItems: { CLAUDE_HOOKS_TASKS_DIR: "~/.claude/tasks" } }, hooks: [] };
    const defaults = { enablements: {}, values: {}, hooks: [] };
    const values = getValues({ defaults, user, dispatcherDir: "/unused" }, "unlistedItems");
    assert.equal(values.CLAUDE_HOOKS_TASKS_DIR, `${homedir()}/.claude/tasks`);
});
