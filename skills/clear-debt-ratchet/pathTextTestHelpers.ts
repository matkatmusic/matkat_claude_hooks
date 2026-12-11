// test-helpers
import { strict as assert } from "node:assert";
import { listLeftForYouLines, readRepoFile, renameTexts } from "./renameDebtTestHelper.ts";

export function assertTextGetsTheNewFileName(path: string, text: string): void {
    const { repo, run } = renameTexts({ [path]: text });
    assert.equal(readRepoFile(repo, path), text.replaceAll("a-b.", "aB.").replaceAll("c-d.", "cD."));
    assert.deepEqual(listLeftForYouLines(run), []);
}
