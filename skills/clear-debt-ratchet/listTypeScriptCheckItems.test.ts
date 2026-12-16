// The messages of one .ts, .css or .html file: each with its group and the function that holds it.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { RuleGroup } from "./checkBatch.ts";
import { createFolder } from "./formatDebtCheckTestHelpers.ts";
import { listTypeScriptCheckItems } from "./listTypeScriptCheckItems.ts";
import { countRules, listItemsOfFile, listItemsOfGroup, listPlaces } from "./listTypeScriptCheckItemsTestHelpers.ts";

test("test_each_kind_of_long_function_has_the_too_long_group", () => {
    // a declaration, an async function, a method and an arrow function, each too long
    const body = "    value += 1;\n".repeat(20);
    const declaration = `export function getOne(value: number): void {\n${body}}\n`;
    const asynchronous = `export async function getTwo(value: number): Promise<void> {\n${body}}\n`;
    const method = `export class Box {\n    public getThree(value: number): void {\n${body}    }\n}\n`;
    const arrow = `export const getFour = (value: number): void => {\n${body}};\n`;
    const items = listItemsOfGroup(listItemsOfFile("sample.ts", declaration + asynchronous + method + arrow), RuleGroup.TooLong);
    assert.deepEqual(listPlaces(items), ["line 1 getOne (22 lines)", "line 23 getTwo (22 lines)", "line 46 getThree (22 lines)", "line 69 getFour (22 lines)"]);
    assert.equal(countRules(items), 1);
});

test("test_a_typescript_name_without_a_verb_has_the_function_name_group", () => {
    const items = listItemsOfFile("sample.ts", "export function totals(): void {\n}\n");
    assert.deepEqual(listPlaces(listItemsOfGroup(items, RuleGroup.FunctionName)), ["line 1 totals"]);
});

test("test_each_call_rule_of_the_debt_config_has_the_calls_group", () => {
    const lines = [
        "export function getOne(values: number[]): void {",
        "    values.map(Number);",
        "    if (/a/.test(\"a\"))",
        "        values.sort(() => 1);",
        // "    if (values.length > 0 && values.length < 3)",
        "    if (values.length > 0 && values.length < 3 && values.length != 2)",
        "        values.pop();",
        "    values.slice().reverse().sort();",
        "}",
    ];
    const items = listItemsOfFile("sample.ts", `${lines.join("\n")}\n`);
    // The call-in-if rule is off since 2026-12-15, so six rules became five.
    // assert.equal(countRules(listItemsOfGroup(items, RuleGroup.Calls)), 6);
    assert.equal(countRules(listItemsOfGroup(items, RuleGroup.Calls)), 5);
    assert.deepEqual(listItemsOfGroup(items, RuleGroup.Other), []);
});

test("test_a_module_level_typescript_message_has_no_function", () => {
    const items = listItemsOfGroup(listItemsOfFile("sample.ts", "export const total = 1;\n"), RuleGroup.TopLevelVariable);
    assert.deepEqual(listPlaces(items), ["line 1 export const total = 1;"]);
    assert.equal(items[0].functionKey, undefined);
});

test("test_both_typescript_test_form_messages_have_the_test_form_group", () => {
    const text = "import { test } from \"node:test\";\nfunction getOne(): number {\n    return 1;\n}\ntest(\"one\", getOne);\n";
    const items = listItemsOfFile("sample.test.ts", text);
    assert.equal(countRules(listItemsOfGroup(items, RuleGroup.TestForm)), 2);
});

test("test_a_long_typescript_comment_has_the_long_comment_group", () => {
    const text = `// ${"word ".repeat(40).trim()}\nexport function getOne(): void {\n}\n`;
    const items = listItemsOfGroup(listItemsOfFile("sample.ts", text), RuleGroup.LongComment);
    assert.deepEqual(listPlaces(items), ["line 1"]);
});

test("test_a_typescript_file_that_does_not_parse_gives_only_unparsed_items_and_stays", () => {
    const folder = createFolder({ "sample.ts": "export function getOne( {\n" });
    const items = listTypeScriptCheckItems(`${folder}/sample.ts`, 0);
    assert.equal(items.length, 1);
    assert.equal(items[0].group, RuleGroup.Unparsed);
    assert.equal(readFileSync(`${folder}/sample.ts`, "utf8"), "export function getOne( {\n");
});

test("test_the_innermost_typescript_function_holds_a_message", () => {
    // a method that holds an arrow function with a call message inside
    const text = "export class Box {\n    public totals(): void {\n        const sums = (): void => {\n            [1].map(Number);\n        };\n        sums();\n    }\n}\n";
    const items = listItemsOfFile("sample.ts", text);
    const callItems = listItemsOfGroup(items, RuleGroup.Calls);
    assert.deepEqual(listPlaces(callItems), ["line 4 sums"]);
    assert.equal(callItems[0].functionKey, "0:3");
    assert.deepEqual(listPlaces(listItemsOfGroup(items, RuleGroup.FunctionName)), ["line 2 totals", "line 3 sums"]);
});

test("test_a_function_type_is_not_a_function_that_holds_a_message", () => {
    // line 2 has a function type and a call message
    const text = "export function getOne(): void {\n    const getTwo: (value: number) => number[] = [1].map(Number);\n}\n";
    const callItems = listItemsOfGroup(listItemsOfFile("sample.ts", text), RuleGroup.Calls);
    assert.deepEqual(listPlaces(callItems), ["line 2 getOne"]);
    assert.equal(callItems[0].functionKey, "0:1");
});

test("test_a_disable_comment_hides_a_message_as_in_the_scan", () => {
    const items = listItemsOfFile("sample.ts", "// eslint-disable-next-line no-restricted-syntax\nexport const total = 1;\n");
    assert.deepEqual(items, []);
});

test("test_a_css_file_gives_items_without_a_function", () => {
    const items = listItemsOfFile("sample.css", "a {}\n");
    assert.equal(items.length, 1);
    assert.equal(items[0].functionKey, undefined);
});

test("test_an_html_file_gives_items_without_a_function", () => {
    const items = listItemsOfFile("sample.html", "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n</head>\n<body></body>\n</html>\n");
    assert.equal(items.length, 1);
    assert.equal(items[0].functionKey, undefined);
});
