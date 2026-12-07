# Convert a skill to the SkillBodyEmitter format

In this format, `SKILL.md` holds one block that runs `SkillBodyEmitter.ts`. The script prints the whole skill body with every value filled in.

Read the proven example first. It is in the folder `../handoff-state`: `SKILL.md`, `SkillBodyEmitter.ts` and `SkillBodyEmitter.test.ts`.

## Stop checks

Do these checks before you change a file. When a check says stop, tell the user why. Change nothing.

- No skill path is given: stop.
- The path does not exist, or the folder has no `SKILL.md`: stop.
- The skill is under `~/.claude/plugins/cache`: stop. An update overwrites the skill.
- `SKILL.md` already runs `SkillBodyEmitter.ts` in a block: stop. The skill is already in this format.
- A file `SkillBodyEmitter.ts` exists, but `SKILL.md` does not run it: stop. Do not overwrite the file.
- The skill body says that a hook does the work: stop.
- The skill has no !`command`, no `${...}` and no ```` ```! ```` block: there is nothing to compute. Say so and stop. Continue only when the user asks for the conversion anyway.
- A shell line or a computed value needs `$ARGUMENTS`, `$ARGUMENTS[N]` or `$N`: stop and ask the user. The block does not pass the words of the user to the script.

When the skill folder is a symbolic link, warn the user: the printed paths can differ from the `allowed-tools` patterns.

## Steps

1. Accept a skill folder or its `SKILL.md`. Do the stop checks.
2. Copy `SKILL.md` into the scratchpad folder. Git cannot restore changes that are not committed. Use `rg` to find tests and code that read this `SKILL.md`.
3. Write `SkillBodyEmitter.test.ts` in the skill folder. Run it and see it fail. Give each test `{ timeout: 30000 }`. Test these behaviors:
    - The body holds no value that is not filled in.
    - Each computed value is correct.
    - Each printed command matches an `allowed-tools` pattern.
    - The script throws only when a necessary input is missing.
4. Write `SkillBodyEmitter.ts` in the skill folder. Follow the rules of the section `Script rules`. Run the tests until they pass.
5. Compare the printed body with the old body, with the old values filled in. Show the user every difference.
6. Change `SKILL.md` last. The skill can be live now. Follow the section `New SKILL.md`. Run the tests again.
7. Do one real run yourself in a test chat with permission mode `default`. Do not leave this run to the user. For a skill in a plugin, start the test chat with `--plugin-dir <plugin folder>`. Close the test chat after the run. When the run fails, put the copy of step 2 back at once. When the skill sends, pushes or deletes something, ask the user before this run. When you cannot do the run, say that the run is not done. Give the user the full command that starts the test chat.

## Script rules

- Compute a value for each !`command` and each `${...}` of the old skill. Keep the old fallbacks, for example `|| pwd`.
- A `${NAME}` that is only part of a shell example is not a system value. Keep it as text.
- The script gets system values, for example the session id, as arguments.
- The script finds its own folder with `import.meta.dirname`.
- Move each old ```` ```! ```` block and each shell command of many lines into the script. Keep the same behavior.
- Keep the old steps in the script as a block of comment lines.
- Print each path in the same unresolved shape as the `allowed-tools` pattern. For example, keep `/../../` in the path.
- Keep helper files and workflow files where they are. Print their full paths.
- Use only Node modules, unless the old skill needs more.
- When the prose names `$ARGUMENTS` or `$0`, write "the text after ARGUMENTS" or "its first word". For `$1`, write "its second word": the count starts at `$0`. Claude Code adds the text after the body. Also say what to do when the text is absent.

## New SKILL.md

Keep the frontmatter. Add only one `allowed-tools` entry, for the block. Do not allow more commands. When there is no `allowed-tools` line, add the line with only this entry. Then tell the user which commands still ask for permission.

The body is only this block. The block passes only system values. It holds no heredoc and no `$ARGUMENTS`. The block passes only the system values that the script uses. When the script does not use `"${CLAUDE_SESSION_ID}"`, leave it out of the two examples.

For a skill in a plugin (a folder above it holds `.claude-plugin/plugin.json`):

~~~
```!
bun "${CLAUDE_PLUGIN_ROOT}/skills/<skill folder>/SkillBodyEmitter.ts" "${CLAUDE_SESSION_ID}"
```
~~~

The entry is `Bash(bun "${CLAUDE_PLUGIN_ROOT}/skills/<skill folder>/SkillBodyEmitter.ts" *)`.

For a skill outside a plugin:

~~~
```!
bun "${CLAUDE_SKILL_DIR}/SkillBodyEmitter.ts" "${CLAUDE_SESSION_ID}"
```
~~~

The entry is `Bash(bun "${CLAUDE_SKILL_DIR}/SkillBodyEmitter.ts" *)`.
