// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import { readRequestBody, findResultWrites } from "./registerTestHelpersPart2";

test("test_readRequestBody_parses_the_body_of_the_first_call", () => {
    // Two fetch calls with different JSON bodies.
    const fetchCalls = [{ url: "u1", init: { body: '{"a":1}' } }, { url: "u2", init: { body: '{"b":2}' } }];
    // Read the request body.
    const body = readRequestBody(fetchCalls);
    // The result is the parsed body of the first call.
    expect(body).toEqual({ a: 1 });
});

test("test_readRequestBody_parses_a_body_that_is_an_empty_object", () => {
    // One fetch call with an empty JSON object as body.
    const fetchCalls = [{ url: "u1", init: { body: "{}" } }];
    // Read the request body.
    const body = readRequestBody(fetchCalls);
    // The result is an empty object.
    expect(body).toEqual({});
});

test("test_readRequestBody_throws_without_fetch_calls", () => {
    // No fetch calls exist.
    const fetchCalls: { url: string }[] = [];
    // Read the request body.  The read throws.
    expect(readRequestBody.bind(null, fetchCalls)).toThrow();
});

test("test_readRequestBody_throws_when_the_first_call_has_no_init", () => {
    // One fetch call without an init object.
    const fetchCalls = [{ url: "u1" }];
    // Read the request body.  The read throws.
    expect(readRequestBody.bind(null, fetchCalls)).toThrow();
});

test("test_readRequestBody_throws_for_a_body_that_is_not_json", () => {
    // One fetch call with a body that is not JSON.
    const fetchCalls = [{ url: "u1", init: { body: "not json" } }];
    // Read the request body.  The read throws.
    expect(readRequestBody.bind(null, fetchCalls)).toThrow();
});

test("test_findResultWrites_keeps_only_writes_under_the_results_folder", () => {
    // Three writes: two in the results folder and one elsewhere.
    const resultOne = { path: "/p/hooks/results/a.json", text: "one" };
    const otherWrite = { path: "/p/hooks/state.json", text: "two" };
    const resultTwo = { path: "/p/hooks/results/b.json", text: "three" };
    // Find the result writes.
    const resultWrites = findResultWrites([resultOne, otherWrite, resultTwo]);
    // Only the two results-folder writes come back, in the same order.
    expect(resultWrites).toEqual([resultOne, resultTwo]);
});

test("test_findResultWrites_returns_an_empty_list_for_no_writes", () => {
    // No writes exist.
    const fileWrites: { path: string; text: string }[] = [];
    // Find the result writes.
    const resultWrites = findResultWrites(fileWrites);
    // The result is an empty list.
    expect(resultWrites).toEqual([]);
});

test("test_findResultWrites_returns_an_empty_list_when_no_write_matches", () => {
    // One write outside the results folder.
    const fileWrites = [{ path: "/p/hooks/state.json", text: "x" }];
    // Find the result writes.
    const resultWrites = findResultWrites(fileWrites);
    // The result is an empty list.
    expect(resultWrites).toEqual([]);
});

test("test_findResultWrites_skips_a_path_that_ends_at_the_results_folder_name", () => {
    // One write whose path has no slash after the results folder name.
    const fileWrites = [{ path: "/p/hooks/results", text: "x" }];
    // Find the result writes.
    const resultWrites = findResultWrites(fileWrites);
    // The result is an empty list.
    expect(resultWrites).toEqual([]);
});

test("test_findResultWrites_keeps_a_write_in_a_folder_below_the_results_folder", () => {
    // One write in a folder below the results folder.
    const nestedWrite = { path: "/p/hooks/results/day/a.json", text: "x" };
    // Find the result writes.
    const resultWrites = findResultWrites([nestedWrite]);
    // The write comes back.
    expect(resultWrites).toEqual([nestedWrite]);
});
