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

test("denies a -m message with the line and the closing quote on that line", () => {
    assertDeny(`git commit -m "Fix bug\n\n${buildTrailer()}"`);
});

test("denies a heredoc message with the line", () => {
    assertDeny(`git commit -m "$(cat <<'EOF'\nFix bug\n\n${buildTrailer()}\nClaude-Session: x\nEOF\n)"`);
});

test("denies the line in any letter case, with no email", () => {
    assertDeny(`git commit -m 'Fix bug\nco-authored-by: Claude'`);
});

test("denies the line in a second -m flag", () => {
    assertDeny(`git commit -m "fix" -m "${buildTrailer()}" && git log -1`);
});

test("denies the line when git runs with -C after cd", () => {
    assertDeny(`cd x && git -C /other/repo commit -m "fix\n${buildTrailer()}"`);
});

test("denies the line in a --trailer flag with no quotes", () => {
    assertDeny(`git commit -m "fix" --trailer=Co-Authored-By:Claude`);
});

test("gives no output for a git commit with no such line", () => {
    assert.equal(executeHook(`git commit -m "Fix bug"`), undefined);
});

test("denies a git commit that names Co-Authored-By: inside a sentence", () => {
    assertDeny(`git commit -m "Remove Co-Authored-By: lines"`);
});

test("gives no output for a command that is not git commit", () => {
    assert.equal(executeHook(`echo "${buildTrailer()}"`), undefined);
});

test("denies a message file in a command with many parts", () => {
    assertDenyDecisionForEach([
        "cd sub && git commit -F clean.txt",
        "git commit -F clean.txt && git push",
        "git commit -F clean.txt | cat",
        "git add . ; git commit -F clean.txt",
        "git commit -t clean.txt\ngit log -1",
        "cp message.txt clean.txt && git commit --file=clean.txt",
    ], writeMessageFolder());
});

test("gives no output for one command with a clean message file", () => {
    assertSilentForEach([
        "git commit -F clean.txt;",
        "VAR=1 git commit -F clean.txt",
        "git -C sub commit -F clean.txt",
        "git commit -F clean.txt <<'EOF'\nfirst && second\nEOF",
    ], writeMessageFolder());
});

test("gives no output for many parts with no message file", () => {
    assertSilentForEach([
        `git add . && git commit -m "Fix bug" && git push`,
        `printf 'Fix bug' | git commit -F -`,
    ], writeMessageFolder());
});

test("gives no output for a message file with no line", () => {
    const folder = writeMessageFolder();
    assertSilentForEach(["git commit -F clean.txt", `git commit -m "-F is a flag"`], folder);
});

test("denies the line that goes to git through stdin", () => {
    const trailer = buildTrailer();
    assertDenyForEach([
        `echo "${trailer}" | git commit -F -`,
        `printf 'Fix\\n\\n${trailer}\\n' | git commit --file=-`,
        `git commit -F - <<'EOF'\nFix\n\n${trailer}\nEOF`,
    ]);
});

test("gives no output for a stdin message with no line", () => {
    assertSilentForEach([`echo "Fix" | git commit -F -`]);
});

test("denies the line in upper case", () => {
    assertDeny(`git merge feature -m "CO-AUTHORED-BY: Claude"`);
});

test("denies a message file that is missing", () => {
    assertDenyDecisionForEach([
        "git commit -F missing.txt",
        "git commit --file=missing.txt",
        "git commit -t missing.txt",
        "git commit --template missing.txt",
        "git merge feature -F missing.txt",
        `echo "Fix" > new.txt && git commit -F new.txt`,
        `cat > new.txt <<'EOF'\nFix\nEOF\ngit commit -F new.txt`,
    ], writeMessageFolder());
});

test("denies a message file path that the hook cannot resolve", () => {
    assertDenyDecisionForEach([
        "git commit -F ~/clean.txt",
        `git commit -F "$MESSAGE_FILE"`,
        `git commit -F "$(mktemp)"`,
        "git commit -F $(mktemp)",
        "git commit -F `mktemp`",
        "git commit -F",
        "git -C $REPO commit -F clean.txt",
    ], writeMessageFolder());
});

test("fails loudly when the message file cannot be read", () => {
    const hook = spawnHook("git commit -F sub", writeMessageFolder());
    assert.notEqual(hook.status, 0);
    assert.match(hook.stderr, /EISDIR/);
});
