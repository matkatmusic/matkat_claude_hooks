// Each test uses a new temp folder, because the emitter removes lines from files.
import { test } from "node:test";
import { assertEmptyTypedTextChangesNoFile, assertTypedTextNamesFileWithSpace, assertTypedTextNamesHomeFile } from "./skillBodyEmitterTypedTextTestHelpers.ts";

test("test_typed text in double quotes names the file with space.ts", { timeout: 30000 }, () => {
    assertTypedTextNamesFileWithSpace('"with space.ts"');
});

test("test_typed text in single quotes names the file with space.ts", { timeout: 30000 }, () => {
    assertTypedTextNamesFileWithSpace("'with space.ts'");
});

test("test_typed text with spaces and line breaks around it names the file with space.ts", { timeout: 30000 }, () => {
    assertTypedTextNamesFileWithSpace("  with space.ts  \n\n");
});

test("test_typed text ~/plain.ts names a file of the home folder", { timeout: 30000 }, () => {
    assertTypedTextNamesHomeFile("~/plain.ts");
});

test("test_typed text \"~/plain.ts\" in double quotes names a file of the home folder", { timeout: 30000 }, () => {
    assertTypedTextNamesHomeFile('"~/plain.ts"');
});

test("test_empty typed text changes no file", { timeout: 30000 }, () => {
    assertEmptyTypedTextChangesNoFile("");
});

test("test_typed text of one line break changes no file", { timeout: 30000 }, () => {
    assertEmptyTypedTextChangesNoFile("\n");
});

test("test_typed text of only spaces and line breaks changes no file", { timeout: 30000 }, () => {
    assertEmptyTypedTextChangesNoFile("   \n  \n");
});

test("test_typed text of two double quotes changes no file", { timeout: 30000 }, () => {
    assertEmptyTypedTextChangesNoFile('""');
});
