#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertBlockIsRemoved, getClearedText } from "./clearPythonDeadCodeTestHelpers.ts";

test("removes an assignment and a call with known names", () => {
    assertBlockIsRemoved("x = 1\n", ["# x = 1", "# print(x)"]);
});
test("removes a header and its body as one block", () => {
    assertBlockIsRemoved("x = 1\n", ["# if x:", "#     print(x)"]);
});
test("removes a long call over four comment lines", () => {
    assertBlockIsRemoved("import subprocess\ncmd = []\n", ["# result = subprocess.run(", "#     cmd,", "#     check=True,", "# )"]);
});
test("removes return, yield, await and raise with known names", () => {
    assertBlockIsRemoved("x = f = E = 1\n", ["# return 5", "# yield x", "# await f()", "# raise E"]);
});
test("removes pass, break and continue", () => {
    assertBlockIsRemoved("x = 1\n", ["# pass", "# break", "# continue"]);
});
test("removes del, assert, global and +=", () => {
    assertBlockIsRemoved("x = 1\n", ["# del x", "# assert x", "# global x", "# x += 1"]);
});
test("removes a decorated function when the decorator is known", () => {
    assertBlockIsRemoved("decorator = 1\n", ["# @decorator", "# def f():", "#     pass"]);
});
test("removes a block that binds a name and then reads it", () => {
    assertBlockIsRemoved("x = 1\n", ["# y = 1", "# print(y)"]);
});
test("removes an attribute call on known names", () => {
    assertBlockIsRemoved("import os\na = b = 1\n", ["# os.path.join(a, b)"]);
});
test("removes an f-string that reads a known name", () => {
    assertBlockIsRemoved("x = 1\n", ["# print(f\"{x} done\")"]);
});
test("removes a call that reads a parameter, a loop name and an except name", () => {
    const liveCode = "def get(cmd):\n    for item in cmd:\n        pass\n    try:\n        pass\n    except OSError as fault:\n        pass\n";
    assertBlockIsRemoved(liveCode, ["# print(cmd, item, fault)"]);
});
test("removes a self assignment inside a method", () => {
    const source = "class A:\n    def set(self):\n        # self.x = 1\n        pass\n";
    assert.equal(getClearedText(source), "class A:\n    def set(self):\n        pass\n");
});
test("removes a comment with no space after the mark", () => {
    assertBlockIsRemoved("keep = 1\n", ["#x = 1"]);
});
test("removes a comment with two spaces", () => {
    assertBlockIsRemoved("keep = 1\n", ["#  x = 1"]);
});
test("removes a comment with a tab", () => {
    assertBlockIsRemoved("keep = 1\n", ["#\tx = 1"]);
});
test("removes a comment with a deep indent", () => {
    assertBlockIsRemoved("keep = 1\n", ["#     x = 1"]);
});
test("removes a choice expression with known names", () => {
    assertBlockIsRemoved("a = b = 1\n", ["# x = a if b else None"]);
});
test("removes a for, a try and a with block with known names", () => {
    const commentLines = ["# for a in b:", "#     print(a)", "# try:", "#     pass", "# except OSError:", "#     pass", "# with open(b) as f:", "#     print(f)"];
    assertBlockIsRemoved("b = 1\n", commentLines);
});
test("removes annotated assignments to lower case, upper case and dotted names", () => {
    assertBlockIsRemoved("self = 1\n", ["# count: int = 0", "# MAX_SIZE: int = 5", "# self.count: int = 0"]);
});
test("removes a commented class that has annotations with no value", () => {
    assertBlockIsRemoved("keep = 1\n", ["# class A:", "#     name: str"]);
});
test("removes a block whose first line is deeper than the next lines", () => {
    assertBlockIsRemoved("keep = 1\n", ["#         x = 1", "# y = 2"]);
});
test("removes code below a blank comment line at the start of a run", () => {
    assertBlockIsRemoved("keep = 1\n#\n", ["# x = 1"]);
});
test("removes only the code lines below a text line", () => {
    const source = "x = 1\n# This explains the next part.\n# print(x)\n";
    assert.equal(getClearedText(source), "x = 1\n# This explains the next part.\n");
});
test("removes a text line between two code lines of one run", () => {
    assertBlockIsRemoved("x = 1\n", ["# print(x)", "# then this", "# print(x)"]);
});
test("removes += on a known name", () => {
    assertBlockIsRemoved("x = 1\n", ["# x += 1"]);
});
test("removes += on a name that the block binds first", () => {
    assertBlockIsRemoved("keep = 1\n", ["# x = 0", "# x += 1"]);
});
test("removes += on a self attribute inside a method", () => {
    const source = "class A:\n    def set(self):\n        # self.n += 1\n        pass\n";
    assert.equal(getClearedText(source), "class A:\n    def set(self):\n        pass\n");
});
test("removes global of a known name", () => {
    assertBlockIsRemoved("state = 1\n", ["# global state"]);
});
test("removes nonlocal of a known name", () => {
    assertBlockIsRemoved("state = 1\n", ["# nonlocal state"]);
});
test("removes a read of the file path name", () => {
    assertBlockIsRemoved("x = 1\n", ["# print(__file__)"]);
});
test("removes a read of the builtins module name", () => {
    assertBlockIsRemoved("x = 1\n", ["# print(__builtins__)"]);
});
test("removes a read of a name that live code declares global", () => {
    assertBlockIsRemoved("def f():\n    global state\n", ["# print(state)"]);
});
test("keeps a blank comment line that follows the last code line", () => {
    const source = "keep = 1\n# x = 2\n#\n# The end note.\n";
    assert.equal(getClearedText(source), "keep = 1\n#\n# The end note.\n");
});
