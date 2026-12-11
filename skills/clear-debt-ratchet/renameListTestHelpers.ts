// test-helpers
import { strict as assert } from "node:assert";
import { scanSourceText, listMessagesWithRuleId } from "../../debt-ratchet/lintRuleTestHelper.ts";
import { getCamelCaseFileName } from "./renameList.ts";
import { createRepo, getSourceText, readRepoFile, executeReportThenRename } from "./renameDebtTestHelper.ts";

export function assertNameBecomesNewNameAndPassesTheRealRule(oldName: string, newName: string): void {
    assert.equal(getCamelCaseFileName(oldName), newName);
    assert.equal(listMessagesWithRuleId(scanSourceText(newName, getSourceText()), "check-file/filename-naming-convention").length, 0);
}

export function assertNameHasNoGoodNameAndThrows(oldName: string): void {
    assert.throws(getCamelCaseFileName.bind(null, oldName), /no name/);
}

export function assertTheScriptThrowsAndChangesNothing(files: Record<string, string>): void {
    const repo = createRepo({ ...files, "importer.ts": `import "./a-b.ts";\n` });
    const run = executeReportThenRename(repo);
    assert.notEqual(run.status, 0);
    for (const [path, text] of Object.entries(files)) {
        assert.equal(readRepoFile(repo, path), text);
    }
    assert.equal(readRepoFile(repo, "importer.ts"), `import "./a-b.ts";\n`);
}
