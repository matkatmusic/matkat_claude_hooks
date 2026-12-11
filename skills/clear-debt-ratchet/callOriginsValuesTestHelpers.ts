// test-helpers
import { strict as assert } from "node:assert";
import { getCalledName, getInnerValue, getRoot, isDeclaredByLibrary } from "./callOrigins.ts";
import { createSubjectFixture, findInitializerOf } from "./callOriginsTestHelper.ts";

function getExpressionPreface(): string {
    return "export {};\ndeclare const a: any;\ndeclare const value: string | undefined;\ndeclare class Foo {}\ndeclare function load(): Promise<number>;\n";
}

export function assertRootTextOfInitializer(initializerText: string, expectedText: string): void {
    const fixture = createSubjectFixture(getExpressionPreface(), initializerText);
    const root = getRoot(fixture.compiler, findInitializerOf(fixture, "subject"));
    assert.equal(root.getText(), expectedText);
}

export function assertInnerValueTextOfInitializer(initializerText: string, expectedText: string): void {
    const fixture = createSubjectFixture(getExpressionPreface(), initializerText);
    const inner = getInnerValue(fixture.compiler, findInitializerOf(fixture, "subject"));
    assert.equal(inner.getText(), expectedText);
}

export function assertCalleeLibraryDeclaration(preface: string, initializerText: string, expected: boolean): void {
    const fixture = createSubjectFixture(preface, initializerText);
    assert.equal(isDeclaredByLibrary(fixture.compiler, findInitializerOf(fixture, "subject")), expected);
}

export function assertCalledName(preface: string, initializerText: string, expectedName: string): void {
    const fixture = createSubjectFixture(preface, initializerText, { "b.ts": "export function target() {}\n" });
    assert.equal(getCalledName(fixture.compiler, findInitializerOf(fixture, "subject")), expectedName);
}
