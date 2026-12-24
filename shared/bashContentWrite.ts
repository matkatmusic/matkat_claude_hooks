// --- regex token vocabulary (jfred's regex_expressions.ts style: named source-string fragments, composed with
// `+`, wrapped in `new RegExp(...)` only at the end) -------------------------------------------------------
function getWordBoundary(): string {
    return "\\b"; // a transition between a word char and a non-word char
}

function getWordChar(): string {
    return "\\w"; // one word char: letter, digit, or underscore
}

function getWhitespace(): string {
    return "\\s"; // one whitespace char
}

function getNonWhitespace(): string {
    return "\\S"; // one NON-whitespace char
}

function getDigit(): string {
    return "\\d"; // one digit, 0-9
}

function getOneOrMore(): string {
    return "+"; // one or more of the token immediately before it
}

function getZeroOrMore(): string {
    return "*"; // zero or more of the token immediately before it
}

function getWhitespaceStar(): string {
    return getWhitespace() + getZeroOrMore(); // `\s*` — optional spaces
}

function getWhitespacePlus(): string {
    return getWhitespace() + getOneOrMore(); // `\s+` — a run of spaces
}

function matchNoneOf(chars: string): string {
    return "[^" + chars + "]"; // a negated character class `[^…]`
}

function assertNoLookahead(inner: string): string {
    return "(?!" + inner + ")"; // inner must NOT follow
}

function assertNoLookbehind(inner: string): string {
    return "(?<!" + inner + ")"; // inner must NOT precede
}

// One of several alternative fragments `(?:a|b|c)`, built with a for loop rather than `.join("|")`.
function matchAnyOf(...alternatives: string[]): string {
    let combined = "";
    for (let i = 0; i < alternatives.length; i++) {
        if (i > 0)
            combined += "|";
        combined += alternatives[i];
    }
    return "(?:" + combined + ")";
}

// A `>`/`>>` redirect to a real file, excluding `>/dev/null` and `>&` (fd dups like `2>&1`).
function getRedirectToFile(): string {
    return matchNoneOf("<>&" + getDigit()) + assertNoLookahead(">{1,2}" + getWhitespaceStar() + "/dev/null") + ">{1,2}" + assertNoLookahead("&");
}

// A heredoc start: `<<` then a word char, so it still matches once quotes around the delimiter are stripped.
function getHeredoc(): string {
    return "<<" + getWhitespaceStar() + getWordChar() + getOneOrMore();
}

// A CLI `-o <path>` output flag that writes a file, excused right after `rg`/`grep` (their `-o` means something else).
function getToolsWhoseOutputFlagIsNotAFile(): string {
    return matchAnyOf("rg", "grep", "ps", "ssh", "find", "git" + getWhitespacePlus() + "ls-files");
}

function getSameCommandChars(): string {
    return matchNoneOf("|;&") + getZeroOrMore();
}

// `-o /dev/null` and `-o -` (stdout) write no file.
function getOutputTargetIsNotAFile(): string {
    return assertNoLookahead(matchAnyOf("/dev/null", "-") + matchAnyOf(getWhitespace(), "$"));
}

function getOutputFlag(): string {
    const excusedTool = assertNoLookbehind(getWordBoundary() + getToolsWhoseOutputFlagIsNotAFile() + getWordBoundary() + getSameCommandChars());
    return excusedTool + getWhitespace() + "-o" + getWhitespacePlus() + getOutputTargetIsNotAFile() + getNonWhitespace() + getOneOrMore();
}

// Blocks `sd` as a command and `sed -i`; `sd` after a single pipe is excused.
function getSdCommandPosition(): string {
    return matchAnyOf("^", "&&", "\\|\\|", ";", "\\n", "\\(");
}

function getSdOrSedInPlace(): string {
    // return matchAnyOf(getSdCommandPosition() + getWhitespaceStar() + "sd" + getWordBoundary(), getWordBoundary() + "sed" + getWhitespacePlus() + "-i");
    const earlierFlags = "(?:" + getWhitespacePlus() + "-" + getNonWhitespace() + getOneOrMore() + ")" + getZeroOrMore();
    const inPlaceFlag = getWhitespacePlus() + matchAnyOf("-[nErsuz]" + getZeroOrMore() + "i", "--in-place");
    return matchAnyOf(getSdCommandPosition() + getWhitespaceStar() + "sd" + getWordBoundary(), getWordBoundary() + "sed" + earlierFlags + inPlaceFlag);
}

// `perl -i`, also bundled (`-0pi`) or after other flags; only switches that take no argument may stand before the `i`.
function getPerlInPlace(): string {
    const earlierFlags = "(?:" + getWhitespacePlus() + "-" + getNonWhitespace() + getOneOrMore() + ")" + getZeroOrMore();
    const inPlaceFlag = getWhitespacePlus() + "-[0-9acflnpsStTuUvwWX]" + getZeroOrMore() + "i";
    return getWordBoundary() + "perl" + earlierFlags + inPlaceFlag;
}

// `tee` writes its stdin to a file while piping it through. e.g. "echo hi | tee f.txt".
function getTeeCommand(): string {
    return getWordBoundary() + "tee" + getWordBoundary();
}

// A single-digit fd redirect to a file, e.g. `2> err.log`; `2>&1` and `2>/dev/null` are excused.
function getFdRedirectToFile(): string {
    return "(?<=^|" + getWhitespace() + ")" + getDigit() + ">{1,2}" + getWhitespaceStar() + assertNoLookahead(getWhitespaceStar() + matchAnyOf("&", "/dev/null"));
}

// `python -c` / `python3 -c` runs inline code that can write files.
function getPythonInlineCode(): string {
    return getWordBoundary() + "python[" + getDigit() + ".]" + getZeroOrMore() + getWhitespacePlus() + "-c" + getWordBoundary();
}

function getBashContentWritePattern(): RegExp {
    // return new RegExp(matchAnyOf(getRedirectToFile(), getHeredoc(), getOutputFlag(), getSdOrSedInPlace(), getTeeCommand(), getFdRedirectToFile(), getPythonInlineCode()));
    return new RegExp(matchAnyOf(getRedirectToFile(), getHeredoc(), getOutputFlag(), getSdOrSedInPlace(), getPerlInPlace(), getTeeCommand(), getFdRedirectToFile(), getPythonInlineCode()));
}

export function isBashContentWrite(command: string): boolean {
    const strippedCommand = command.replace(/'[^']*'|"[^"]*"/g, "");
    return getBashContentWritePattern().test(strippedCommand);
}
