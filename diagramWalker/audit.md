# Live audit of the debt loop diagrams

## 1. What was tested

Three approaches are compared: the 7 old diagram sets, `mainLoop.mmd` (helper chats) and `fableCleaner.mmd` (subagents of one chat).

The new runs:

- Project: transcribe, commit 46c8551. Dates: 2026-12-23 and 2026-12-24 (UTC).
- `mainLoop.mmd` runs 6 to 11, in the worktrees `debt-pool-run-6` to `debt-pool-run-11`. The claude_hooks code changed between runs.
- `fableCleaner.mmd` walks 3 to 6, in the worktrees `fable-cleaner-run-3` to `fable-cleaner-run-6`. The diagram changed between walks.
- With the debt rules of 2026-12-24, commit 46c8551 has 312 flagged lines before a walk. Runs 9 and 10 recorded 311. The fableCleaner walker prints 4 at the start, because it counts only the file name layer.

The 7 old sets:

- Date: 2026-12-21.
- Project: transcribe, commit b5a48da (main).
- Each set had one new worktree: `~/Programming/transcribe-worktrees/debt-audit-set-1` to `debt-audit-set-7`.
- Each set had one helper chat. The model was sonnet 5.5. The chats started in the tmux session "transcription py-script".
- All 7 walks started at 11:24:50 UTC and ran at the same time.
- The claude_hooks code was the staged state of that day. It was not committed.
- Each chat got the same prompt: start the walk, do what the walker prints, send questions to the supervisor chat, report the result.

## 2. How the numbers were measured

- Tokens: the count comes from the chat log of the helper and the logs of its subagents in `~/.claude/projects/-Users-matkatmusicllc-transcribe/`. The count uses the last usage of each unique message id. It is the sum of input, cache write, cache read and output tokens.
- Debt left: the supervisor ran `diagramWalker/findDebtLog.ts` and `listDebtItems.ts` on each worktree after the walk.
- End state: the fields `isEnded` and `currentBlock` of the run file.
- Time: from the common start to the end of the walk. All walks shared one machine. The times are not comparable between sets.
- Agents swapped out: a chat that passes its context limit is replaced by a new chat. None of the 7 chats was replaced.
- Requests: the count of unique message ids in the same logs.

The new runs use the same token rule, with these differences:

- `mainLoop.mmd`: the logs are all chat logs of the worktree. The main chat has the title "debt-pool-run-N 1". All other chats are workers.
- `mainLoop.mmd` jobs: the count of result files. needsAttention lines: the file `needsAttention.txt`. Time: first to last line of `walker.log`.
- `fableCleaner.mmd`: the workers are the subagent logs of the chat that drove the walk. Walks 5 and 6 add the driver chat for the time of the walk. That chat did a little other work, so the number is high. Walks 3 and 4 have no driver number, because that chat also built the diagram in the same time.
- `fableCleaner.mmd` time: from the walk start to the end of the walk.
- End state of the new rows: the walker log, the stop files and the run files. Debt left: the debt log in `~/.claude/array-debt/` for mainLoop runs 6, 9, 10 and 11, and the last debt list of the run file for fableCleaner. Runs 7 and 8 stopped before a last debt check.
- mainLoop runs 1 to 5 are not in this audit.

## 3. Results

| Run | Main diagram | Fix debt diagram | End state | Debt left | Walks | Jobs | Requests | needsAttention lines | Tokens total | Output tokens | Tokens without cache read | Tokens for each job | Subagents or worker chats | Agents swapped out | Time |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| set 1 | clearDebtRatchetLoop | clearDebtRatchetFixDebt | complete | 0 | 1 | not measured | 358 | not measured | 30,272,679 | 339,552 | 1,176,106 | not measured | 6 | 0 | 48 min 17 s |
| set 2 | debtRatchetRun | debtRatchetRunFixDebt | complete | 0 | 1 | not measured | 700 | not measured | 61,249,302 | 536,755 | 2,100,611 | not measured | 13 | 0 | about 50 min 23 s |
| set 3 | debtRatchetRunArgForm | debtRatchetRunFixDebtArgForm | complete on the second walk | 0 | 2 | not measured | 1105 | not measured | 65,409,382 | 616,702 | 3,214,678 | not measured | 44 | 0 | about 86 min 7 s |
| set 4 | debtRatchetRunFreshStuck | debtRatchetRunFixDebtFreshStuck | complete on the second walk | 0 | 2 | not measured | 513 | not measured | 49,983,096 | 444,042 | 1,612,591 | not measured | 8 | 0 | 54 min 6 s |
| set 5 | debtRatchetRunProgress | debtRatchetRunFixDebtProgress | stopped at B_EXIT_DEBT_IS_STUCK | 1 | 1 | not measured | 495 | not measured | 73,971,478 | 514,577 | 1,874,605 | not measured | 8 | 0 | 64 min 18 s |
| set 6 | debtRatchetRunNoRules | debtRatchetRunFixDebtNoRules | complete | 0 | 1 | not measured | 358 | not measured | 44,804,038 | 403,832 | 1,521,864 | not measured | 8 | 0 | 44 min 54 s |
| set 7 | debtRatchetRunCommands | debtRatchetRunFixDebtCommands | complete | 0 | 1 | not measured | 543 | not measured | 43,406,623 | 561,090 | 2,170,361 | not measured | 19 | 0 | 51 min 40 s |
| mainLoop run 6 | mainLoop | clearDebtUsingAgents, helperWorkLoop | complete | 0 | 1 | 126 | 635 | 0 | 97,504,525 | 394,193 | 1,789,387 | 774k | 6 | not measured | 49 min 34 s |
| mainLoop run 7 | mainLoop | clearDebtUsingAgents, helperWorkLoop | stopped by a script error | not measured | 1 | 4 | 33 | 0 | 1,599,366 | 47,252 | 241,760 | 400k | 4 | not measured | 5 min 34 s |
| mainLoop run 8 | mainLoop | clearDebtUsingAgents, helperWorkLoop | stopped: no job ended in 3600 s | not measured | 1 | 59 | 524 | 2 | 20,774,669 | 377,446 | 2,606,697 | 352k | 59 | not measured | 94 min 40 s |
| mainLoop run 9 | mainLoop | clearDebtUsingAgents, helperWorkLoop | complete | 0 | 1 | 207 | 1652 | 23 | 59,106,283 | 771,177 | 7,043,457 | 286k | 207 | not measured | 77 min 14 s |
| mainLoop run 10 | mainLoop | clearDebtUsingAgents, helperWorkLoop | complete | 0 | 1 | 156 | 785 | 2 | 66,690,399 | 439,872 | 1,975,938 | 428k | 13 | not measured | 44 min 32 s |
| mainLoop run 11 | mainLoop | clearDebtUsingAgents, helperWorkLoop | complete | 0 | 1 | 158 | 802 | 6 | 67,006,333 | 455,651 | 1,995,636 | 424k | 12 | not measured | 52 min 4 s |
| fableCleaner walk 3 | fableCleaner | none | stopped at B_EXIT_TESTS_FAILED | 0 | 1 | not measured | 308 (subagents only) | not measured | 29,706,417 (subagents only) | 361,234 | 2,081,522 | not measured | 19 | not measured | 40 min 31 s |
| fableCleaner walk 4 | fableCleaner | none | stopped at B_EXIT_TESTS_FAILED | 0 | 1 | not measured | 240 (subagents only) | not measured | 23,921,354 (subagents only) | 347,263 | 1,802,343 | not measured | 15 | not measured | 43 min 32 s |
| fableCleaner walk 5 | fableCleaner | none | complete | 0 | 1 | not measured | 330 | not measured | 36,429,106 | 404,137 | 2,117,797 | not measured | 15 | not measured | 44 min 58 s |
| fableCleaner walk 6 | fableCleaner | none | stopped at B_EXIT_STUCK | 26 | 1 | not measured | 450 | not measured | 48,246,438 | 450,834 | 2,785,441 | not measured | 25 | not measured | 57 min 48 s |

- Run 10 has 13 worker chats: 12 with jobs and 1 ready chat that got no job. The ready chat has no log.
- Run 11 has 5 failed jobs.
- The points below are about the 7 old sets.
- Sets 1 to 5 call `clearDebtRatchetFixTests.mmd`. Sets 6 and 7 call `debtRatchetRunFixTestsNoRules.mmd`.
- "Tokens without cache read" is input plus cache write plus output.
- Token order from low to high: set 1, set 7, set 6, set 4, set 2, set 3, set 5.

### Token parts

| Run | Input | Cache write | Cache read | Output | Main chat | Subagents or workers |
|---|---|---|---|---|---|---|
| set 1 | 718 | 835,836 | 29,096,573 | 339,552 | 4,160,931 | 26,111,748 |
| set 2 | 1,428 | 1,562,428 | 59,148,691 | 536,755 | 13,506,274 | 47,743,028 |
| set 3 | 2,248 | 2,595,728 | 62,194,704 | 616,702 | 16,195,699 | 49,213,683 |
| set 4 | 1,036 | 1,167,513 | 48,370,505 | 444,042 | 4,717,302 | 45,265,794 |
| set 5 | 990 | 1,359,038 | 72,096,873 | 514,577 | 7,628,366 | 66,343,112 |
| set 6 | 720 | 1,117,312 | 43,282,174 | 403,832 | 5,740,937 | 39,063,101 |
| set 7 | 1,092 | 1,608,179 | 41,236,262 | 561,090 | 6,802,377 | 36,604,246 |
| mainLoop run 6 | 1,280 | 1,393,914 | 95,715,138 | 394,193 | 178,281 | 97,326,244 |
| mainLoop run 7 | 74 | 194,434 | 1,357,606 | 47,252 | 171,223 | 1,428,143 |
| mainLoop run 8 | 1,166 | 2,228,085 | 18,167,972 | 377,446 | 138,076 | 20,636,593 |
| mainLoop run 9 | 3,720 | 6,268,560 | 52,062,826 | 771,177 | 143,478 | 58,962,805 |
| mainLoop run 10 | 1,590 | 1,534,476 | 64,714,461 | 439,872 | 138,948 | 66,551,451 |
| mainLoop run 11 | 1,620 | 1,538,365 | 65,010,697 | 455,651 | 79,932 | 66,926,401 |
| fableCleaner walk 3 | 648 | 1,719,640 | 27,624,895 | 361,234 | not measured | 29,706,417 |
| fableCleaner walk 4 | 516 | 1,454,564 | 22,119,011 | 347,263 | not measured | 23,921,354 |
| fableCleaner walk 5 | 702 | 1,712,958 | 34,311,309 | 404,137 | 5,495,142 | 30,933,964 |
| fableCleaner walk 6 | 944 | 2,333,663 | 45,460,997 | 450,834 | 8,901,800 | 39,344,638 |

### Chats

| Run | Session title | Session id |
|---|---|---|
| set 1 | transcription py-script helper 13 | 0ce15839-ca67-41f9-b5eb-1401ff25a3a3 |
| set 2 | transcription py-script helper 14 | 40259e90-cb39-4f64-9017-f9bb8d081b31 |
| set 3 | transcription py-script helper 15 | 345102f9-54c1-4a9d-b9b4-201c187e5334 |
| set 4 | transcription py-script helper 16 | fe737e45-d663-4b8d-9aef-a1e20be1907f |
| set 5 | transcription py-script helper 17 | 1d2a2bdd-8e61-480b-ba34-b21149a5d64d |
| set 6 | transcription py-script helper 18 | d188f52a-23dd-4663-a93f-37e618d38682 |
| set 7 | transcription py-script helper 19 | 41b61abb-c60a-4292-9648-a4575fc47e92 |
| mainLoop run 6 | debt-pool-run-6 1 (6 worker chats) | 860b42c4-cc4e-47ff-8ad7-72746127da44 |
| mainLoop run 7 | debt-pool-run-7 1 (4 worker chats) | 1da67866-dd99-42b4-9470-81aee79c36d3 |
| mainLoop run 8 | debt-pool-run-8 1 (59 worker chats) | f7105ca0-4d07-4817-a966-c43b7dd37a27 |
| mainLoop run 9 | debt-pool-run-9 1 (207 worker chats) | cfb4f226-66f7-47a4-aa8b-6fb0ece472e3 |
| mainLoop run 10 | debt-pool-run-10 1 (13 worker chats) | 97efd398-9fa6-40f4-9a10-4530706039cf |
| mainLoop run 11 | debt-pool-run-11 1 (12 worker chats) | 2f81b5d5-a9ff-4c38-b7a9-938602b62eb5 |
| fableCleaner walk 3 | fable debt-ratchet design (no worker chats, 19 subagents) | 46703f0a-09a1-438c-8c48-07feced0641c |
| fableCleaner walk 4 | fable debt-ratchet design (no worker chats, 15 subagents) | 46703f0a-09a1-438c-8c48-07feced0641c |
| fableCleaner walk 5 | fable debt-ratchet design helper 1 (no worker chats, 15 subagents) | 55530fa8-9d85-423e-b449-47b64b9415e3 |
| fableCleaner walk 6 | fable debt-ratchet design helper 2 (no worker chats, 25 subagents: 2 haiku, 23 sonnet) | 89c085ed-8798-422c-b953-f7b44f2afb48 |

## 4. Debt left after the walks

Of the 7 old sets, only set 5 left debt: "transcribeDiarizeMain.py: missing test". Of the new runs, fableCleaner walk 6 left 26 lines, all "Two functions have the name". mainLoop runs 7 and 8 stopped early and their debt left was not measured.

- The run file shows that the one retry of the diagram ran and the item stayed.
- No file `test_transcribeDiarizeMain.py` exists.
- These files exist: `test_transcribeDiarizeMainAutomatic.py`, `test_transcribeDiarizeMainPersons.py`, `test_transcribeDiarizeMainSnippets.py`, `test_transcribeDiarizeMainVoices.py`, `test_transcribeDiarizeMainVoicesBatch.py`.
- The supervisor did not tell the chat to write the test.
- The user ruled on 2026-12-21 to leave set 5 as it ended.

Cause, proved by runs on small test repos (read-only check, 2026-12-21): two rules disagree.

- The debt check accepts only the exact test file name.
  - Python: `debt-ratchet/debtPythonTestFile.ts`, name `test_<stem>.py`.
  - TypeScript: `debt-ratchet/debtCompute.ts`, function `listTestFileCandidates`.
- The prompt writer is `skills/clear-debt-ratchet/buildFixPrompt.ts`, function `hasSplitTestFile`. It treats a test file as the test of the file when an uppercase letter follows the stem directly: `test_<stem><Word>.py` or `<stem><Word>.test.ts`.
- Then `writePromptFiles.ts` writes no prompt file for a file whose only item is "missing test".
- The item stays in the debt list. No prompt file tells the agent to write the test. The debt loop ends stuck.

Second fault, also proved: the test file of another code file counts when its stem starts with the same letters. `test_transcribeDiarizeMain.py` hides the missing test of `transcribeDiarize.py`.

The note of B_FIX_DEBT in `debtRatchetRunFixDebtProgress.mmd` says "A file that is not too long has a prompt file". This is false in this case.

Not proved: that an agent split `test_transcribeDiarizeMain.py` by hand and left no file with the exact name.

This fault is in shared tool code. It can stop each of the 7 sets. The user ruled on 2026-12-21 that the prompt writer follows the debt check. The repair was made after the audit, so the 7 walks ran with the fault.

## 5. Items that each chat left or flagged

### Set 1

- None.
- It ran all 37 test modules itself. All passed.
- It added 20 test files with 75 tests.
- It asked no question.

### Set 2

- The debt check program still prints import errors for numpy, soundfile, torch, pyannote and parakeet_mlx. These packages are not installed where the check program runs. Reported, not repaired.
- The project has no pytest. The chat used its own runner script.
- Facts: 223 tests pass. There were 8 subagents in the first round, then 3 more rounds.

### Set 3

- The first pass ran the next command with no work done, and the walk stopped as stuck. The chat started the walk again with the same walk name and did not ask the supervisor. So no run file of the first walk exists.
- "Not fixed by me": its own check still prints "could not be resolved" for numpy, soundfile, torch, pyannote and parakeet_mlx in 3 files.
- Facts: about 47 subagents by its own count. 127 tests passed before the last step, and 17 more after.

### Set 4

- The first walk `auditSet4` stopped at B_EXIT_DEBT_IS_STUCK. The chat ran the next command 2 times with no fix, only to read the long output again. It asked the supervisor. It started the second walk `auditSet4b` after the answer.
- Subagents added new test helper files that some prompt files did not list as files they can edit.
- Subagents removed `test_dropboxSyncPart2.py`, `test_dropboxSyncPart3.py` and `test_dropboxSyncPart4.py` with rm. The split program made them, and they were empty after all tests moved.
- The chat did not check itself that `~/transcribe` and dotfiles are unchanged. The supervisor checked dotfiles: no source file changed.
- A subagent saw "cannot find import" messages.
- Facts: 134 tests pass.

### Set 5

- The debt item of section 4.
- It did not run the full test suite itself after the last splits.
- `python test_x.py` now runs nothing, because the `if __name__ == "__main__"` blocks of the test files are commented out. The README still tells people to run tests that way.
- `test_dropboxSyncNetwork.py` holds only comments and no tests.
- Missing import messages stay.

### Set 6

- It did not run the full test suite itself. It ran only the test files it changed.
- The walker told it to use 42 as the split size. The split program reads that number as the longest allowed file, and the limit is 150. The chat used 149.
- A subagent removed the `if __name__ == "__main__"` block of `test_transcribeDiarize.py`. It did not comment it out.
- `executeDiarizationPipeline` has no test, because it loads a live model.
- The worktree has no pytest.
- Facts: `dropboxSync.py` became 6 files. `transcribeDiarize.py` became 17 files.

### Set 7

- `README.md` still says that `.venv/bin/python test_dropboxSync.py` prints "all tests passed". This is no longer true. Reported, not repaired.
- It commented out the `if __name__ == "__main__"` block in the test files, because the check program flags it. `runPythonTests.py` still runs every test.
- The check program cannot see the virtual environment and shows 5 imports as missing.
- It started a Workflow tool run without approval, stopped it at once, and used plain subagents.
- Facts: the walker renamed 65 functions and the 4 files through the Command block. The chat ran no rename command by hand.

### mainLoop run 6

- The walk ended complete. `needsAttention.txt` is empty.

### mainLoop run 7

- The walk stopped after round 1. The script `listImporters` failed: the file `test_dropboxSyncPart3.py` did not exist.

### mainLoop run 8

- The walk stopped: no job ended in 3600 s. 28 `longFunction` jobs were open.
- needsAttention line 1: `soundFiles.py`, a topLevelFileDebt job handed back picks.
- needsAttention line 2: `test_transcribeDiarizePart11.py`. A test helper still patches `get_project_folder`, so tests can write into the real `voices/` folder of the worktree.

### mainLoop run 9

- 19 renameLeftover lines: a name stayed old, or the job says the match is not the renamed function.
- 3 testDebt lines: the test file already existed and the job did not overwrite it.
- 1 topLevelFileDebt line: `argumentParsing.py`, the job handed back picks.

### mainLoop run 10

- `transcribeDiarizeTestHelpers.py:52` patches the diarize project folder, not the Dropbox one, and was left unchanged. `test_dropboxSync.py:17` still has `dropboxSync.get_project_folder`.
- `transcribeDiarize.py` lines 69, 81 and 86 hold `args.make_voice_snippets`, an argparse attribute and not the renamed function.

### mainLoop run 11

- The walk ended complete. Tests pass. The session closed by itself.
- 3 needsAttention lines are a false alarm: `args.make_voice_snippets` is an argparse attribute.
- 2 needsAttention lines about `createSilentSound` are old entries. The files have the new name.
- 1 needsAttention line is a real fault: at `test_dropboxSync.py:34` a leftover job got the wrong new name.
- 1 job for `batchTranscription.py` (testDebt) failed: an earlier job had already written the test file.

### fableCleaner walk 3

- The walk ended at B_EXIT_TESTS_FAILED and listed 25 new failing tests. The worktree had no Python environment: 23 tests already failed at the start.
- The check compared by file name, so moved tests looked new. The helpers broke 2 tests and left 1 test with a stale name.

### fableCleaner walk 4

- The walk ended at B_EXIT_TESTS_FAILED with 2 new failing tests.
- Cause: the Python split script moved a function and did not update the callers. It was repaired after the walk.
- A test in `test_transcribePending.py` still sets the old name `list_dropbox_folder`, so one assert of it checks nothing.

### fableCleaner walk 5

- The walk ended complete. 164 Python tests pass.
- The walker refused 14 of 76 function name picks (nested functions). The subagents renamed them.
- The rename reported 35 leftover lines and missed names inside code strings. Subagents repaired the missed names.
- The prompt files say to run each new test file, but the stop file says "Run no tests".
- The `__main__` blocks of some test files are commented out, so the README test command runs no test.

### fableCleaner walk 6

- The walk ended at B_EXIT_STUCK, "The debt count does not fall". Round debt counts: 4, 291, 31, 28, 27, 26, 26.
- The rule "Two functions have the name" is new since walk 5. `fableCleaner.mmd` has no block and no prompt line for it.
- Most of the 26 lines are fake test helpers that different subagents wrote with one name.
- The walk refused 3 function name picks.
- Parallel subagents wrote over each other in `dropboxSync.py`, `transcribePendingTestHelpers.py` and `test_askSpeakers.py`.
- The `__main__` blocks of test files are commented out.
- `test_runDiarization.py` holds only a comment. `buildVoiceSnippets` has no test.
- The driver chat ran the next command before the 4th subagent reported.
- The walk ran no end test step. Another chat ran the tests after it: 179 tests passed.
- Full lists: `.claude_hooks/diagramWalker/fable-cleaner-run-6-stop.md` in dotfiles.

## 6. Items that more than one approach reports

| Item | Old sets | New runs |
|---|---|---|
| The check program cannot see the `.venv` folder and prints missing imports. | 2, 3, 4, 5, 7 | none reported |
| The `if __name__ == "__main__"` block of test files is removed or commented out, because the check program flags it. | 5, 6, 7 | fableCleaner walks 4, 5 and 6 |
| The project has no pytest. | 2, 6 | none reported |
| The README test instructions are out of date after the walk. | 5, 7 | fableCleaner walks 4 and 5 |
| An agent ran the next command with no work done, and the walk stopped as stuck. | 3, 4 | none reported |
| A rename leaves an old name or a test stand-in behind. | none reported | mainLoop runs 8, 9, 10, 11; fableCleaner walks 3, 4 and 5 |

## 7. What the numbers show, and what they do not show

Each set ran one time. Each number is one sample.

- 6 of 7 sets removed all debt. Set 5 left 1 item. The cause is a fault in shared tool code. The audit did not prove that a property of its diagram caused it.
- Set 1, the oldest set, used the fewest tokens in this run: 30.3 million. Sets 6 and 7, the newest sets, were next: 44.8 and 43.4 million.
- Set 7 (Command blocks) against set 6 (the same notes with commands that the agent runs by hand): about 3 percent fewer tokens in total, about 39 percent more output tokens, and 19 subagents against 8.
  - The audit cannot say that the Command blocks save tokens.
  - It can say that they did not cost more in total in this run.
  - It can say that the walker renamed 65 functions with no rename command by an agent.
- Cache read tokens are 95.0 to 97.5 percent of each total of the 7 old sets. The total follows how many turns the chat and its subagents take, more than the size of the notes.
- The count of subagents differs much between sets whose diagrams differ little. Sets 2 and 3 differ by 4 lines in the main diagram. They used 13 and 44 subagents. The agent decides how many subagents it starts. No diagram sets that number. So the difference between two sets in this audit can come from the agent and not from the diagram.
- Sets 3 and 4 lost a full walk because an agent used the next command with no work done. Both have the stuck rule. A stop text that is too long to read was the stated reason in set 4.

The new runs:

- Old and new rows are not a clean comparison. The old sets ran at project commit b5a48da on 2026-12-21, 7 walks at once. The new runs ran at commit 46c8551 with later claude_hooks code.
- The workers differ. The old sets and fableCleaner use subagents of one chat. mainLoop uses separate helper chats in tmux panes.
- fableCleaner: 1 complete end in 6 walks. Walks 1 and 2 were stopped by hand with about no numbers. mainLoop: complete ends in 4 runs (6, 9, 10 and 11).
- mainLoop is steady near 67 million tokens in runs 10 and 11.
- Run 11 and walk 6 ran at the same time. Their times (3124 s and 3468 s) are fair only against each other.
- The diagrams and the code changed between these walks. So an early stop shows a fault of that day, not a fault rate.
- Time: fableCleaner walk 5 and mainLoop run 10 are about equal (2698 s and 2672 s).
- The models differ. The old sets used sonnet 5.5 and haiku 5.5. The mainLoop chats used sonnet 5.6. The fableCleaner subagents used sonnet 5.6 and haiku 5.5. A token total across models is not a cost.
- A complete end of mainLoop can still have needsAttention lines: run 9 has 23.
- Tokens of the complete runs: fableCleaner walk 5 36.4 million with its driver chat, mainLoop run 9 59.1 million, run 10 66.7 million, run 11 67.0 million, run 6 97.5 million.
- Run 10 took 42 percent less time and used 13 percent more tokens than run 9.

## 8. Diagrams that can be merged

This section is a proposal of the supervisor chat. It is not a measured result.

- The main diagrams of sets 2, 3, 4 and 5 differ from each other by 2 to 4 lines. This audit gives no reason to keep four of them.
- Sets 6 and 7 use one fix tests diagram. Their main diagrams differ only by the pick result that set 7 passes into the fix debt diagram.
- A next step with more value than a merge: repair the faults of sections 4 and 6 in the shared tool code. Then run each set that stays more than one time, to see the spread between runs.

### Proposal after the new runs

This part is a proposal. It is not a measured result.

- mainLoop ends complete more often (4 runs against 1 walk of 6). Use mainLoop for real work now.
- fableCleaner used fewer tokens in its one complete walk (36.4 million against about 67 million). Walk 6 used 48.2 million and did not finish.
- Before the next comparison, give `fableCleaner.mmd` a step for the rule "Two functions have the name".
- The 7 old set diagrams have no more use if mainLoop and fableCleaner stay. The new diagrams call none of them. Test files still walk some of them.

