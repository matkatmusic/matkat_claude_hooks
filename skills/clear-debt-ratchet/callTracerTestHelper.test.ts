// The call tracer fixtures load the source they get and find nodes in it.
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { createFixture, findInitializerOf } from "./callTracerTestHelper.ts";

// function assertFixtureHoldsTheInitializer(): void {
//     const fixture = createFixture("declare const a: number;\nconst subject = a + 1;\n");
//     assert.equal(findInitializerOf(fixture, "subject").getText(), "a + 1");
// }

// function main(): void {
//     test("test_a_call_tracer_fixture_holds_the_initializer", assertFixtureHoldsTheInitializer);
// }

// if (import.meta.main) {
//     main();
// }
