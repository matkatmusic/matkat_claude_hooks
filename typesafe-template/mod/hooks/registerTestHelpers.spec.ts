// No test, because the function calls code the script could not trace: - setUpStubs
// @ts-ignore bun:test has no types in this tsconfig
import { test, expect } from "bun:test";
import { readRequestBody, findResultWrites } from './registerTestHelpersPart2';

// function assertReadRequestBodyParsesTheBodyOfTheFirstCall() {
//     // Two fetch calls with different JSON bodies.
//     const fetchCalls = [{ url: 'u1', init: { body: '{"a":1}' } }, { url: 'u2', init: { body: '{"b":2}' } }];
//     // Read the request body.
//     const body = readRequestBody(fetchCalls);
//     // The result is the parsed body of the first call.
//     expect(body).toEqual({ a: 1 });
// }

// test('test_readRequestBody_parses_the_body_of_the_first_call', assertReadRequestBodyParsesTheBodyOfTheFirstCall);

// function assertReadRequestBodyThrowsWithoutFetchCalls() {
//     // No fetch calls exist.
//     const fetchCalls: { url: string; init?: import('claude-code').HttpInit }[] = [];
//     function readRequestBodyOfNoFetchCalls() {
//         return readRequestBody(fetchCalls);
//     }
//     // Reading the request body throws.
//     expect(readRequestBodyOfNoFetchCalls).toThrow();
// }

// test('test_readRequestBody_throws_without_fetch_calls', assertReadRequestBodyThrowsWithoutFetchCalls);

// function assertReadRequestBodyThrowsForBodyThatIsNotJson() {
//     // One fetch call whose body is not JSON.
//     const fetchCalls = [{ url: 'u1', init: { body: 'not json' } }];
//     function readRequestBodyThatIsNotJson() {
//         return readRequestBody(fetchCalls);
//     }
//     // Reading the request body throws.
//     expect(readRequestBodyThatIsNotJson).toThrow();
// }

// test('test_readRequestBody_throws_for_body_that_is_not_json', assertReadRequestBodyThrowsForBodyThatIsNotJson);

// function assertFindResultWritesKeepsOnlyWritesUnderTheResultsFolder() {
//     // Three writes: two in the results folder and one elsewhere.
//     const resultOne = { path: '/p/hooks/results/a.json', text: 'one' };
//     const otherWrite = { path: '/p/hooks/state.json', text: 'two' };
//     const resultTwo = { path: '/p/hooks/results/b.json', text: 'three' };
//     // Find the result writes.
//     const resultWrites = findResultWrites([resultOne, otherWrite, resultTwo]);
//     // Only the two results-folder writes come back, in the same order.
//     expect(resultWrites).toEqual([resultOne, resultTwo]);
// }

// test('test_findResultWrites_keeps_only_writes_under_the_results_folder', assertFindResultWritesKeepsOnlyWritesUnderTheResultsFolder);

// function assertFindResultWritesReturnsEmptyListForNoWrites() {
//     // No writes exist.
//     const fileWrites: { path: string; text: string }[] = [];
//     // Find the result writes.
//     const resultWrites = findResultWrites(fileWrites);
//     // The result is an empty list.
//     expect(resultWrites).toEqual([]);
// }

// test('test_findResultWrites_returns_empty_list_for_no_writes', assertFindResultWritesReturnsEmptyListForNoWrites);

// function assertFindResultWritesReturnsEmptyListWhenNoWriteMatches() {
//     // One write outside the results folder.
//     const fileWrites = [{ path: '/p/hooks/state.json', text: 'x' }];
//     // Find the result writes.
//     const resultWrites = findResultWrites(fileWrites);
//     // The result is an empty list.
//     expect(resultWrites).toEqual([]);
// }

// test('test_findResultWrites_returns_empty_list_when_no_write_matches', assertFindResultWritesReturnsEmptyListWhenNoWriteMatches);
