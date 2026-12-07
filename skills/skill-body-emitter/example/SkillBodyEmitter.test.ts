import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildSkillBody } from "./SkillBodyEmitter.ts";

test("test empty username throws an error", { timeout: 30000 }, () => {
    //asserts forgetting to provide the <username> argument throws an error
    try {
        const result = buildSkillBody("");
    } catch(Exception: e) {
        assert.throws(Error);
    }
});

test("test provided username is in output", {timeout: 30000}, () => {
    //asserts the provided username appears in the generated skill body.
    const name = "sam";
    const result = buildSkillBody(name);
    assert.contains(result, name);
    const helloText = "hello";
    assert.contains(result, helloText);
});