#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { isBashContentWrite } from "./bashContentWrite.ts";

// weak test (4): same inputs and results as "blocks commands that write file content" in block-bash-edits/blockBashEdits.test.ts

// weak test (4): same inputs and results as the file descriptor and python inline tests in block-bash-edits/blockBashEdits.test.ts

// weak test (4): same inputs and results as "allows descriptor dups, dev null, and quoted text" in block-bash-edits/blockBashEdits.test.ts

function test_allows_read_only_o_flags(): void {
    assert.equal(isBashContentWrite("curl -s -o /dev/null -w '%{http_code}' https://example.com"), false);
    assert.equal(isBashContentWrite("plutil -convert json -o - f.plist | jq ."), false);
    assert.equal(isBashContentWrite("ssh -o ConnectTimeout=10 host uptime"), false);
    assert.equal(isBashContentWrite("ssh -o BatchMode=yes host ls"), false);
    assert.equal(isBashContentWrite("find . -name a -o -name b"), false);
    assert.equal(isBashContentWrite("git ls-files -o --exclude-standard"), false);
}

function test_blocks_o_flags_that_write_a_file(): void {
    assert.equal(isBashContentWrite("curl -o out.html https://x"), true);
    assert.equal(isBashContentWrite("gcc -o prog main.c"), true);
    assert.equal(isBashContentWrite("sort -o out.txt in.txt"), true);
}

function test_allows_paste_sd(): void {
    assert.equal(isBashContentWrite("ls | paste -sd, -"), false);
    assert.equal(isBashContentWrite("ps -o pid | paste -sd' ' | fold -w 200"), false);
}

function test_blocks_sd_as_a_command(): void {
    assert.equal(isBashContentWrite("sd foo bar file.txt"), true);
    assert.equal(isBashContentWrite("echo hi && sd a b f"), true);
    assert.equal(isBashContentWrite("foo || sd a b f"), true);
    assert.equal(isBashContentWrite("foo; sd a b f"), true);
    assert.equal(isBashContentWrite("echo $(sd a b f)"), true);
}

// weak test (4): same inputs and results as "allows commands that do not write file content" in block-bash-edits/blockBashEdits.test.ts

function main(): void {
    test("allows read-only -o flags", test_allows_read_only_o_flags);
    test("blocks -o flags that write a file", test_blocks_o_flags_that_write_a_file);
    test("allows paste -sd", test_allows_paste_sd);
    test("blocks sd as a command", test_blocks_sd_as_a_command);
}

if (import.meta.main) {
    main();
}
