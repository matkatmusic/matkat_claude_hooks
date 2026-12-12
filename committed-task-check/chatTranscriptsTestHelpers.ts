// test-helpers
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { appendCommitToChat, appendEditToChat, createCommit, executeHook, findTopLevelFolder, readListFileNamedInMessage, setUpFixture, writeTranscript } from "./committedTaskCheckFixture.ts";

export function assertSubagentCommitAndEditAreKept(subagentFolder: string) {
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const folder = `${fixture.transcriptPath.replace(/\.jsonl$/, "")}/${subagentFolder}`;
    mkdirSync(folder, { recursive: true });
    const subagentTranscript = `${folder}/agent-one.jsonl`;
    const committedHash = createCommit(fixture.repo, "committed.txt");
    appendCommitToChat(subagentTranscript, committedHash);
    appendEditToChat(subagentTranscript, `${findTopLevelFolder(fixture.repo)}/edited.txt`);
    const editedHash = createCommit(fixture.repo, "edited.txt");
    const listText = readListFileNamedInMessage(executeHook(fixture));
    assert.ok(listText.includes(committedHash));
    assert.ok(listText.includes(editedHash));
}
