# Diagram walker grammar (draft 2, no code yet)

A diagram walker is a script that walks a diagram. The agent gets one instruction at a time.
A diagram verifier is a program that checks a diagram before the walker uses it.
The samples are `sampleDiagram.mmd` and `sampleRenaming.mmd`. The commands `listDebt.ts`, `listFailingTests.ts` and `listBadNames.ts` in the samples do not exist yet.

## Block kinds

The class of a block is its kind. The first word of each note line is a keyword.

| Class | Job | Keywords in the note | Arrows out |
|---|---|---|---|
| `Enter` | The walk starts here. | `needs:` | 1 |
| `Command` | The walker runs a command. The agent does nothing. | `run:`, `saves:`, `limit:`, `forgets:` | 1 |
| `Agent-task` | The agent does work. | `do:`, `forgets:` | 1 |
| `Call` | The walker walks another diagram, then comes back. | `call:`, `passes:` | 1 |
| `Decision` | A question with choices. | `check:` or `ask:` | 1 for each choice |
| `Yes-path`, `No-path`, `None-fit-path` | One choice of a decision. | none | 1 |
| `Exit-complete` | The walk ends, and the work is done. | `result:`, `returns:` | 0 |
| `Exit-stopped` | The walk ends, and the work is not done. | `result:`, `returns:` | 0 |

A note line with no keyword continues the line before it.

## Keywords

- `needs: <saved value name>, ...`: only on the `Enter` block. The inputs of this diagram: the saved values that the diagram must get before its walk starts. See "How saved values go into a diagram".
- `run: <command>`: the command that the walker runs.  see `limit: <seconds>`.
- `saves: <saved value name>`: the name for the output of the command.
- `limit: <seconds>`: the walker stops the command after this time. Each `run:` needs a `limit:`.
- `forgets: <saved value name>, ...`: the walker removes these saved values, and the earlier lists that it remembers for them.
- `do: <prose instruction>`: the work of the agent. The diagram decides the order and the stop rules. The agent decides how to do the work. Write few, big `do:` blocks.
- `check: <check>`: the walker answers the question. See "Checks that the walker can answer".
- `ask: <question>`: the agent answers the question.
- `call: <diagram file>`: the diagram to walk. The path starts at the folder of this diagram.  see `passes: <saved value name>, ...` and `needs: <saved value name>, ...`.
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

## Checks that the walker can answer

- `check: <saved value name> is empty`: the saved value has no line. Example: `check: debtList is empty`.
- `check: <saved value name> was seen before`: at an earlier visit to this decision, the `<saved value name>`'s value had the same lines, in any order. Example: `check: debtList was seen before`.
- `check: visits to <decision> reach <visit limit>`: the visit limit is a whole number of 1 or more. The answer is Yes when the walk came to this decision that number of times. Example: `check: visits to Q_DEBT_LIST_EMPTY_CHECK reach 10`.
- `check: last call is complete`: the last called diagram ended at an `Exit-complete` block.

The choices of a `check:` decision are exactly `Yes` and `No`.
`was seen before` and `visits reach` are loop checks, because they can end a loop.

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

After a `Call` block, the walker saves the result text as `lastCallResult`, and each returned value under its own name.
A decision with `check: last call is complete` comes directly after each `Call` block.

## Rules of the diagram verifier

- The file passes `checkDiagram.ts` of the mermaid editor.
- There is exactly one `Enter` block. No arrow goes into it.
- There is at least one `Exit-complete` block. No arrow leaves an exit block.
- Each block can be assigned to only one class from the `Block Kinds` table.
- Each block's `note` field must have only the keywords specified in the `Block Kinds` for that block's assigned `class`.
- Each block has the number of arrows out that the `Block Kinds` table gives.
- A decision has two or more choices. 
- Choices that have the same `Q_` decision parent block must have unique text.
- No Orphaned blocks in the diagram: A route exists from `Enter` block to every other block in the diagram
- No dead-ends: A route exists from every block to an `Exit-stopped` or an `Exit-complete` block. 
- `Exit-stopped` and `Exit-complete` blocks are terminal and have no arrow (`-->`) out of them.
- Each loop goes through a loop check. The verifier takes all loop checks out of the diagram. Then no loop can be left.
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
- A `Command` block must appear after every `Agent-Task` block.  See `What the verifier cannot prove`. 
- The `Command` that runs after an `Agent-Task` block must throw if the output of the `Agent-Task` block does not match the executed command's expected input. 

## Warnings of the diagram verifier

A warning does not fail the diagram.

- Warn when: A loop has no `visits to <decision> reach` check. 
- Warn when: A loop's `was seen before` checks end that loop only when a list comes back.
- Warn when: A loop has a `was seen before` check for a saved value, and a block of the same loop forgets (drops) that saved value.

## What the verifier cannot prove

- The verifier cannot know if the agent tells the truth. Use a `Command` block after each `Agent-task` block to check the agent's work.
- The verifier cannot know if a `do:` instruction is clear.

## Walker commands

The agent runs both commands with its Bash tool. A person can also run them. No other program runs them.

- Start: `bun walkDiagram.ts start <diagram.mmd> <run.json> <saved value name>=<value> ...`
  - When: one time, to begin a walk.
  - It makes `run.json` and saves each `needs:` value.
  - It walks from the `Enter` block to the first block that needs the agent. Then it prints that block and stops.
- Next: `bun walkDiagram.ts next <run.json> <finished block> [choice] [reason=<text>]`
  - When: each time the agent finished the block that the walker printed last.
  - The walker prints the exact Next command at each stop. The agent copies it.
  - `<finished block>`: the name of the block that the agent just finished. It proves that the agent and the walker are at the same block.
  - `[choice]`: only after an `ask:` decision. The text of the choice that the agent picked. Example: `Yes`.
  - `[reason=<text>]`: only with the choice `None of these fit`.
  - It walks to the next block that needs the agent, prints that block and stops.
  - At an `Exit-complete` or `Exit-stopped` block, it prints the end of the walk and no Next command.

Example of one walk:

1. The agent runs Start. The walker prints the block `B_FIX_DEBT`, its instruction, and the Next command.
2. The agent fixes the debt. Then it runs `next <run.json> B_FIX_DEBT`.
3. The walker runs the commands and the checks that follow. It prints the question of `Q_FAULT_IN_CODE_CHECK` and its choices.
4. The agent runs `next <run.json> Q_FAULT_IN_CODE_CHECK Yes`.
5. This goes on until the walker prints an exit block.

`run.json` stores the state of the active walk of a diagram.  The following values are stored in it: 
- the path to the diagram file being walked. 
- the current block of the active walk. 
- the saved values.
- the earlier lists generated by the active walk.
- the open `call:` call to another diagram files (similar in concept to a 'call stack', where each diagram call is analogous to a subroutine call).  `call:` is `none`, if there is no active call to walk a separate diagram file. 


## walkDiagram.ts requirements:

The `walkDiagram` program does the following:
- executes the command in each `Command` block.
- loads and walks the diagram specified in each `Call` block.
- answers each `check:` decision programmatically. 
- stops at every block that needs the agent (`Agent-Task` blocks)
- prints the block name for the agent to read.
- prints the instructions for the agent to follow.
- prints the allowed choices for the agent to pick from when stopped at a Decision block.
- prints the exact next command for the agent to execute.
- writes the active state of the walk, at each step, to `run.json`, unless a condition in `How a walk` section is not met. 
- Reads the diagram file every time the `walkDiagram` program is invoked. 
- runs the diagram verifier whenever the diagram changes between invokations of the `walkDiagram` program, before walking the diagram.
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
- does not modify `run.json`. 

