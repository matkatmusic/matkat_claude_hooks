# block-npm-test

It blocks test commands in every folder, runs the tests in the background, and tells Claude where to read the result.

A test run can take a long time and can fill the context of Claude with a long log.

## Install

1. The four values have defaults in `dispatcher/dispatch.json`. To change one, set it in `dispatcher/user-dispatch.json`:

```json
{ "values": { "block-npm-test": { "CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_DIR": "/path/to/test-logs" } } }
```

2. Set this entry to `true` in `dispatcher/user-dispatch.json`:

```json
{ "enablements": { "block-npm-test": { "PreToolUse": true } } }
```

## How it works

The hook runs before every Bash command and every `ctx_execute` call, in every folder. It finds a test command and blocks it. If the command is safe, the hook runs the whole command as typed, from the folder of the chat, in a background script with a kill timer. The block message gives Claude a short monitor command. The monitor waits for the run to end and prints the exit code and the log path. If the command is not safe, the hook runs nothing.

## More details

### The problem it solves

A test run can take a long time. A Bash call that waits for it can hang the session or hit a time limit. A full test log can also fill the context of Claude with text it does not need.

### What it needs

The folder does not need a `package.json`.

### Safe commands

The background run gets no approval question. So the hook runs a command only if it is one single test command.

- `&&`, `||`, `;`, a new line, pipes, `&`, brackets, backticks, and redirects such as `2>&1` are not allowed. This is also true inside quotes.
- `cd folder && bun test` is not allowed. Give the folder to the runner: `bun --cwd=<folder> test` or `npm --prefix <folder> test`.
- The typed words must start the test. `bash -c "bun test"` and `eval` are not allowed.

The hook does not read `package.json`. A command such as `npm test` runs the `test` script, whatever that script holds.

`bun --cwd <folder> test`, with a space, runs the `test` script. `bun --cwd=<folder> test` runs the test runner of bun.

If a command is not safe, the hook blocks it, runs nothing, and says what to do.

### Test commands it knows

It knows these test commands: `npm test`, `npm t`, `yarn test`, `pnpm test`, `bun test`, `node --test`, `tsx --test`, `jest`, `vitest`, `mocha`, `pytest`, `python -m pytest`, and `make test`. It knows `run test` and `run test:*` for `npm`, `yarn`, `pnpm`, and `bun`. It knows these programs when `npx`, `bunx`, `exec`, `x`, or `dlx` starts them. Other script names, such as `npm run check`, are not test commands. It skips `npm run test:baseline`.

In `ctx_execute` code of a language that is not shell, a test command word blocks the call.

### Steps

1. The hook blocks test commands in every folder. A folder does not need a `package.json`.
2. `shared/blockNpmTestSplit.ts` cuts the Bash line into simple commands. `blockNpmTestFind.ts` finds the test commands.
3. `blockNpmTest.ts` decides if the command is safe: it must be one single test command.
4. The hook makes the log folder and removes old logs.
5. `blockNpmTestScripts.ts` builds a shell script. The script runs the typed command with `bash` and writes `<log>.done` when the run ends. A timer kills the run if it takes too long. One command makes one log. A missing folder shows as an error in the log.
6. The hook starts the script in the background. It blocks the original command. Its message gives the command `monitorTestRun.ts <log>`.
7. `monitorTestRun.ts` waits for the `.done` file. It prints the result, or it says the run is still in progress.

### Settings values

The hook reads these values from `input.settings`. The defaults are in `dispatch.json`.

| Name | What it sets |
| --- | --- |
| `CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_DIR` | The folder for test logs. |
| `CLAUDE_HOOKS_BLOCK_NPM_TEST_KILL_AFTER_SECONDS` | Seconds before the timer kills a test run. |
| `CLAUDE_HOOKS_BLOCK_NPM_TEST_TEST_TIMEOUT_MS` | Not used. |
| `CLAUDE_HOOKS_BLOCK_NPM_TEST_LOG_MAX_AGE_MS` | The age at which old logs are removed, in milliseconds. |

The constants `MONITOR_WAIT_SECONDS` and `MONITOR_POLL_SECONDS` are in the `main` function of `monitorTestRun.ts`. They set the monitor wait and the check interval.

### Turn it on alone

Copy the block from `hooks.json` into your `settings.json`. Change `/path/to/claude_hooks` to the real folder on your computer.

Do not use both ways at the same time. The hook would run twice.

### Test

Run each file from the `claude_hooks` folder, for example `node --test block-npm-test/blockNpmTest.test.ts`.
