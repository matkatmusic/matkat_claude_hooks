# Diagram walker grammar (draft 2, no code yet)

A diagram walker is a script that walks a diagram. The agent gets one instruction at a time.
A diagram verifier is a program that checks a diagram before the walker uses it.
The samples are `diagrams/sampleDiagram.mmd` and `diagrams/sampleRenaming.mmd`. The commands `findDebtLog.ts`, `listDebtItems.ts`, `listFailingTests.ts` and `listBadNames.ts` of the samples are in the folder above the `diagrams` folder: a `run:` line names them as `../findDebtLog.ts`. `listBadNames.ts` prints the lines of the debt report with the message `Function names need a verb`.

## Block kinds

The class of a block is its kind. The first word of each note line is a keyword.

| Class | Job | Keywords in the note | Arrows out |
|---|---|---|---|
| `Enter` | The walk starts here. | `needs:` | 1 |
| `Command` | The walker runs a command. The agent does nothing. | `run:`, `arg:`, `arg-off:`, `saves:`, `limit:`, `forgets:` | 1 |
| `Agent-task` | The agent does work. | `prompt:`, `saves:`, `forgets:` | 1 |
| `Call` | The walker walks another diagram, then comes back. | `call:`, `passes:` | 1 |
| `Decision` | A question with choices. | `check:` or `ask:` | 1 for each choice |
| `Yes-path`, `No-path`, `None-fit-path` | One choice of a decision. | none | 1 |
| `Exit-complete` | The walk ends, and the work is done. | `result:`, `returns:` | 0 |
| `Exit-stopped` | The walk ends, and the work is not done. | `result:`, `returns:` | 0 |

A note line with no keyword continues the line before it.

## Disabled blocks

The props line of a block can have these keys. They are not note keywords.

- `"enabled":false`: the block is disabled. Example: `{"blockId":"B_RERUN_FAILING","enabled":false,"note":"run: ..."}`.
- `"enabled":true`: the block is enabled. The editor writes it at each save. A block with no `enabled` key is enabled too.
- `"enabled"` accepts only `true` and `false`. Each other value (a text, a number, `null`) is a fault: the walker and the verifier throw.
- `"routeWhenDisabled":"<block name>"`: a text. It names one block that comes directly after the block. Only a disabled `Decision` has it, and it always has it.
- Allowed classes for `"enabled":false`: `Command`, `Agent-task`, `Call` and `Decision`.
- Refused classes for `"enabled":false`: `Enter`, `Yes-path`, `No-path`, `None-fit-path`, `Exit-complete` and `Exit-stopped`. `"enabled":true` on these classes has no effect.

What the walker does at a disabled block:

- It prints one line with the block name. For a `Decision`, the line also names the route.
- A `Command` or `Agent-task` block: it runs no command and does not stop for the agent. It saves an empty list under each `saves:` name. A `forgets:` line still applies. It walks to the one next block.
- A `Call` block: it opens no diagram. It saves an empty list under each `returns:` name of the called diagram. `lastCallEnd` is `complete` and `lastCallResult` is empty. It walks to the one next block.
- A `Decision` block: it does not run the `check:` and does not ask the `ask:` question. It walks to the block of `routeWhenDisabled`.
- A disabled `Decision` counts as a visit for `visits to <decision> reach <visit limit>`.

## Keywords

- `needs: <saved value name>, ...`: only on the `Enter` block. A name can have a default: `order=first`. The walk uses the default when the start command gives no value. The inputs of this diagram: the saved values that the diagram must get before its walk starts. See "How saved values go into a diagram".
- `run: <command>`: the command that the walker runs.  see `limit: <seconds>`. A `Command` block starts exactly one program with plain arguments. The first word is the runner: it holds only letters, digits and `. _ - /`. The second word is a source file that exists. A relative path starts at the folder of the diagram that holds the block. A full path starts with `/`. A word of the `run:` line after the source file is one argument. A `run:` line has none of these: `;` `&` `|` `<` `>` a backtick or `$(`. A `{saved value name}` is not allowed in the first two words.
- `arg: <text>`: one launch argument, after the words of the `run:` line. Write one `arg:` line for each argument. The walker passes the whole text as one argument: spaces stay, and there is no quote handling. Only the space after `arg:` and the end of the line are trimmed. A `{saved value name}` in the text is filled as in the `run:` line. A saved value with many lines gives one argument with line breaks. Each character is allowed, because the walker uses no shell. An `arg:` line with no text is a problem. A line with no keyword after an `arg:` line is a problem.
- `arg-off: <text>`: the walker and the check program ignore the line. The line is not a problem. A `{saved value name}` in the text does not count.
- `saves: <saved value name>` on a `Command` block: the name for the output of the command.
- `saves: <saved value name>, ...` on an `Agent-task` block: the values that the agent hands back as JSON when it finishes the block. See "Walker commands". The line is optional.
- `limit: <seconds>`: the walker stops the command after this time. Each `run:` needs a `limit:`.
- `forgets: <saved value name>, ...`: the walker removes these saved values, and the earlier lists that it remembers for them.
- `prompt: <file>`: the work of the agent. The agent gets the whole text of the file, with each `{saved value name}` filled in. The path rules are the rules of `call:`. The file must exist and hold text. The diagram decides the order and the stop rules. The agent decides how to do the work. Write few, big `Agent-task` blocks.
- A `do:` line is not allowed. Use a `prompt:` line.
- `check: <check>`: the walker answers the question. See "Checks that the walker can answer".
- `ask: <question>`: the agent answers the question.
- `call: <diagram file>`: the diagram to walk. A path that starts with `/` is a full path. A path that starts with `~/` is the home folder of the current user plus the rest of the path. Each other path starts at the folder of this diagram: subfolders and `../` work. Only `~/` at the start means the home folder.  see `passes: <saved value name>, ...` and `needs: <saved value name>, ...`.
- `passes: <saved value name>, ...`: only on a `Call` block. Similar to the parameter list of a function, describes the saved values of this diagram that the walker copies into the called diagram. See "How saved values go into a diagram".
- `result: <text>`: the report text of an `Exit-complete` or `Exit-stopped` block.
- `returns: <saved value name>, ...`: the saved values that an `Exit-complete` or `Exit-stopped` block hands back.

A saved value is the output of a command that a `saves:` line gave a name to, or a value that the starter gave for a `needs:` name.
`{saved value name}` puts that saved value in the text. Example: `{debtList}`.

## How saved values go into a diagram

A diagram is like a function. `needs:` is the list of its inputs. `passes:` is the list of values that a `Call` block passes in.

- The `Enter` block of each diagram names its inputs in `needs:`. Example: `needs: repoFolder`.
- A person or an agent can start a diagram with the Start command. Each input is then one `<saved value name>=<value>` argument. Example: `repoFolder=/path/to/repo`.
- A `Call` block of another diagram can start a diagram. Its `passes:` line names the saved values of the calling diagram that the walker copies. Example: `passes: repoFolder`.
- The walker matches the names: `passes: repoFolder` fills `needs: repoFolder`. The two diagrams use the same saved value name.
- The called diagram starts with only the copied values. It cannot read the other saved values of the calling diagram.
- A change to a saved value in the called diagram does not change the calling diagram. Only `returns:` hands values back.
- The walker makes some saved values itself: `noFitReason` after a `None of these fit` choice, and `lastCallEnd`, `lastCallResult` and each returned value after a `Call` block.

## Checks that the walker can answer

- `check: <saved value name> is empty`: the saved value has no line. Example: `check: debtList is empty`.
- `check: <saved value name> was seen before`: at an earlier visit to this decision, the `<saved value name>`'s value had the same lines, in any order. Example: `check: debtList was seen before`.
- `check: visits to <decision> reach <visit limit>`: the visit limit is a whole number of 1 or more. The answer is Yes when the walk came to the decision `<decision>` that number of times. `<decision>` is the name of a `Decision` block of this diagram. Example: `check: visits to Q_DEBT_LIST_EMPTY_CHECK reach 10`.
- `check: last 'call:' exited through its Exit-complete block`: the last called diagram ended at an `Exit-complete` block.

The choices of a `check:` decision are exactly `Yes` and `No`.
`was seen before` and `visits to <decision> reach <visit limit>` are loop checks, because they can end a loop.

## Questions for the agent

Each `ask:` decision has one choice block (a block with a `Q_CHOICE_` prefix in the diagram) with the text `None of these fit` and the class `None-fit-path`.
It leads to an `Exit-stopped` block. The agent gives a reason when walking this choice path. The walker saves the agent's reason as `noFitReason`.
This choice block hands the work back to the user when the diagram does not fit the real case.

## How a diagram ends

Each diagram ends in the same way, for a user and for a diagram that called it.
The walker hands back four things, as JSON:

1. The end kind: `complete` or `stopped`.
2. The name of the exit block.
3. The `result:` text.
4. The saved values of the `returns:` line.

After a `Call` block, the walker saves the end kind as `lastCallEnd`, the result text as `lastCallResult`, and each returned value under its own name.
A decision with `check: last 'call:' exited through its Exit-complete block` comes directly after each `Call` block.

## Rules of the diagram verifier

- The file passes `checkDiagram.ts` of the mermaid editor. Only the command-line program `verifyDiagram.ts` runs this check. The walker does not.
- There is exactly one `Enter` block. No arrow goes into it.
- There is at least one `Exit-complete` block. No arrow leaves an exit block.
- Each block can be assigned to only one class from the `Block Kinds` table.
- Each block's `note` field must have only the keywords specified in the `Block Kinds` for that block's assigned `class`.
- Each block has the number of arrows out that the `Block Kinds` table gives.
- Each `Command` block has a `run:` line.
- Each `Agent-task` block has a `prompt:` line. No block has a `do:` line.
- Each `Call` block has a `call:` line.
- Each `Exit-complete` and `Exit-stopped` block has a `result:` line.
- A decision has two or more choices. 
- Choices that have the same `Q_` decision parent block must have unique text.
- No Orphaned blocks in the diagram: A route exists from `Enter` block to every other block in the diagram
- No dead-ends: A route exists from every block to an `Exit-stopped` or an `Exit-complete` block. 
- `Exit-stopped` and `Exit-complete` blocks are terminal and have no arrow (`-->`) out of them.
- Each loop goes through a loop check. A loop check is a decision of that loop with a `was seen before` check, or a decision of that loop with a `visits to <decision> reach <visit limit>` check that names a decision of the same loop.
- Each `{saved value name}` has a value on every path that leads to it.
- Each saved value name in a check has a value on every path that leads to it
- Each `run:` has a `limit:` set.
- Each Decision with `ask:` in its 'note' must have an immediate `Q_CHOICE_` child node with class `None-fit-path` and text `None of these fit`. 
- Each block that has the class `None-fit-path` must route to an `Exit-stopped` block.
- All exit blocks of one diagram have the same names in `returns:`.
- The file of each `call:` must exist and pass the verifier.
- Each name in the `needs:` line of the called diagram is also in the `passes:` line of the `Call` block.
- Each name in the `passes:` line of a `Call` block is also in the `needs:` line of the called diagram.  Similar to how a linter ensures that a called function is given the correct number of, and order of, parameters. 
- Each name in a `passes:` line has a value on every path that leads to the `Call` block.
- No Recursive-Diagram loops: No diagram calls itself, directly or through other diagrams.
- A decision with `check: last 'call:' exited through its Exit-complete block` comes directly after each `Call` block.
- A `Command` block comes directly after each `Agent-task` block. See `What the verifier cannot prove`.
- Each name in the `saves:` line of an `Agent-task` block is a `{saved value name}` in the `run:` line or in an `arg:` line of the `Command` block directly after it.
- Each name in a `returns:` line has a value on every path that leads to its exit block.
- The `enabled` value is `true` or `false`.
- A block with `"enabled":false` has the class `Command`, `Agent-task`, `Call` or `Decision`.
- A `Decision` with `"enabled":false` has a `routeWhenDisabled`.
- A `routeWhenDisabled` names a block that comes directly after its `Decision`.
- A `routeWhenDisabled` is only on a `Decision` with `"enabled":false`. It is not on a `Decision` with `"enabled":true` or with no `enabled` key, a `Command`, an `Agent-task` or a `Call`.
- A `routeWhenDisabled` is a text.
- A name in the `saves:` line of a disabled block still has a value. A name in the `returns:` line of the called diagram of a disabled `Call` still has a value.
- The `run:` file of a disabled `Command` block is still checked.
- The file of a disabled `Call` block and its `passes:` names are still checked.
- The rules about routes follow only the `routeWhenDisabled` of a disabled `Decision`. They are: dead-ends, loops and saved values on every path.
- The rule about orphaned blocks follows every arrow of a disabled `Decision`. A block that only the side not taken reaches is not an orphan: the user can enable the `Decision` again.

## Warnings of the diagram verifier

A warning does not fail the diagram.

- Warn when: A loop has no `visits to <decision> reach` check and no `was seen before` check. 
- Warn when: A loop's `was seen before` checks end that loop only when a list comes back.
- Warn when: A loop has a `was seen before` check for a saved value, and a block of the same loop forgets (drops) that saved value.

## Output of `verifyDiagram.ts`

`bun verifyDiagram.ts <file.mmd>`

- A diagram with no problem: the program prints each warning as one line that starts with `Warning: `. Then it prints `OK <file>`. The exit code is 0.
- A diagram with problems: the program prints one line for each problem, with the block name first. The exit code is 1.
- A problem of a called diagram starts with the path of that file.
- The program does not need the `type` field of the mermaid editor. The footer JSON line of a `.mmd` file has `"type"` with the value `mermaid` or `diagramWalker`. A file with no `type` field is `mermaid`.

## What the verifier cannot prove

- The verifier cannot know if the agent tells the truth. Use a `Command` block after each `Agent-task` block to check the agent's work.
- The verifier cannot know if the instruction of a `prompt:` file is clear.

## Walker commands

The agent runs these commands with its Bash tool. A person can also run them. No other program runs them.

- Start: `bun walkDiagram.ts start <diagram.mmd> <name> <needs name>=<value> ...`
  - When: one time, to begin a walk.
  - `<name>`: the name of the walk. The run file is `<project root>/.claude_hooks/diagramWalker/<name>-run.json`.
  - `<project root>` is the project root of the folder where the walker runs: the super project folder inside a submodule. To walk another repo, start with `bun --cwd=<repo of the walk> walkDiagram.ts start ...`.
  - It makes the run file and saves each `needs:` value.
  - It adds the full path of the run file to `walkRunFiles` in the session state file `<CLAUDE_HOOKS_SESSION_STATE_DIR>/<session id>.json`. Each Start and Next command updates this list, and an ended or removed walk leaves it. The chat swap reads the list to find the active walks of a chat in any repo.
  - It walks from the `Enter` block to the first block that needs the agent. Then it writes the full stop text to the stop file `<project root>/.claude_hooks/diagramWalker/<name>-stop.md` and stops.
  - It prints only a short text: the block, the kind of stop, the path of the stop file, the passed disabled blocks, and the order to read the stop file with the Read tool, 200 lines at a time (give `offset` and `limit` in each read). The agent must read the whole stop file to get the instruction and the Next command.
  - The stop file starts with a line for each disabled block that the walk passed. Then it holds the stop text: the block, the instruction, and the exact Next command.
  - Each stop replaces the stop file of the walk. An error writes no stop file.
- Next: `bun walkDiagram.ts next <name> <finished block> [choice] [reason=<text>] [values=<JSON>]`
  - When: each time the agent finished the block that the walker printed last.
  - The walker prints the exact Next command at each stop. The agent copies it.
  - `<finished block>`: the name of the block that the agent just finished. It proves that the agent and the walker are at the same block.
  - `[choice]`: only after an `ask:` decision. The text of the choice that the agent picked. Example: `Yes`.
  - `[reason=<text>]`: only with the choice `None of these fit`.
  - `[values=<JSON>]`: only after an `Agent-task` block with a `saves:` line. One JSON object. Its keys are exactly the `saves:` names. Each value is one text or an array of texts. The walker throws when a key is missing, when a key is not a `saves:` name, or when a value has another type. The run file does not change then.
  - It walks to the next block that needs the agent, writes the stop file and prints the short text, as Start does.
  - At an `Exit-complete` or `Exit-stopped` block, the stop file holds the end of the walk and no Next command.
- Show: `bun walkDiagram.ts show <name>`
  - When: the agent lost the last stop, or a new chat takes over the walk.
  - It writes the current stop to the stop file again and prints the short text, in the same form as Start and Next. At an ended walk, it writes the end again. It does not know the disabled blocks that an earlier Start or Next passed, so the new stop file has none of those lines.
  - It runs no `Command` block, and it does not change the run file. The owner (`sessionId`) stays as it is.
  - It runs the same grammar and run-file checks as Next. It throws when the run file does not exist.

Example of one walk:

1. The agent runs Start. The walker prints the block `B_FIX_DEBT`, its instruction, and the Next command.
2. The agent fixes the debt. Then it runs `next <name> B_FIX_DEBT`.
3. The walker runs the commands and the checks that follow. It prints the question of `Q_FAULT_IN_CODE_CHECK` and its choices.
4. The agent runs `next <name> Q_FAULT_IN_CODE_CHECK Yes`.
5. This goes on until the walker prints an exit block.

## The format of the run file `<name>-run.json`

The run file holds one JSON array of `runState` objects. One `runState` object is the state of the walk of one diagram.

- The Start command writes an array with one `runState` object.
- The oldest `runState` object is first. The last `runState` object is the active walk. The walker changes only the last object, and the fields `sessionId` and `isEnded` of the first object.
- At a `Call` block, the walker adds a new `runState` object at the end, for the called diagram. Its saved values are the copies of the `passes:` values. The object of the calling diagram stays as it is, with the `Call` block as its current block.
- At an exit block of a called diagram, the walker removes the last object. Then it saves `lastCallEnd`, `lastCallResult` and each returned value in the object that is now last. Then it walks on from the `Call` block.
- At an exit block of the first diagram, the array keeps that one object, with the exit block as its current block. The walk is at its end.
- The array has no field for an open call. An object is in a call when it is not the last object.
- The walker writes the file complete each time: it writes a new file beside the run file, then renames it.

Each `runState` object has these fields:

| Field | Type | Content |
|---|---|---|
| `diagramPath` | text | The absolute path of the diagram file. |
| `currentBlock` | text | The name of the current block of this diagram. |
| `savedValues` | object | One entry for each saved value name. The value is an array of text lines. |
| `seenLists` | object | One entry for each decision with a `was seen before` check. The value is an array of the earlier lists. |
| `visitCounts` | object | One entry for each `Decision` block that the walk came to. The value is the count of visits. |
| `sessionId` | text | Only in the first object. The `CLAUDE_CODE_SESSION_ID` of the chat that ran the last Start or Next command. Each Start and each Next command writes it. |
| `isEnded` | true or false | Only in the first object. It is `true` when the walk is at an exit block of the first diagram. A Start command with the name of a run file that is not ended throws. A Start command with the name of an ended run file overwrites it. |

Example, during a call:

```json
[
    {
        "diagramPath": "/path/to/sampleDiagram.mmd",
        "currentBlock": "B_CALL_RENAMING",
        "savedValues": { "repoFolder": ["/path/to/repo"] },
        "seenLists": {},
        "visitCounts": {},
        "sessionId": "0dfecbb6-848b-4243-aa92-90106254a5d4",
        "isEnded": false
    },
    {
        "diagramPath": "/path/to/sampleRenaming.mmd",
        "currentBlock": "B_RENAME_BAD_NAMES",
        "savedValues": { "repoFolder": ["/path/to/repo"], "badNames": ["src/cart.ts:1: priceTotal"] },
        "seenLists": { "Q_BAD_NAMES_SEEN_CHECK": [["src/cart.ts:1: priceTotal"]] },
        "visitCounts": { "Q_BAD_NAMES_EMPTY_CHECK": 1, "Q_BAD_NAMES_SEEN_CHECK": 1 }
    }
]
```


## walkDiagram.ts requirements:

The `walkDiagram` program does the following:
- executes the command in each `Command` block.
- loads and walks the diagram specified in each `Call` block.
- answers each `check:` decision programmatically. 
- stops at every block that needs the agent (`Agent-task` blocks)
- prints the block name for the agent to read.
- prints the instructions for the agent to follow.
- prints the allowed choices for the agent to pick from when stopped at a Decision block.
- prints the exact next command for the agent to execute. The command starts with `bun --cwd=<project root>`, so it finds the run file from any shell folder.
- writes the active state of the walk, at each step, to the run file, unless a condition in `How a walk` section is not met. 
- Reads the diagram file every time the `walkDiagram` program is invoked. 
- runs the grammar rules of the diagram verifier at each command, for the diagram of each `runState` object of the run file. It does not run `checkDiagram.ts`.
- refuses a block name that is not found in the diagram being walked.
- refuses a block name that is not the current block when walking a path.
- refuses a Q_CHOICE_ block that is not in the list of choices for a specific Decision block.

## How a walk, or refusal to walk, through a diagram is decided:

when the following conditions are met, the `walkDiagram` program continues to walk a diagram, even if the diagram has changed between walks:
- the diagram verifier passes the diagram.  
- the current block still exists. 
- each saved value needed by the current block has a value. 

If any of the conditions are not met: 
- the `walkDiagram` program refuses to walk the diagram, 
- prints the reason 
- does not modify the run file. 

