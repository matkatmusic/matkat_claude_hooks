# Live audit of the 7 debt loop diagram sets

## 1. What was tested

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

## 3. Results

| Set | Main diagram | Fix debt diagram | End state | Debt left | Walks | Tokens total | Output tokens | Tokens without cache read | Subagents | Agents swapped out | Time |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | clearDebtRatchetLoop | clearDebtRatchetFixDebt | complete | 0 | 1 | 30,272,679 | 339,552 | 1,176,106 | 6 | 0 | 48 min 17 s |
| 2 | debtRatchetRun | debtRatchetRunFixDebt | complete | 0 | 1 | 61,249,302 | 536,755 | 2,100,611 | 13 | 0 | about 50 min 23 s |
| 3 | debtRatchetRunArgForm | debtRatchetRunFixDebtArgForm | complete on the second walk | 0 | 2 | 65,409,382 | 616,702 | 3,214,678 | 44 | 0 | about 86 min 7 s |
| 4 | debtRatchetRunFreshStuck | debtRatchetRunFixDebtFreshStuck | complete on the second walk | 0 | 2 | 49,983,096 | 444,042 | 1,612,591 | 8 | 0 | 54 min 6 s |
| 5 | debtRatchetRunProgress | debtRatchetRunFixDebtProgress | stopped at B_EXIT_DEBT_IS_STUCK | 1 | 1 | 73,971,478 | 514,577 | 1,874,605 | 8 | 0 | 64 min 18 s |
| 6 | debtRatchetRunNoRules | debtRatchetRunFixDebtNoRules | complete | 0 | 1 | 44,804,038 | 403,832 | 1,521,864 | 8 | 0 | 44 min 54 s |
| 7 | debtRatchetRunCommands | debtRatchetRunFixDebtCommands | complete | 0 | 1 | 43,406,623 | 561,090 | 2,170,361 | 19 | 0 | 51 min 40 s |

- Sets 1 to 5 call `clearDebtRatchetFixTests.mmd`. Sets 6 and 7 call `debtRatchetRunFixTestsNoRules.mmd`.
- "Tokens without cache read" is input plus cache write plus output.
- Token order from low to high: set 1, set 7, set 6, set 4, set 2, set 3, set 5.

### Token parts

| Set | Input | Cache write | Cache read | Output | Main chat | Subagents |
|---|---|---|---|---|---|---|
| 1 | 718 | 835,836 | 29,096,573 | 339,552 | 4,160,931 | 26,111,748 |
| 2 | 1,428 | 1,562,428 | 59,148,691 | 536,755 | 13,506,274 | 47,743,028 |
| 3 | 2,248 | 2,595,728 | 62,194,704 | 616,702 | 16,195,699 | 49,213,683 |
| 4 | 1,036 | 1,167,513 | 48,370,505 | 444,042 | 4,717,302 | 45,265,794 |
| 5 | 990 | 1,359,038 | 72,096,873 | 514,577 | 7,628,366 | 66,343,112 |
| 6 | 720 | 1,117,312 | 43,282,174 | 403,832 | 5,740,937 | 39,063,101 |
| 7 | 1,092 | 1,608,179 | 41,236,262 | 561,090 | 6,802,377 | 36,604,246 |

### Chats

| Set | Session title | Session id |
|---|---|---|
| 1 | transcription py-script helper 13 | 0ce15839-ca67-41f9-b5eb-1401ff25a3a3 |
| 2 | transcription py-script helper 14 | 40259e90-cb39-4f64-9017-f9bb8d081b31 |
| 3 | transcription py-script helper 15 | 345102f9-54c1-4a9d-b9b4-201c187e5334 |
| 4 | transcription py-script helper 16 | fe737e45-d663-4b8d-9aef-a1e20be1907f |
| 5 | transcription py-script helper 17 | 1d2a2bdd-8e61-480b-ba34-b21149a5d64d |
| 6 | transcription py-script helper 18 | d188f52a-23dd-4663-a93f-37e618d38682 |
| 7 | transcription py-script helper 19 | 41b61abb-c60a-4292-9648-a4575fc47e92 |

## 4. Debt left after the walks

Only set 5 left debt: "transcribeDiarizeMain.py: missing test".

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

## 6. Items that more than one set reports

| Item | Sets |
|---|---|
| The check program cannot see the `.venv` folder and prints missing imports. | 2, 3, 4, 5, 7 |
| The `if __name__ == "__main__"` block of test files is removed or commented out, because the check program flags it. | 5, 6, 7 |
| The project has no pytest. | 2, 6 |
| The README test instructions are out of date after the walk. | 5, 7 |
| An agent ran the next command with no work done, and the walk stopped as stuck. | 3, 4 |

## 7. What the numbers show, and what they do not show

Each set ran one time. Each number is one sample.

- 6 of 7 sets removed all debt. Set 5 left 1 item. The cause is a fault in shared tool code. The audit did not prove that a property of its diagram caused it.
- Set 1, the oldest set, used the fewest tokens in this run: 30.3 million. Sets 6 and 7, the newest sets, were next: 44.8 and 43.4 million.
- Set 7 (Command blocks) against set 6 (the same notes with commands that the agent runs by hand): about 3 percent fewer tokens in total, about 39 percent more output tokens, and 19 subagents against 8.
  - The audit cannot say that the Command blocks save tokens.
  - It can say that they did not cost more in total in this run.
  - It can say that the walker renamed 65 functions with no rename command by an agent.
- Cache read tokens are 95.0 to 97.5 percent of each total. The total follows how many turns the chat and its subagents take, more than the size of the notes.
- The count of subagents differs much between sets whose diagrams differ little. Sets 2 and 3 differ by 4 lines in the main diagram. They used 13 and 44 subagents. The agent decides how many subagents it starts. No diagram sets that number. So the difference between two sets in this audit can come from the agent and not from the diagram.
- Sets 3 and 4 lost a full walk because an agent used the next command with no work done. Both have the stuck rule. A stop text that is too long to read was the stated reason in set 4.

## 8. Diagrams that can be merged

This section is a proposal of the supervisor chat. It is not a measured result.

- The main diagrams of sets 2, 3, 4 and 5 differ from each other by 2 to 4 lines. This audit gives no reason to keep four of them.
- Sets 6 and 7 use one fix tests diagram. Their main diagrams differ only by the pick result that set 7 passes into the fix debt diagram.
- A next step with more value than a merge: repair the faults of sections 4 and 6 in the shared tool code. Then run each set that stays more than one time, to see the spread between runs.
