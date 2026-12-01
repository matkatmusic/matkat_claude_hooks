import { test } from "node:test";
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";

function buildTrailer(): string {
    return "Co-Authored-By: Claude Sonnet <noreply@anthropic.com>";
}

function spawnHook(command: string, cwd: string) {
    const input = JSON.stringify({ cwd, tool_input: { command, description: "make a commit" } });
    const hookFile = `${import.meta.dirname}/removeCoAuthorLine.ts`;
    return spawnSync("bun", [hookFile], { input, encoding: "utf8" });
}

function executeHook(command: string, cwd = "/work/myRepo") {
    const hook = spawnHook(command, cwd);
    assert.equal(hook.status, 0, hook.stderr);
    const hasOutput = hook.stdout.trim() !== "";
    if (hasOutput)
        return JSON.parse(hook.stdout).hookSpecificOutput;
    return undefined;
}

// function assertCommandChange(command: string, expectedCommand: string): void {
//     const output = executeHook(command);
//     assert.equal(output.permissionDecision, "allow");
//     assert.equal(output.updatedInput.command, expectedCommand);
//     assert.equal(output.updatedInput.description, "make a commit");
//     const syntaxCheck = spawnSync("bash", ["-n", "-c", output.updatedInput.command], { encoding: "utf8" });
//     assert.equal(syntaxCheck.status, 0, syntaxCheck.stderr);
// }

function assertDeny(command: string, cwd?: string): void {
    const output = executeHook(command, cwd);
    assert.equal(output?.permissionDecision, "deny");
    assert.equal(output.permissionDecisionReason, "Remove the Co-Authored-By line from the commit message, then commit again.");
    assert.equal(output.updatedInput, undefined);
}

function test_denyLineWithClosingQuote(): void {
    assertDeny(`git commit -m "Fix bug\n\n${buildTrailer()}"`);
}

function test_denyHeredocLine(): void {
    assertDeny(`git commit -m "$(cat <<'EOF'\nFix bug\n\n${buildTrailer()}\nClaude-Session: x\nEOF\n)"`);
}

function test_denyLineInAnyLetterCaseWithNoEmail(): void {
    assertDeny(`git commit -m 'Fix bug\nco-authored-by: Claude'`);
}

function test_denySecondMessageFlag(): void {
    assertDeny(`git commit -m "fix" -m "${buildTrailer()}" && git log -1`);
}

function test_denyLineWhenGitRunsInAnotherFolder(): void {
    assertDeny(`cd x && git -C /other/repo commit -m "fix\n${buildTrailer()}"`);
}

function test_denyTrailerFlagWithNoQuotes(): void {
    assertDeny(`git commit -m "fix" --trailer=Co-Authored-By:Claude`);
}

function test_isSilentForCommitWithNoLine(): void {
    assert.equal(executeHook(`git commit -m "Fix bug"`), undefined);
}

// function test_isSilentForNameInsideSentence(): void {
//     assert.equal(executeHook(`git commit -m "Remove Co-Authored-By: lines"`), undefined);
// }

function test_denyNameInsideSentence(): void {
    assertDeny(`git commit -m "Remove Co-Authored-By: lines"`);
}

function test_isSilentForOtherCommand(): void {
    assert.equal(executeHook(`echo "${buildTrailer()}"`), undefined);
}

test("denies a -m message with the line and the closing quote on that line", test_denyLineWithClosingQuote);
test("denies a heredoc message with the line", test_denyHeredocLine);
test("denies the line in any letter case, with no email", test_denyLineInAnyLetterCaseWithNoEmail);
test("denies the line in a second -m flag", test_denySecondMessageFlag);
test("denies the line when git runs with -C after cd", test_denyLineWhenGitRunsInAnotherFolder);
test("denies the line in a --trailer flag with no quotes", test_denyTrailerFlagWithNoQuotes);
test("gives no output for a git commit with no such line", test_isSilentForCommitWithNoLine);
// test("gives no output for a git commit that only names Co-Authored-By: inside a sentence", test_isSilentForNameInsideSentence);
test("denies a git commit that names Co-Authored-By: inside a sentence", test_denyNameInsideSentence);
test("gives no output for a command that is not git commit", test_isSilentForOtherCommand);

function writeMessageFolder(): string {
    const folder = mkdtempSync(`${tmpdir()}/co-author-line-`);
    mkdirSync(`${folder}/sub/repo`, { recursive: true });
    writeFileSync(`${folder}/message.txt`, `Fix bug\n\n${buildTrailer()}\n`);
    writeFileSync(`${folder}/clean.txt`, "Fix bug\n");
    writeFileSync(`${folder}/sub/clean.txt`, "Fix bug\n");
    writeFileSync(`${folder}/sub/sub.txt`, `${buildTrailer()}\n`);
    writeFileSync(`${folder}/sub/repo/inner.txt`, `${buildTrailer()}\n`);
    writeFileSync(`${folder}/sub/my message.txt`, `${buildTrailer()}\n`);
    return folder;
}

function assertDenyForEach(commands: string[], cwd?: string): void {
    for (let i = 0; i < commands.length; i++)
        assertDeny(commands[i], cwd);
}

function assertSilentForEach(commands: string[], cwd?: string): void {
    for (let i = 0; i < commands.length; i++)
        assert.equal(executeHook(commands[i], cwd), undefined, commands[i]);
}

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

// function test_denyMessageFileFoundThroughCdAndGitFolder(): void {
//     const folder = writeMessageFolder();
//     assertDenyForEach([
//         "cd sub && git commit -F sub.txt",
//         `cd sub && git commit -F "my message.txt"`,
//         "git -C sub commit -F sub.txt",
//         "cd sub && git -C repo commit -F inner.txt",
//     ], folder);
// }

function test_denyMessageFileFoundThroughGitFolder(): void {
    const folder = writeMessageFolder();
    assertDenyForEach([
        "git -C sub commit -F sub.txt",
        `git -C sub commit -F "my message.txt"`,
        "git -C sub -C repo commit -F inner.txt",
    ], folder);
}

function test_denyMessageFileInCommandWithManyParts(): void {
    assertDenyDecisionForEach([
        "cd sub && git commit -F clean.txt",
        "git commit -F clean.txt && git push",
        "git commit -F clean.txt | cat",
        "git add . ; git commit -F clean.txt",
        "git commit -t clean.txt\ngit log -1",
        "cp message.txt clean.txt && git commit --file=clean.txt",
    ], writeMessageFolder());
}

function test_isSilentForOneCommandWithCleanMessageFile(): void {
    assertSilentForEach([
        "git commit -F clean.txt;",
        "VAR=1 git commit -F clean.txt",
        "git -C sub commit -F clean.txt",
        "git commit -F clean.txt <<'EOF'\nfirst && second\nEOF",
    ], writeMessageFolder());
}

function test_isSilentForManyPartsWithNoMessageFile(): void {
    assertSilentForEach([
        `git add . && git commit -m "Fix bug" && git push`,
        `printf 'Fix bug' | git commit -F -`,
    ], writeMessageFolder());
}

function test_isSilentForMessageFileWithNoLine(): void {
    const folder = writeMessageFolder();
    assertSilentForEach(["git commit -F clean.txt", `git commit -m "-F is a flag"`], folder);
}

function test_denyLineSentThroughStdin(): void {
    const trailer = buildTrailer();
    assertDenyForEach([
        `echo "${trailer}" | git commit -F -`,
        `printf 'Fix\\n\\n${trailer}\\n' | git commit --file=-`,
        `git commit -F - <<'EOF'\nFix\n\n${trailer}\nEOF`,
    ]);
}

function test_isSilentForStdinWithNoLine(): void {
    assertSilentForEach([`echo "Fix" | git commit -F -`]);
}

function test_isSilentForAmendWithNoNewMessage(): void {
    assertSilentForEach(["git commit --amend --no-edit", "git commit --amend"]);
}

function test_denyUpperCaseLine(): void {
    assertDeny(`git merge feature -m "CO-AUTHORED-BY: Claude"`);
}

function test_isSilentForCommandThatOnlyHoldsTheText(): void {
    assertSilentForEach([
        `rg "Co-Authored-By:" notes.txt`,
        `git log --grep="Co-Authored-By:"`,
        `git --no-pager log --grep "Co-Authored-By:"`,
        `git merge-base main develop && rg "Co-Authored-By:" notes.txt`,
    ]);
}

// function test_isLoudForMissingMessageFile(): void {
//     const hook = spawnHook("git commit -F missing.txt", writeMessageFolder());
//     assert.notEqual(hook.status, 0);
//     assert.match(hook.stderr, /ENOENT/);
// }

function assertDenyDecisionForEach(commands: string[], cwd: string): void {
    for (let i = 0; i < commands.length; i++)
        assert.equal(executeHook(commands[i], cwd)?.permissionDecision, "deny", commands[i]);
}

function test_denyMissingMessageFile(): void {
    assertDenyDecisionForEach([
        "git commit -F missing.txt",
        "git commit --file=missing.txt",
        "git commit -t missing.txt",
        "git commit --template missing.txt",
        "git merge feature -F missing.txt",
        `echo "Fix" > new.txt && git commit -F new.txt`,
        `cat > new.txt <<'EOF'\nFix\nEOF\ngit commit -F new.txt`,
    ], writeMessageFolder());
}

function test_denyMessageFilePathThatHookCannotResolve(): void {
    assertDenyDecisionForEach([
        "git commit -F ~/clean.txt",
        `git commit -F "$MESSAGE_FILE"`,
        `git commit -F "$(mktemp)"`,
        "git commit -F $(mktemp)",
        "git commit -F `mktemp`",
        "git commit -F",
        "git -C $REPO commit -F clean.txt",
    ], writeMessageFolder());
}

// function test_denyMessageFileAfterFolderChangeThatHookCannotFollow(): void {
//     assertDenyDecisionForEach([
//         "cd ~ && git commit -F clean.txt",
//         "cd - && git commit -F clean.txt",
//         "cd && git commit -F clean.txt",
//         "(cd sub) && git commit -F clean.txt",
//         "( cd sub && git commit -F clean.txt )",
//     ], writeMessageFolder());
// }

// function test_isSilentForSubshellWithNoMessageFile(): void {
//     assertSilentForEach([`(cd sub) && git commit -m "Fix bug"`], writeMessageFolder());
// }

function test_isLoudForMessageFileThatCannotBeRead(): void {
    const hook = spawnHook("git commit -F sub", writeMessageFolder());
    assert.notEqual(hook.status, 0);
    assert.match(hook.stderr, /EISDIR/);
}

test("denies the line when any global flag stands before commit", test_denyCommitAfterAnyGlobalFlag);
test("denies the line in other git message commands", test_denyOtherGitMessageCommands);
test("denies a message or template file that holds the line", test_denyMessageFileThatHoldsTheLine);
test("denies a message file of other git message commands", test_denyMessageFileOfOtherGitMessageCommands);
// test("finds a relative message file through cd and git -C", test_denyMessageFileFoundThroughCdAndGitFolder);
test("finds a relative message file through git -C", test_denyMessageFileFoundThroughGitFolder);
test("denies a message file in a command with many parts", test_denyMessageFileInCommandWithManyParts);
test("gives no output for one command with a clean message file", test_isSilentForOneCommandWithCleanMessageFile);
test("gives no output for many parts with no message file", test_isSilentForManyPartsWithNoMessageFile);
test("gives no output for a message file with no line", test_isSilentForMessageFileWithNoLine);
test("denies the line that goes to git through stdin", test_denyLineSentThroughStdin);
test("gives no output for a stdin message with no line", test_isSilentForStdinWithNoLine);
test("gives no output for an amend with no new message", test_isSilentForAmendWithNoNewMessage);
test("denies the line in upper case", test_denyUpperCaseLine);
test("gives no output for a command that only holds the text", test_isSilentForCommandThatOnlyHoldsTheText);
// test("fails loudly when the message file is missing", test_isLoudForMissingMessageFile);
test("denies a message file that is missing", test_denyMissingMessageFile);
test("denies a message file path that the hook cannot resolve", test_denyMessageFilePathThatHookCannotResolve);
// test("denies a message file after a folder change that the hook cannot follow", test_denyMessageFileAfterFolderChangeThatHookCannotFollow);
// test("gives no output for a subshell with no message file", test_isSilentForSubshellWithNoMessageFile);
test("fails loudly when the message file cannot be read", test_isLoudForMessageFileThatCannotBeRead);
