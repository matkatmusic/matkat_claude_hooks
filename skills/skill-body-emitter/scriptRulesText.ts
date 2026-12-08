// The "Script rules" and "New SKILL.md" sections of the instructions file.
function listSystemValueRules(): string[] {
    return [
        "- Compute a value for each !`command` and each `${...}` of the old skill. Keep the old fallbacks, for example `|| pwd`.",
        "- A `${NAME}` that is only part of a shell example is not a system value. Keep it as text.",
        "- The script gets system values, for example the session id, as arguments.",
        "- The script finds its own folder with `import.meta.dirname`.",
    ];
}

function listScriptContentRules(): string[] {
    return [
        "- Move each old ```` ```! ```` block and each shell command of many lines into the script. Keep the same behavior.",
        "- Keep the old steps in the script as a block of comment lines.",
        "- Print each path in the same unresolved shape as the `allowed-tools` pattern. For example, keep `/../../` in the path.",
        "- Keep helper files and workflow files where they are. Print their full paths.",
        "- Use only Node modules, unless the old skill needs more.",
    ];
}

function listTypedTextRules(): string[] {
    return [
        "- When the script does not need the typed text and the prose names `$ARGUMENTS` or `$0`, write \"the text after ARGUMENTS\" or \"its first word\". For `$1`, write \"its second word\": the count starts at `$0`. Claude Code adds the text after the body. Also say what to do when the text is absent.",
        "- When the block uses the heredoc, Claude Code does not add the text after the body. The script reads the typed text with `readFileSync(0, \"utf8\")` and trims it. The script prints the typed text where the body needs it.",
        "- When the script needs one word (`$N` or `$ARGUMENTS[N]`), split the typed text as Claude Code does. A part in quotes is one word. A backslash keeps a space inside a word. `$0` is the first word. Say in the body what to do when the word is absent.",
        "- When the typed text is empty, the script gets one empty line. Say in the body what to do then.",
    ];
}

function listBlockRules(): string[] {
    return [
        "- Put system values before `<<`.",
        "- The quotes around the end word keep quotes, `$` and backticks in the typed text unchanged.",
        "- Claude Code still replaces names such as `${CLAUDE_SESSION_ID}` in the typed text.",
        "- The typed text must not hold the end word on its own line. The heredoc ends there, and the shell reads the next lines as commands.",
        "- Known limit: three backticks in the typed text end the block early.",
    ];
}

function formatNewSkillIntro(handoffFolder: string): string {
    return `## New SKILL.md

Keep the frontmatter. Add only one \`allowed-tools\` entry, for the block. Do not allow more commands. When there is no \`allowed-tools\` line, add the line with only this entry. Then tell the user which commands still ask for permission.

The body is only this block. When the script needs a system value, for example the session id, put the value as an argument before \`<<\`, as \`${handoffFolder}/SKILL.md\` does.`;
}

function formatBlockExample(blockScriptPath: string): string {
    return `\`\`\`\`ts
\`\`\`!
bun "${blockScriptPath}" <<'HEREDOC'
$ARGUMENTS
HEREDOC
\`\`\`
\`\`\`\``;
}

export function buildScriptRulesText(blockScriptPath: string, handoffFolder: string): string {
    const rules = [...listSystemValueRules(), ...listScriptContentRules(), ...listTypedTextRules()];
    const entryText = `The entry is \`Bash(bun "${blockScriptPath}" *)\`. The entry also matches the command with the heredoc.`;
    return `## Script rules\n\n${rules.join("\n")}\n\n${formatNewSkillIntro(handoffFolder)}\n\n${formatBlockExample(blockScriptPath)}\n\n${entryText}\n\n${listBlockRules().join("\n")}\n`;
}
