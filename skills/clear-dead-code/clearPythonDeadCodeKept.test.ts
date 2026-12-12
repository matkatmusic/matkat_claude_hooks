#!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { assertCommentIsKept, assertStringIsKept, getClearedText } from "./clearPythonDeadCodeTestHelpers.ts";

test("keeps a shebang line", () => {
    assertCommentIsKept("#!/usr/bin/env python3");
});
test("keeps a coding line", () => {
    assertCommentIsKept("# coding=utf-8");
});
test("keeps a coding line with markers", () => {
    assertCommentIsKept("# -*- coding: utf-8 -*-");
});
test("keeps a noqa line", () => {
    assertCommentIsKept("# noqa");
});
test("keeps a noqa line with a code", () => {
    assertCommentIsKept("# noqa: E501");
});
test("keeps a type ignore line", () => {
    assertCommentIsKept("# type: ignore");
});
test("keeps a type line", () => {
    assertCommentIsKept("# type: int");
});
test("keeps a pylint line", () => {
    assertCommentIsKept("# pylint: disable=x");
});
test("keeps a pragma line", () => {
    assertCommentIsKept("# pragma: no cover");
});
test("keeps a fmt off line", () => {
    assertCommentIsKept("# fmt: off");
});
test("keeps a fmt on line", () => {
    assertCommentIsKept("# fmt: on");
});
test("keeps an isort line", () => {
    assertCommentIsKept("# isort: skip");
});
test("keeps a ruff line", () => {
    assertCommentIsKept("# ruff: noqa");
});
test("keeps a mypy line", () => {
    assertCommentIsKept("# mypy: ignore-errors");
});
test("keeps a pyright line", () => {
    assertCommentIsKept("# pyright: basic");
});
test("keeps a ponytail line", () => {
    assertCommentIsKept("# ponytail: x = 1");
});
test("keeps a TODO line", () => {
    assertCommentIsKept("# TODO: x = 1");
});
test("keeps a FIXME line", () => {
    assertCommentIsKept("# FIXME: x = 1");
});
test("keeps a vim line", () => {
    assertCommentIsKept("# vim: set ts=4:");
});
test("keeps a double hash line", () => {
    assertCommentIsKept("## x = 1");
});
test("keeps the lines of a double-quoted docstring", () => {
    assertStringIsKept("def get():\n    \"\"\"\n    # x = 1\n    \"\"\"\n");
});
test("keeps the lines of a single-quoted docstring", () => {
    assertStringIsKept("def get():\n    '''\n    # x = 1\n    '''\n");
});
test("keeps the lines of a double-quoted string", () => {
    assertStringIsKept("a = \"\"\"\n# x = 1\n\"\"\"\n");
});
test("keeps the lines of a single-quoted string", () => {
    assertStringIsKept("a = '''\n# x = 1\n'''\n");
});
test("keeps a // line in a string", () => {
    assertStringIsKept("a = \"\"\"\n// doThing();\n\"\"\"\n");
});
test("keeps a /* block in a string", () => {
    assertStringIsKept("a = \"\"\"\n/*\nconst b = 1;\n*/\n\"\"\"\n");
});
test("keeps a floor division line", () => {
    const source = "total = (count\n    //len(parts))\n";
    assert.equal(getClearedText(source), source);
});
test("keeps a trailing comment after code", () => {
    assert.equal(getClearedText("x = 1  # y = 2\n# z = 3\n"), "x = 1  # y = 2\n");
});
test("keeps a text line that starts with a label", () => {
    assertCommentIsKept("# Scenario: rc=0 from tmux is propagated.");
});
test("keeps a text line that starts like an assignment", () => {
    assertCommentIsKept("# rc=0 means the call passed");
});
test("keeps a text line that looks like a header", () => {
    assertCommentIsKept("# for each line of the file:");
});
test("keeps a for line that has no in word", () => {
    assertCommentIsKept("# for example:");
});
test("keeps a numbered step", () => {
    assertCommentIsKept("# 1: read the file");
});
test("keeps a script metadata block", () => {
    const block = "# /// script\n# requires-python = \">=3.12\"\n# dependencies = [\n#     \"requests\",\n# ]\n# ///\n";
    assert.equal(getClearedText(`${block}# x = 1\nprint(1)\n`), `${block}print(1)\n`);
});
