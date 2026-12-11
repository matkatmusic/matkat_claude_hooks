// The callOrigins fixtures load the source they get and find nodes in it.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createSubjectFixture, findInitializerOf } from "./callOriginsTestHelper.ts";

// function assertSubjectFixtureHoldsTheInitializer(): void {
//     const fixture = createSubjectFixture("declare const a: number;\n", "a + 1");
//     assert.equal(findInitializerOf(fixture, "subject").getText(), "a + 1");
// }

// function main(): void {
//     test("test_a_subject_fixture_holds_the_initializer", assertSubjectFixtureHoldsTheInitializer);
// }

// if (import.meta.main) {
//     main();
// }
