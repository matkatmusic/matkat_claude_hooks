import { test } from "bun:test";
import { strict as assert } from "node:assert";
import { formatDebtCounts } from "./printDebtCounts.ts";

test("test_format_debt_counts_counts_three_start_items_and_no_end_items", () => {
    // a start list of 3 lines and an empty end list
    const countLine = formatDebtCounts(["first", "second", "third"], []);
    // the line gives 3 at the start and 0 at the end
    assert.equal(countLine, "Debt count at the start: 3. Debt count at the end: 0.");
});

test("test_format_debt_counts_gives_zero_for_two_empty_lists", () => {
    // two empty lists
    const countLine = formatDebtCounts([], []);
    // the line gives 0 at the start and 0 at the end
    assert.equal(countLine, "Debt count at the start: 0. Debt count at the end: 0.");
});
