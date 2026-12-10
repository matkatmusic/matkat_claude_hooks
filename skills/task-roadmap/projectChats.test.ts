// #!/usr/bin/env bun
import { test } from "node:test";
import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isChatInProject, listPeerChatNames, listTranscriptFolders } from "./projectChats.ts";

function assertIsChatInProjectAcceptsTheFolderItselfAndAFolderInsideIt(): void {
    // Action and verification: equal and nested paths match.
    assert.equal(isChatInProject("/a/repo", ["/a/repo"]), true);
    assert.equal(isChatInProject("/a/repo/src/deep", ["/a/repo"]), true);
}

function assertIsChatInProjectRejectsASiblingFolderThatSharesANamePrefix(): void {
    // Action and verification: /a/repo-other is not inside /a/repo.
    assert.equal(isChatInProject("/a/repo-other", ["/a/repo"]), false);
}

function assertListPeerChatNamesKeepsOnlyNamedChatsInsideAProjectFolder(): void {
    // Setup: a sessions folder with one chat inside, one outside, one with no name, and a key file.
    const sessionsFolder = mkdtempSync(join(tmpdir(), "roadmap-sessions-"));
    writeFileSync(join(sessionsFolder, "1.json"), JSON.stringify({ name: "inside chat", cwd: "/a/repo/src", status: "idle" }));
    writeFileSync(join(sessionsFolder, "2.json"), JSON.stringify({ name: "outside chat", cwd: "/b/other", status: "idle" }));
    writeFileSync(join(sessionsFolder, "3.json"), JSON.stringify({ cwd: "/a/repo", status: "idle" }));
    writeFileSync(join(sessionsFolder, "1.abc.key"), "secret");
    // Action and verification: only the inside chat is listed.
    assert.deepEqual(listPeerChatNames(sessionsFolder, ["/a/repo"]), ["inside chat"]);
}

function assertListTranscriptFoldersKeepsFoldersWhoseNameStartsWithAProjectFolderName(): void {
    // Setup: a projects folder with the project folder, a nested project folder, and an unrelated one.
    const projectsFolder = mkdtempSync(join(tmpdir(), "roadmap-projects-"));
    for (const folderName of ["-a-my-repo", "-a-my-repo-sub-skills", "-a-other"])
        mkdirSync(join(projectsFolder, folderName));
    // Action and verification: the unrelated folder is left out.
    assert.deepEqual(listTranscriptFolders(projectsFolder, ["/a/my.repo"]).sort(), [join(projectsFolder, "-a-my-repo"), join(projectsFolder, "-a-my-repo-sub-skills")]);
}

test("isChatInProject accepts the folder itself and a folder inside it", assertIsChatInProjectAcceptsTheFolderItselfAndAFolderInsideIt);
test("isChatInProject rejects a sibling folder that shares a name prefix", assertIsChatInProjectRejectsASiblingFolderThatSharesANamePrefix);
test("listPeerChatNames keeps only named chats inside a project folder", assertListPeerChatNamesKeepsOnlyNamedChatsInsideAProjectFolder);
test("listTranscriptFolders keeps folders whose name starts with a project folder name", assertListTranscriptFoldersKeepsFoldersWhoseNameStartsWithAProjectFolderName);
