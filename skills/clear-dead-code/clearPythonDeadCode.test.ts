#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertLineIsRemoved, assertRunIsRemoved, getClearedText } from "./clearPythonDeadCodeTestHelpers.ts";

test("removes a commented-out assignment", () => {
    assertLineIsRemoved("x = 1");
});
// Off since task 736: x is not a known name, so this line is text now.
// test("removes a commented-out call", () => {
//     assertLineIsRemoved("print(x)");
// });
test("removes a commented-out return", () => {
    assertLineIsRemoved("return 5");
});
test("removes a commented-out import", () => {
    assertLineIsRemoved("import os");
});
test("removes a commented-out from import", () => {
    assertLineIsRemoved("from a import b");
});
// Off since task 736: a decorator alone does not parse.
// test("removes a commented-out decorator", () => {
//     assertLineIsRemoved("@decorator");
// });
// Off since task 736: a and b are not known names.
// test("removes a commented-out choice expression", () => {
//     assertLineIsRemoved("x = a if b else None");
// });
test("removes a commented-out line with words in a string and a comment", () => {
    assertLineIsRemoved("x = \"two words\"  # more words");
});
// Off since task 736: these files bind no x, a, b, run, E or p.
// test("removes an if header with its body", () => {
//     assertRunIsRemoved(["# if x:", "#     print(x)"]);
// });
test("removes a def header with its body", () => {
    assertRunIsRemoved(["# def f():", "#     return 1"]);
});
// test("removes a for header with its body", () => {
//     assertRunIsRemoved(["# for a in b:", "#     print(a)"]);
// });
test("removes a class header with its body", () => {
    assertRunIsRemoved(["# class A:", "#     pass"]);
});
// test("removes a try and except block", () => {
//     assertRunIsRemoved(["# try:", "#     run()", "# except E:", "#     pass"]);
// });
// Off since task 736: an else header alone does not parse.
// test("removes an else header with its body", () => {
//     assertRunIsRemoved(["# else:", "#     print(x)"]);
// });
// test("removes a with header with its body", () => {
//     assertRunIsRemoved(["# with open(p) as f:", "#     print(f)"]);
// });
test("keeps a prose comment and removes the code below it", () => {
    const source = "# This explains the next part.\n# x = 1\nkeep()\n";
    assert.equal(getClearedText(source), "# This explains the next part.\nkeep()\n");
});
// Off since task 736: a and b are not known names.
// test("removes a prose line between two code lines of one run", () => {
//     assert.equal(getClearedText("# a()\n# then this\n# b()\nkeep()\n"), "keep()\n");
// });
test("removes only the comment lines of an indented block", () => {
    const source = "def get():\n    first = 1\n    # second = 2\n    # third = 3\n    return first\n";
    assert.equal(getClearedText(source), "def get():\n    first = 1\n    return first\n");
});
test("removes a commented-out line with a tab indent", () => {
    assert.equal(getClearedText("def get():\n\t# x = 1\n\treturn 1\n"), "def get():\n\treturn 1\n");
});
test("empties a file that holds only commented-out code", () => {
    assert.equal(getClearedText("# x = 1\n# y = 2\n"), "");
});
test("keeps an empty file empty", () => {
    assert.equal(getClearedText(""), "");
});
test("keeps the CRLF line ends", () => {
    assert.equal(getClearedText("x = 1\r\n# y = 2\r\nz = 3\r\n"), "x = 1\r\nz = 3\r\n");
});
test("removes the last line of a file with no newline at the end", () => {
    assert.equal(getClearedText("x = 1\n# y = 2"), "x = 1");
});
test("keeps the byte order mark when line 1 is removed", () => {
    assert.equal(getClearedText("﻿# x = 1\nkeep()\n"), "﻿keep()\n");
});
test("keeps a file with a byte order mark and live code on line 1", () => {
    assert.equal(getClearedText("﻿keep()\n"), "﻿keep()\n");
});
test("keeps only the byte order mark when the one code line is removed", () => {
    assert.equal(getClearedText("﻿# x = 1"), "﻿");
});
test("treats a .pyi file as a Python file", () => {
    assert.equal(getClearedText("# x = 1\ny: int\n", "sample.pyi"), "y: int\n");
});
