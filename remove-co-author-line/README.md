# remove-co-author-line

A `PreToolUse` hook for the `Bash` tool. It blocks a git message command that holds a `Co-Authored-By:` line.

- The git message commands are `commit`, `commit-tree`, `merge`, `tag`, `cherry-pick`, `revert` and `notes`.
- The hook answers `deny` with this reason: "Remove the Co-Authored-By line from the commit message, then commit again."
- The hook does not change the command.
- The hook finds `Co-Authored-By:` in any place in the command.
- The hook ignores letter case.
- The hook reads the files that `-F`, `--file`, `-t` and `--template` name. Only `git commit` has `-t` and `--template`.
- A command that names a message file must hold one command only. If it holds more, the hook answers `deny`. For example, `cd x && git commit -F f` is denied. Use `git -C <folder> commit -F <file>`.
- `-F -` reads no file, so this rule does not apply to it.
- `-C` is the only folder change that the hook follows.
- The hook answers `deny` when a named file does not exist, or when it cannot work out the path. Write the message file first. Then commit in a separate command with a plain path.
- The hook cannot work out `~` or `$VAR` in a path.
- The hook fails with an error when a named file exists but cannot be read.
- The hook does not read old commits.

The hook is on by default. To turn it off, set `"removeCoAuthorLine": { "PreToolUse": false }` in your settings file.
