#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";

test("test_typescript_list_keeps_the_exact_names", () => {
    const allowedNames = JSON.parse(readFileSync(new URL("./allowedNames.json", import.meta.url), "utf8"));
    assert.deepEqual(allowedNames.typescript.functionNames, [
        "main", "toJSON", "toString", "writeln", "scrollToBottom", "onSelectionChange",
        "resize", "fit", "proposeDimensions", "observe", "unobserve", "disconnect",
    ]);
});

test("test_python_list_holds_the_forced_names", () => {
    const allowedNames = JSON.parse(readFileSync(new URL("./allowedNames.json", import.meta.url), "utf8"));
    const forcedNamePattern = new RegExp(allowedNames.python.functionNamePatterns.join("|"));
    assert.ok(allowedNames.python.functionNames.includes("tearDown"));
    assert.ok(allowedNames.python.propertyDecorators.includes("property"));
    assert.match("do_GET", forcedNamePattern);
    assert.match("visit_Name", forcedNamePattern);
});
