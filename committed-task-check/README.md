# committed-task-check

It blocks the end of a reply when new git commits of this chat exist, and asks Claude to mark the finished tasks as completed.

Claude makes tasks and the work gets committed, but nobody marks the task completed. The shared task list then grows. This hook asks for the mark at the moment a commit appears.

## Install

Set this entry to `true` in `dispatcher/user-dispatch.json`. The default is in `dispatcher/dispatch.json`.

```json
{ "enablements": { "committed-task-check": { "Stop": true, "SessionEnd": true } } }
```

## How it works

When Claude stops, the hook lists the commits made since it last looked. It reads the repo at `cwd` and each of its submodules, on all branches. It keeps only the commits of this chat. If one is left and the shared task list has an open task, it blocks the stop. The reason asks: "Has any work that you, this Claude instance, committed been linked to a shared task list item? If that item is fully done, mark it completed with TaskUpdate." The list of kept commits (hash, title, changed files) goes into the file `<session state folder>/<session id>-committed-task-check.txt`, not into the chat. Each firing overwrites that file. The reason names the path of the file. The `SessionEnd` event removes the file. The hook does not list the tasks.

### Which commits are kept

A commit is kept when one of these is true. The hook reads the transcript of the chat and the transcripts of its subagents.

1. A `git commit` command of the chat printed its hash. Any word of 7 or more hex characters in the result counts, because `rtk` and `git commit -q` remove the `[branch hash]` line.
2. The commit changes a file that the chat changed with Edit, Write, or NotebookEdit.

The hook misses these commits:

- A commit that Bash, a script, or another tool changed the files for, when another chat or the user commits them.
- A commit of files that a helper chat or another chat changed for this chat.
- A commit of a file that the chat changed in a different git worktree.
- A commit made with `git merge`, `git revert`, `git cherry-pick`, or `git rebase`.
- A commit command whose result shows no hash.
- A commit that changes only a submodule link, when the chat changed files inside the submodule.

The hook can keep a commit of another chat in two cases. A `git commit` command also prints that hash, for example with `git log` after it. A command only holds the text `git commit`, for example `rg "git commit"`, and prints that hash.

## More details

### The problem it solves

Agents make tasks. The work is committed by the agent or by the user. The task stays open. Over time the shared list fills with finished work.

### The last look marker

The hook stores `lastCommitCheckSeconds` in the session state file. The file is in the folder named by `CLAUDE_HOOKS_SESSION_STATE_DIR` in `input.settings`, and is named for `session_id`. The value is a Unix time in whole seconds.

- With no marker, the hook uses the birth time of the `transcript_path` file. A commit made in the first turn is caught.
- The marker moves only when there are new commits. It moves to the next whole second, so a reported commit is not reported again.
- A stop with `stop_hook_active` set to true passes and does not move the marker.

### Roadmap

The `/task-roadmap` skill writes a roadmap file at `<repo top-level folder>/plans/<CLAUDE_CODE_TASK_LIST_ID>-roadmap.json`. When that file exists, the block reason also holds a ready command. Claude runs it after each TaskUpdate that marks a task completed:

```
bun markRoadmapTaskCompleted.ts <roadmap file> <task number>
```

The script sets `completed` on the element of that task to the current UTC time (`YYYY-MM-DDTHH:MM:SSZ`). It edits only that value on the element's line, so all other bytes stay the same. It prints one line. It changes nothing in these three cases, prints one line that says so, and exits with code 0:

1. The roadmap file does not exist.
2. No element has that task number.
3. The element already has a `completed` value.

When the roadmap file does not exist, the block reason has no roadmap command.

### Steps

1. The hook reads `cwd`, `session_id`, `transcript_path`, and `stop_hook_active` from the Stop payload.
2. If `stop_hook_active` is true, the hook prints nothing.
3. If `CLAUDE_TMUX_TEAM_JOB` is set and the job is not the Director or the TeamLeader, the hook prints nothing. See "Team chats".
4. If `CLAUDE_CODE_TASK_LIST_ID` is not set, the hook prints nothing.
5. If `cwd` is not in a git repo, the hook prints nothing.
6. The hook lists new commits in the repo and each submodule. If there are none, it prints nothing.
7. If there are no pending or in progress tasks, the hook prints nothing.
8. The hook keeps only the commits of this chat. If none is left, it prints nothing.
9. Otherwise the hook writes the list to the file of this chat. Then it prints a JSON object with `decision: "block"` and the `reason`.
10. The hook moves the marker after steps 7 to 9, so a failed file write loses no commit.

On the `SessionEnd` event, the hook removes the file of this chat and prints nothing. It does this for every chat, helper chats included.

### Team chats

A claude-tmux team chat has the environment variable `CLAUDE_TMUX_TEAM_JOB` set. A chat without it works as described above.

- A helper chat gets no commit check. The hook prints nothing.
- Only the TeamLeader and the Director get the check. The hook reads their job names from the `claude-tmux-team` section of `dispatcher/dispatch.json`.
- They get the same message as a chat outside a team.

### The settings values

The hook needs only `CLAUDE_HOOKS_SESSION_STATE_DIR`, from the `shared` entry in `dispatcher/dispatch.json`.

### Turn it on alone

Copy the block from `hooks.json` into your `settings.json`. Change `/path/to/claude_hooks` to the real folder on your computer. The hook needs `settings.CLAUDE_HOOKS_SESSION_STATE_DIR` in its input, so run it through the dispatcher.

Do not use both ways at the same time. The hook would run twice.

### Test

Run `node --test committed-task-check/*.test.ts` from the `claude_hooks` folder.
