#!/usr/bin/env bun
// formatNewImports gives the new file of a cut the import shapes of the old file.
import { test } from "node:test";
import { assertImports,assertTheSplitKeepsTheImport } from "./formatNewImportsTestHelpers.ts";

test("test_a_default_import_keeps_its_shape", () => {
    const old = `import assert from "node:assert/strict";`;
    assertImports(old, `import { assert } from "node:assert/strict";`, [old]);
});

test("test_a_named_import_with_another_name_keeps_its_shape", () => {
    const old = `import { strict as assert } from "node:assert";`;
    assertImports(old, `import { assert } from "node:assert/strict";`, [old]);
});

test("test_an_import_with_an_alias_keeps_its_shape", () => {
    const old = `import { other as renamed } from "./tool.ts";`;
    assertImports(old, `import { renamed } from "./tool.ts";`, [old]);
});

test("test_a_default_plus_named_import_keeps_its_shape", () => {
    const old = `import tool, { other } from "./tool.ts";`;
    assertImports(old, `import { tool, other } from "./tool.ts";`, [old]);
});

test("test_only_the_used_part_of_an_old_line_is_written", () => {
    const old = `import tool, { other } from "./tool.ts";`;
    assertImports(old, `import { tool } from "./tool.ts";`, [`import tool from "./tool.ts";`]);
});

test("test_a_namespace_import_keeps_its_shape", () => {
    const old = `import * as tool from "./tool.ts";`;
    assertImports(old, `import { tool } from "./tool.ts";`, [old]);
});

test("test_an_import_type_keeps_its_shape", () => {
    const old = `import type Shape from "./shape.ts";`;
    assertImports(old, `import { Shape } from "./shape.ts";`, [old]);
});

test("test_a_line_with_the_old_shapes_or_new_names_stays_as_the_action_wrote_it", () => {
    // join is in the old file, getOne is declared in the old file
    const action = [`import { join } from "node:path";`, `import { getOne } from "./a.ts";`];
    assertImports(`import { join, parse } from "node:path";`, action.join("\n"), action);
});

// The real action: both files use the name, and the new file must load.
test("test_a_split_keeps_the_assert_import_in_the_old_and_the_new_file", { timeout: 60000 }, async () => {
    await assertTheSplitKeepsTheImport(`import { strict as assert } from "node:assert";`);
});
