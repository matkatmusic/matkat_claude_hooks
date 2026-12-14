// test-helpers
/* Out of use: S_TURN_OFF_OLD.
import { writeFileSync } from "node:fs";
import { createFolder } from "./skillBodyTestHelper.ts";

export function createFormRepo(): { repo: string; testText: string } {
    const repo = createFolder();
    const testText = "import { test } from \"node:test\";\n\n// this comment is wrapped over\n// two lines of the file\nlet one = 1\ntest(\"one\", () => { one++; });\n";
    writeFileSync(`${repo}/a.test.ts`, testText);
    return { repo, testText };
}
*/
