#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { clearDeadCode } from "./clearDeadCodeInText.ts";

test("removes code lines and keeps the prose line above", () => {
    const source = [
        "const a = 1;",
        "// This explains the next part.",
        "// const b = 2;",
        "// const c = 3;",
        "// return b + c;",
        "const d = 4;",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, "const a = 1;\n// This explains the next part.\nconst d = 4;");
    assert.equal(result.removed, 3);
});

test("removes a commented-out call with a middle argument line", () => {
    const source = [
        "// doThing(first,",
        "//   someArg,",
        "// );",
        "keep();",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, "keep();");
    assert.equal(result.removed, 3);
});

test("removes blank comment lines between commented-out code", () => {
    const source = [
        "// a();",
        "//",
        "// b();",
        "//",
        "// c();",
        "keep();",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, "keep();");
    assert.equal(result.removed, 5);
});

test("keeps the byte order mark when a // line 1 is removed", () => {
    assert.equal(clearDeadCode("﻿// doThing();\nkeep();\n", false).text, "﻿keep();\n");
});

test("keeps the byte order mark when a /* block on line 1 is removed", () => {
    assert.equal(clearDeadCode("﻿/*\nconst a = 1;\n*/\nkeep();\n", false).text, "﻿keep();\n");
});

test("keeps the byte order mark when a %% line 1 is removed", () => {
    assert.equal(clearDeadCode("﻿%% A --> B\nflowchart TD\n", true).text, "﻿flowchart TD\n");
});

test("keeps a file with a byte order mark and live code on line 1", () => {
    assert.equal(clearDeadCode("﻿keep();\n// doThing();\n", false).text, "﻿keep();\n");
});

test("adds no byte order mark to a file that has none", () => {
    assert.equal(clearDeadCode("// doThing();\nkeep();\n", false).text, "keep();\n");
});

test("removes a commented-out list of names", () => {
    const source = [
        "const list = [",
        "  a,",
        "  // first, second, third,",
        "  b,",
        "];",
    ].join("\n");
    const result = clearDeadCode(source, false);
    assert.equal(result.text, "const list = [\n  a,\n  b,\n];");
    assert.equal(result.removed, 1);
});
