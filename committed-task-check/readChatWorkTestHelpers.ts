// test-helpers
import assert from "node:assert/strict";
import { appendToolCall, assertBlocksWithCommit, createCommit, executeHook, findTopLevelFolder, setUpFixture, writeTranscript } from "./committedTaskCheckFixture.ts";

type CommitResultForm = [string, string, (hash: string) => object, (hash: string) => string];

function listCommitResultForms(): CommitResultForm[] {
    return [
        ["rtk ok line", "Bash", () => ({ command: "rtk git commit -m work" }), (hash) => `ok ${hash}`],
        ["quiet commit then log", "Bash", () => ({ command: "git add . && git commit -qm work && git log -1 --oneline" }), (hash) => `ok\n${hash} work`],
        ["git with a folder flag", "Bash", () => ({ command: "git -C /some/folder commit -m work" }), (hash) => `[detached HEAD ${hash}] work`],
        ["ctx_execute shell", "mcp__plugin_context-mode_context-mode__ctx_execute", () => ({ language: "shell", code: "git commit -m work" }), (hash) => `[main ${hash}] work`],
    ];
}

export function assertOwnCommitIsFoundInTheResultForm(formName: string) {
    let formToRun: CommitResultForm | undefined = undefined;
    for (const form of listCommitResultForms()) {
        if (form[0] === formName)
            formToRun = form;
    }
    const [, toolName, buildInput, buildResult] = formToRun!;
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    const commitHash = createCommit(fixture.repo, "second.txt");
    appendToolCall(fixture.transcriptPath, { name: toolName, input: buildInput(commitHash), result: buildResult(commitHash) });
    assertBlocksWithCommit(executeHook(fixture), commitHash);
}

export function assertHandCommitOfAFileTheChatChangedIsKept(toolName: string, pathKey: string) {
    // Scenario: the chat changes a file, and the user commits it outside the chat.
    const fixture = setUpFixture("pending");
    writeTranscript(fixture);
    appendToolCall(fixture.transcriptPath, { name: toolName, input: { [pathKey]: `${findTopLevelFolder(fixture.repo)}/second.txt` }, result: "ok" });
    const commitHash = createCommit(fixture.repo, "second.txt");
    assertBlocksWithCommit(executeHook(fixture), commitHash);
}
