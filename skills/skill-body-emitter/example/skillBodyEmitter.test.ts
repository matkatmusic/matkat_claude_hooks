import { test } from "node:test";
import { strict as assert } from "node:assert";
import { buildSkillBody } from "./skillBodyEmitter.ts";

function buildSkillBodyWithEmptyUsername(): string {
    return buildSkillBody("");
}

function assertEmptyUsernameThrowsAnError(): void {
    // forgetting to provide the <username> argument throws an error
    assert.throws(buildSkillBodyWithEmptyUsername, Error);
}

function assertProvidedUsernameIsInOutput(): void {
    // the provided username appears in the generated skill body
    const name = "sam";
    const result = buildSkillBody(name);
    assert.ok(result.includes(name));
    // only this simple example asserts on a fixed sentence; in real tests follow the Test rules
    const helloText = "hello";
    assert.ok(result.includes(helloText));
}

test("test_empty_username_throws_an_error", { timeout: 30000 }, assertEmptyUsernameThrowsAnError);

test("test_provided_username_is_in_output", { timeout: 30000 }, assertProvidedUsernameIsInOutput);
