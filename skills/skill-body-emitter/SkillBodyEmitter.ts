// Prints the whole /skill-body-emitter steps. Use: bun SkillBodyEmitter.ts
export function buildSkillBody(): string {
    return `# Convert a skill to the SkillBodyEmitter format

## Background

Skill bodies contain prose with placeholders and dynamic-injection blocks. \x20
- Problem statement: Prose containing placeholders can be interpreted incorrectly. \x20
- Solution statement: Executable code cannot be interpreted incorrectly. \x20
- Process: This conversion process makes a skill's body into a dynamic-injection block that returns the skill's body with every placeholder replaced with its actual value.  Placeholders and commands in skill bodies that can be executed directly before the agent reads the skill body are executed directly, and their outputs are sent back to the agent as part of the skill body.\x20

## Basic Conversion Example:
Read \`./example/SKILL-old.md\` first.
Then read \`./example/SKILL-new.md\`
Then read \`./example/SkillBodyEmitter.ts\`
Then read \`./example/SkillBodyEmitter.test.ts\`.

In the rewritten skill, \`SKILL.md\` holds one dynamic-injection block that runs \`SkillBodyEmitter.ts\`. The script prints the whole skill body with every placeholder value filled in.

## Real-world example

Then read the proven example. It is in the folder \`../handoff-state\`: \`SKILL.md\`, \`SkillBodyEmitter.ts\` and \`SkillBodyEmitter.test.ts\`.

## Stop checks

Do these checks before you change a file. When a check says stop, tell the user why. Change nothing.

- No skill path is given: stop.
- The path does not exist, or the folder has no \`SKILL.md\`: stop.
- The skill is under \`~/.claude/plugins/cache\`: stop. An update overwrites the skill.
- \`SKILL.md\` already runs \`SkillBodyEmitter.ts\` in a block: stop. The skill is already in this format.
- A file \`SkillBodyEmitter.ts\` exists, but \`SKILL.md\` does not run it: stop. Do not overwrite the file.
- The skill body says that a hook does the work: stop.
- The skill has no !\`command\`, no \`\${...}\` and no \`\`\`\` \`\`\`! \`\`\`\` block: there is nothing to compute. Say so and stop. Continue only when the user asks for the conversion anyway.

A shell line or a computed value can need the typed text (\`$ARGUMENTS\`, \`$ARGUMENTS[N]\` or \`$N\`). This is not a reason to stop. The block passes the typed text with a heredoc. See the section \`New SKILL.md\`.

When the skill folder is a symbolic link, warn the user: the printed paths can differ from the \`allowed-tools\` patterns.

## Steps

1. Accept a skill folder or its \`SKILL.md\`. Do the stop checks.
2. Copy \`SKILL.md\` into the scratchpad folder. Git cannot restore changes that are not committed. Use \`rg\` to find tests and code that read this \`SKILL.md\`.
3. Write \`SkillBodyEmitter.test.ts\` in the skill folder. Follow the rules of the section \`Test rules\`. Run it and see it fail. Give each test \`{ timeout: 30000 }\`. Test these behaviors:
    - The body holds no value that is not filled in.
    - Each computed value is correct.
    - Each printed command matches an \`allowed-tools\` pattern.
    - The script throws only when a necessary input is missing.
4. Write \`SkillBodyEmitter.ts\` in the skill folder. Follow the rules of the section \`Script rules\`. Run the tests until they pass.
5. Compare the printed body with the old body, with the old values filled in. Show the user every difference.
6. Change \`SKILL.md\` last. The skill can be live now. Follow the section \`New SKILL.md\`. Run the tests again.
7. Do one real run yourself in a test chat with permission mode \`default\`. Do not leave this run to the user. For a skill in a plugin, start the test chat with \`--plugin-dir <plugin folder>\`. Close the test chat after the run. When the run fails, put the copy of step 2 back at once. When the skill sends, pushes or deletes something, ask the user before this run. When you cannot do the run, say that the run is not done. Give the user the full command that starts the test chat.

## Test rules

Which function a test calls:

- Call the exported build function of the script, as \`buildSkillBody\` in \`../handoff-state\`. The build function gets its inputs as parameters and returns the body.
- Run the script as a program only for the exit code tests and for the printed command test.

Which inputs a test gives:

- A temporary folder.
- A fixed date.
- Fixed system values, for example a fixed session id.
- Typed text, when the skill takes typed text.

How to write a test body:

- Read the function body first. Then you know the value to expect.
- Test one behavior in each test. Write many small tests, not one large test.
- Write one plain-language comment for each step.
- Call the real function.
- Assert on a real value that the function returns or writes.
- Use boundary inputs and edge case inputs.
- Assert on the computed values in the body, not on the fixed sentences of the body.
- Name each test \`test_<behavior>\`.

How to check that the printed commands match the \`allowed-tools\` entries, as \`assertPrintedCommandsMatchTheAllowedTools\` does in \`../handoff-state/SkillBodyEmitter.test.ts\`:

1. Copy the script and the files that it reads into a copy of the plugin in a temporary folder.
2. Run the copied script as a program. Assert that it exits with 0.
3. Read the \`Bash(...)\` entries of \`SKILL.md\`. Leave out the entry of the script itself.
4. Put the skill folder of the copy in place of \`\${CLAUDE_SKILL_DIR}\`.
5. Assert the number of entries. Then assert that the printed body holds each command.

## Script rules

- Compute a value for each !\`command\` and each \`\${...}\` of the old skill. Keep the old fallbacks, for example \`|| pwd\`.
- A \`\${NAME}\` that is only part of a shell example is not a system value. Keep it as text.
- The script gets system values, for example the session id, as arguments.
- The script finds its own folder with \`import.meta.dirname\`.
- Move each old \`\`\`\` \`\`\`! \`\`\`\` block and each shell command of many lines into the script. Keep the same behavior.
- Keep the old steps in the script as a block of comment lines.
- Print each path in the same unresolved shape as the \`allowed-tools\` pattern. For example, keep \`/../../\` in the path.
- Keep helper files and workflow files where they are. Print their full paths.
- Use only Node modules, unless the old skill needs more.
- When the script does not need the typed text and the prose names \`$ARGUMENTS\` or \`$0\`, write "the text after ARGUMENTS" or "its first word". For \`$1\`, write "its second word": the count starts at \`$0\`. Claude Code adds the text after the body. Also say what to do when the text is absent.
- When the block uses the heredoc, Claude Code does not add the text after the body. The script reads the typed text with \`readFileSync(0, "utf8")\` and trims it. The script prints the typed text where the body needs it.
- When the script needs one word (\`$N\` or \`$ARGUMENTS[N]\`), split the typed text as Claude Code does. A part in quotes is one word. A backslash keeps a space inside a word. \`$0\` is the first word. Say in the body what to do when the word is absent.
- When the typed text is empty, the script gets one empty line. Say in the body what to do then.

## New SKILL.md

Keep the frontmatter. Add only one \`allowed-tools\` entry, for the block. Do not allow more commands. When there is no \`allowed-tools\` line, add the line with only this entry. Then tell the user which commands still ask for permission.

The body is only this block. The block passes only the system values that the script uses. When the script does not use \`"\${CLAUDE_SESSION_ID}"\`, leave it out of the examples. The block holds a heredoc and \`$ARGUMENTS\` only when the script needs the typed text.

For a skill in a plugin (a folder above it holds \`.claude-plugin/plugin.json\`):

~~~
\`\`\`!
bun "\${CLAUDE_PLUGIN_ROOT}/skills/<skill folder>/SkillBodyEmitter.ts" "\${CLAUDE_SESSION_ID}"
\`\`\`
~~~

The entry is \`Bash(bun "\${CLAUDE_PLUGIN_ROOT}/skills/<skill folder>/SkillBodyEmitter.ts" *)\`.

For a skill outside a plugin:

~~~
\`\`\`!
bun "\${CLAUDE_SKILL_DIR}/SkillBodyEmitter.ts" "\${CLAUDE_SESSION_ID}"
\`\`\`
~~~

The entry is \`Bash(bun "\${CLAUDE_SKILL_DIR}/SkillBodyEmitter.ts" *)\`.

For a script that needs the typed text:

~~~
\`\`\`!
bun "\${CLAUDE_PLUGIN_ROOT}/skills/<skill folder>/SkillBodyEmitter.ts" <<'SKILLNAMEEOF'
$ARGUMENTS
SKILLNAMEEOF
\`\`\`
~~~

- Replace \`SKILLNAMEEOF\` with an end word made from the skill name, for example \`TACKLETASKSEOF\`.
- Put system values before \`<<\`.
- Outside a plugin, use \`\${CLAUDE_SKILL_DIR}\` for the path.
- The entry is the same as above. It also allows the heredoc.
- The quotes around the end word keep quotes, \`$\` and backticks in the typed text unchanged.
- Claude Code still replaces names such as \`\${CLAUDE_SESSION_ID}\` in the typed text.
- The typed text must not hold the end word on its own line. The heredoc ends there, and the shell reads the next lines as commands.
- Known limit: three backticks in the typed text end the block early.
`;
}

if (import.meta.main)
    process.stdout.write(buildSkillBody());
