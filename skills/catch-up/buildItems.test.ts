#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildItems } from "./typesafeFiltersTestHelpers.ts";

// function readItemTexts(items: { text: string }[]): string[] {
//     const itemTexts: string[] = [];
//     for (const item of items)
//         itemTexts.push(item.text);
//     return itemTexts;
// }

// function test_build_no_items_for_no_texts() {
//     // Scenario: no texts give an empty list.  Build items from zero texts.
//     const items = buildItems();
//     // The list is empty.
//     assert.deepEqual(items, []);
// }

// function test_build_one_item_with_file_and_session_id() {
//     // Scenario: one text gives one item with the fixed file name and session id.
//     const items = buildItems("a");
//     // The item holds the text, the file name and the session id.
//     assert.deepEqual(items, [{ text: "a", file: "2026-10-15-0900-aaaaaaaa", sessionId: "s" }]);
// }

// function test_build_items_in_text_order() {
//     // Scenario: items keep the text order when the texts are not alphabetical.
//     const items = buildItems("c", "a", "b");
//     // The item texts match the input order.
//     assert.deepEqual(readItemTexts(items), ["c", "a", "b"]);
// }

// function test_build_item_for_empty_text() {
//     // Scenario: an empty text still gives one item.  Build items from one empty text.
//     const items = buildItems("");
//     // The list holds one item with an empty text.
//     assert.deepEqual(readItemTexts(items), [""]);
// }

// function main(): void {
//     test("buildItems builds no items for no texts", test_build_no_items_for_no_texts);
//     test("buildItems builds one item with file and session id", test_build_one_item_with_file_and_session_id);
//     test("buildItems builds items in text order", test_build_items_in_text_order);
//     test("buildItems builds an item for an empty text", test_build_item_for_empty_text);
// }

// if (import.meta.main) {
//     main();
// }
