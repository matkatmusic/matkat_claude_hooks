#!/usr/bin/env bun
import { test } from "node:test";
import { assertBlockIsKept } from "./clearPythonDeadCodeTestHelpers.ts";

test("keeps a header with no body", () => {
    assertBlockIsKept("x = 1\n", ["# if needed:"]);
});
test("keeps a two word header", () => {
    assertBlockIsKept("x = 1\n", ["# case sensitive:"]);
});
test("keeps names with commas", () => {
    assertBlockIsKept("x = 1\n", ["# Note, however"]);
});
test("keeps single words and a short sentence", () => {
    assertBlockIsKept("x = 1\n", ["# important", "# TODO", "# see below"]);
});
test("keeps a scenario label", () => {
    assertBlockIsKept("x = 1\n", ["# Scenario: rc=0 propagates."]);
});
test("keeps a line that reads an unknown name", () => {
    assertBlockIsKept("timeout = 1\n", ["# timeout=5 is not enough"]);
});
test("keeps expressions that do nothing", () => {
    assertBlockIsKept("x = 1\n", ["# lambda: 0", "# x == 1", "# \"a string\"", "# 42", "# ..."]);
});
test("keeps Python 2 text", () => {
    assertBlockIsKept("x = 1\n", ["# print \"hello\""]);
});
test("keeps a raise of an unknown name", () => {
    assertBlockIsKept("x = 1\n", ["# raise E"]);
});
test("keeps a call on a name that is not imported", () => {
    assertBlockIsKept("cmd = []\n", ["# subprocess.run(cmd)"]);
});
test("keeps an f-string that reads an unknown name", () => {
    assertBlockIsKept("x = 1\n", ["# print(f\"{missing} done\")"]);
});
test("keeps a lone argument line of a call", () => {
    assertBlockIsKept("cmd = []\n", ["#     cmd,"]);
});
test("keeps lines whose indent does not fit one block", () => {
    assertBlockIsKept("x = 1\n", ["#     with x:", "# x"]);
});
test("keeps a block that reads a name from another commented block", () => {
    assertBlockIsKept("keep = 1\n", ["# print(y)", "keep = 2", "# print(y)"]);
});
test("keeps a commented else and its body", () => {
    assertBlockIsKept("x = 1\n", ["# else:", "#     print(x)"]);
});
test("keeps a commented except and its body", () => {
    assertBlockIsKept("x = 1\n", ["# except E:", "#     pass"]);
});
test("keeps a commented elif and its body", () => {
    assertBlockIsKept("x = 1\n", ["# elif x:", "#     print(x)"]);
});
test("keeps a valid argument line of a call that is text", () => {
    assertBlockIsKept("cmd = []\n", ["# subprocess.run(", "#     cmd,", "#     capture_output=True,", "# )"]);
});
test("keeps an example label and the deeper line below it", () => {
    assertBlockIsKept("x = 1\n", ["# Example:", "#     x = 1"]);
});
test("keeps a line that is deeper by a tab than the first line", () => {
    assertBlockIsKept("x = 1\n", ["# Example:", "# \tx = 1"]);
});
test("keeps annotations with no value", () => {
    assertBlockIsKept("x = 1\n", ["# Returns: bool", "# x: int"]);
});
test("keeps annotated assignments to one capitalised word", () => {
    assertBlockIsKept("x = 1\n", ["# Default: None", "# Note: x = 1", "# Default: None = 1", "# Args: x = 1"]);
});
test("keeps += on an unknown name", () => {
    assertBlockIsKept("y = 1\n", ["# x += 1"]);
});
test("keeps += on an attribute of an unknown name", () => {
    assertBlockIsKept("x = 1\n", ["# a.b += 1"]);
});
test("keeps global of an unknown name", () => {
    assertBlockIsKept("x = 1\n", ["# global state"]);
});
test("keeps nonlocal of an unknown name", () => {
    assertBlockIsKept("x = 1\n", ["# nonlocal state"]);
});
test("keeps global of two names when one is unknown", () => {
    assertBlockIsKept("x = 1\n", ["# global x, state"]);
});
test("keeps nonlocal of two names when one is unknown", () => {
    assertBlockIsKept("x = 1\n", ["# nonlocal x, state"]);
});
test("keeps a long run of text lines", () => {
    assertBlockIsKept("x = 1\n", new Array<string>(500).fill("# The total is the sum of all orders."));
});
test("keeps a long run of lines that parse but do nothing", () => {
    assertBlockIsKept("x = 1\n", new Array<string>(500).fill("# Note, however"));
});
test("keeps a long run of old code that reads an unknown name", () => {
    assertBlockIsKept("x = 1\n", new Array<string>(500).fill("# print(missing)"));
});
