const TEST_TIME_LIMIT_FLAG = "--timeout=120000";
// bun test, with optional VAR=value words before it and an optional --cwd=<folder> after bun
const BUN_TEST_WORDS = /^(\s*(?:\w+=\S*\s+)*bun(?:\s+--cwd=\S+)?\s+test)(?=\s|$)/;
const OWN_TIMEOUT_FLAG = /(^|\s)--timeout(=|\s|$)/;

// bun test stops each test at 5 seconds by default, and bunfig.toml cannot change that for every file.
export function addTestTimeLimit(command: string): string {
    const hasOwnTimeout = OWN_TIMEOUT_FLAG.test(command);
    if (hasOwnTimeout)
        return command;
    return command.replace(BUN_TEST_WORDS, `$1 ${TEST_TIME_LIMIT_FLAG}`);
}
