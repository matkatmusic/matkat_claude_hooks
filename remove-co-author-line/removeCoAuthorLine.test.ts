import { test } from "node:test";
import { strict as assert } from "node:assert";
import {
    assertDeny,
    assertDenyDecisionForEach,
    assertDenyForEach,
    assertSilentForEach,
    buildTrailer,
    executeHook,
    spawnHook,
    writeMessageFolder,
} from "./removeCoAuthorLineTestHelpers.ts";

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
test("denies a git commit that names Co-Authored-By: inside a sentence", test_denyNameInsideSentence);
test("gives no output for a command that is not git commit", test_isSilentForOtherCommand);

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

function test_denyUpperCaseLine(): void {
    assertDeny(`git merge feature -m "CO-AUTHORED-BY: Claude"`);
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

function test_isLoudForMessageFileThatCannotBeRead(): void {
    const hook = spawnHook("git commit -F sub", writeMessageFolder());
    assert.notEqual(hook.status, 0);
    assert.match(hook.stderr, /EISDIR/);
}

test("denies a message file in a command with many parts", test_denyMessageFileInCommandWithManyParts);
test("gives no output for one command with a clean message file", test_isSilentForOneCommandWithCleanMessageFile);
test("gives no output for many parts with no message file", test_isSilentForManyPartsWithNoMessageFile);
test("gives no output for a message file with no line", test_isSilentForMessageFileWithNoLine);
test("denies the line that goes to git through stdin", test_denyLineSentThroughStdin);
test("gives no output for a stdin message with no line", test_isSilentForStdinWithNoLine);
test("denies the line in upper case", test_denyUpperCaseLine);
test("denies a message file that is missing", test_denyMissingMessageFile);
test("denies a message file path that the hook cannot resolve", test_denyMessageFilePathThatHookCannotResolve);
test("fails loudly when the message file cannot be read", test_isLoudForMessageFileThatCannotBeRead);
