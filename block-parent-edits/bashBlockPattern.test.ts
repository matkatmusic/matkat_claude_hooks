import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isBashCommandBlocked } from "./bashBlockPattern.ts";

function test_assert_redirect_to_real_file_is_blocked(): void {
    assert.equal(isBashCommandBlocked("echo hi > out.txt"), true);
}

function test_assert_ls_is_allowed(): void {
    assert.equal(isBashCommandBlocked("ls"), false);
}

function test_assert_redirect_into_idle_state_folder_is_allowed(): void {
    assert.equal(isBashCommandBlocked("echo '{}' > /tmp/.idleState/x.json"), false);
}

function test_assert_rg_o_is_allowed_but_sort_o_file_is_blocked(): void {
    assert.equal(isBashCommandBlocked("rg -o foo | head -2"), false);
    assert.equal(isBashCommandBlocked("sort -o out.txt in"), true);
}

function test_read_only_ps_is_allowed(): void {
    assert.equal(isBashCommandBlocked("ps -p 1234 -o pid,etime"), false);
    assert.equal(isBashCommandBlocked("ps aux"), false);
}

function test_read_only_o_flags_are_allowed(): void {
    assert.equal(isBashCommandBlocked("curl -s -o /dev/null -w '%{http_code}' https://example.com"), false);
    assert.equal(isBashCommandBlocked("plutil -convert json -o - f.plist | jq ."), false);
    assert.equal(isBashCommandBlocked("ssh -o ConnectTimeout=10 host uptime"), false);
    assert.equal(isBashCommandBlocked("ssh -o BatchMode=yes host ls"), false);
    assert.equal(isBashCommandBlocked("find . -name a -o -name b"), false);
    assert.equal(isBashCommandBlocked("git ls-files -o --exclude-standard"), false);
}

function test_assert_o_flags_that_write_a_file_are_blocked(): void {
    assert.equal(isBashCommandBlocked("curl -o out.html https://x"), true);
    assert.equal(isBashCommandBlocked("gcc -o prog main.c"), true);
    assert.equal(isBashCommandBlocked("sort -o out.txt in.txt"), true);
}

function test_assert_paste_sd_is_allowed(): void {
    assert.equal(isBashCommandBlocked("ls | paste -sd, -"), false);
    assert.equal(isBashCommandBlocked("ps -o pid | paste -sd' ' | fold -w 200"), false);
}

function test_assert_sd_as_a_command_is_blocked(): void {
    assert.equal(isBashCommandBlocked("sd foo bar file.txt"), true);
    assert.equal(isBashCommandBlocked("echo hi && sd a b f"), true);
    assert.equal(isBashCommandBlocked("echo $(sd a b f)"), true);
}

function main(): void {
    test("isBashCommandBlocked: a redirect to a real file is blocked", test_assert_redirect_to_real_file_is_blocked);
    test("isBashCommandBlocked: ls is allowed", test_assert_ls_is_allowed);
    test("isBashCommandBlocked: a redirect into a .idleState folder is allowed", test_assert_redirect_into_idle_state_folder_is_allowed);
    test("isBashCommandBlocked: rg -o is allowed but sort -o file is blocked", test_assert_rg_o_is_allowed_but_sort_o_file_is_blocked);
    test("isBashCommandBlocked: read-only ps is allowed", test_read_only_ps_is_allowed);
    test("isBashCommandBlocked: read-only -o flags are allowed", test_read_only_o_flags_are_allowed);
    test("isBashCommandBlocked: -o flags that write a file are blocked", test_assert_o_flags_that_write_a_file_are_blocked);
    test("isBashCommandBlocked: paste -sd is allowed", test_assert_paste_sd_is_allowed);
    test("isBashCommandBlocked: sd as a command is blocked", test_assert_sd_as_a_command_is_blocked);
}

if (import.meta.main) {
    main();
}
