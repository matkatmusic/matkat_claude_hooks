import { test } from "node:test";
import { strict as assert } from "node:assert";
import { fillSavedValues } from "./fillSavedValues.ts";

test("test_fill_saved_values_puts_each_value_in_the_text", () => {
    const text = fillSavedValues("Fix {repoFolder} and {name}.", { repoFolder: ["/repo"], name: ["a"] });
    assert.equal(text, "Fix /repo and a.");
});

test("test_fill_saved_values_puts_each_line_of_a_value_on_its_own_line", () => {
    const text = fillSavedValues("List:\n{items}\nEnd", { items: ["one", "two", "three"] });
    assert.equal(text, "List:\none\ntwo\nthree\nEnd");
});

test("test_fill_saved_values_gives_an_empty_value_as_empty_text", () => {
    assert.equal(fillSavedValues("[{items}]", { items: [] }), "[]");
});

test("test_fill_saved_values_throws_for_a_name_with_no_value", () => {
    function fillMissingValue(): void {
        fillSavedValues("Fix {missing}", { other: ["x"] });
    }
    assert.throws(fillMissingValue, /no saved value named missing/);
});
