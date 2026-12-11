// A local file that is loaded at run time is not a package.
import { test } from "node:test";
import { BlockReason } from "./sourceFacts.ts";
import { assertLocalLoadIsNotTakenAsAPackage } from "./moduleOriginsTestHelpers.ts";

// require() gives no type for a local file, so the tracer says that it cannot follow it.
test("test_a_local_file_loaded_with_require_is_not_taken_as_a_package", () => {
    assertLocalLoadIsNotTakenAsAPackage(`const lib = require("./b.ts");`, BlockReason.Untraced);
});

test("test_a_local_file_loaded_with_await_import_is_not_taken_as_a_package", () => {
    assertLocalLoadIsNotTakenAsAPackage(`const lib = await import("./b.ts");`, BlockReason.Blocked);
});
