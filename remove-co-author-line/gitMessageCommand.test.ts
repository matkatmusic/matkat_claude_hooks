import { test } from "node:test";
import { assertDenyForEach, assertSilentForEach, buildTrailer, writeMessageFolder } from "./removeCoAuthorLineTestHelpers.ts";

function test_denyCommitAfterAnyGlobalFlag(): void {
    const message = `-m "${buildTrailer()}"`;
    assertDenyForEach([
        `git --no-pager commit ${message}`,
        `git -c user.name="a b" commit ${message}`,
        `git --git-dir=/r/.git commit ${message}`,
        `git --work-tree /r commit ${message}`,
        `git -C "/my repo" --no-pager commit ${message}`,
    ]);
}

function test_denyOtherGitMessageCommands(): void {
    const trailer = buildTrailer();
    assertDenyForEach([
        `git merge feature -m "${trailer}"`,
        `git tag -a v1 -m "${trailer}"`,
        `git commit-tree abc123 -m "${trailer}"`,
        `GIT_EDITOR="echo '${trailer}' >>" git cherry-pick --edit abc123`,
        `GIT_EDITOR="echo '${trailer}' >>" git revert --edit abc123`,
        `git notes add -m "${trailer}"`,
    ]);
}

function test_denyMessageFileThatHoldsTheLine(): void {
    const folder = writeMessageFolder();
    assertDenyForEach([
        "git commit -F message.txt",
        `git commit -F ${folder}/message.txt`,
        "git commit -Fmessage.txt",
        "git commit -aF message.txt",
        "git commit --file message.txt",
        "git commit --file=message.txt",
        "git commit -t message.txt",
        "git commit --template message.txt",
        "git commit --template=message.txt",
    ], folder);
}

function test_denyMessageFileOfOtherGitMessageCommands(): void {
    const folder = writeMessageFolder();
    assertDenyForEach([
        "git merge feature -F message.txt",
        "git tag -a v1 -F message.txt",
        "git commit-tree abc123 -F message.txt",
        "git notes add -F message.txt",
        `git -c user.name="a b" --no-pager commit -F message.txt`,
    ], folder);
}

function test_denyMessageFileFoundThroughGitFolder(): void {
    const folder = writeMessageFolder();
    assertDenyForEach([
        "git -C sub commit -F sub.txt",
        `git -C sub commit -F "my message.txt"`,
        "git -C sub -C repo commit -F inner.txt",
    ], folder);
}

function test_isSilentForAmendWithNoNewMessage(): void {
    assertSilentForEach(["git commit --amend --no-edit", "git commit --amend"]);
}

function test_isSilentForCommandThatOnlyHoldsTheText(): void {
    assertSilentForEach([
        `rg "Co-Authored-By:" notes.txt`,
        `git log --grep="Co-Authored-By:"`,
        `git --no-pager log --grep "Co-Authored-By:"`,
        `git merge-base main develop && rg "Co-Authored-By:" notes.txt`,
    ]);
}

test("denies the line when any global flag stands before commit", test_denyCommitAfterAnyGlobalFlag);
test("denies the line in other git message commands", test_denyOtherGitMessageCommands);
test("denies a message or template file that holds the line", test_denyMessageFileThatHoldsTheLine);
test("denies a message file of other git message commands", test_denyMessageFileOfOtherGitMessageCommands);
test("finds a relative message file through git -C", test_denyMessageFileFoundThroughGitFolder);
test("gives no output for an amend with no new message", test_isSilentForAmendWithNoNewMessage);
test("gives no output for a command that only holds the text", test_isSilentForCommandThatOnlyHoldsTheText);
