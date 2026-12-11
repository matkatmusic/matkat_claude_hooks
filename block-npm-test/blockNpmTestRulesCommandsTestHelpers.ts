// test-helpers
export function listSingleTestCommands(): string[] {
    return [
        "bun test", "npm test", "npm run test", "bun run test",
        "npx vitest", "npx jest", "node --test", "tsx --test",
        "pytest", "python -m pytest", "make test", "VAR=x bun test",
        "bun test\n", "python3 -m pytest", "npx --yes jest", "bun --cwd x test",
        "npm --prefix x test", "npm run-script test", "bun run --silent test", "./node_modules/.bin/jest",
        "~/bun test", "bunx vitest", "bun x jest", "pnpm exec jest",
        "npm exec jest", "yarn jest", "time bun test", "env CI=1 bun test",
        "timeout 60 bun test", "exec bun test", "nohup bun test", "command bun test",
        "rtk bun test", "! bun test",
        "rtk proxy bun test", "rtk proxy npm test", "rtk proxy bun test path/a.test.ts",
        "rtk test bun test", "rtk err bun test", "rtk summary bun test", "rtk run bun test", "rtk bypass bun test", "rtk -vv --skip-env bun test", "rtk bypass --skip-env bun test", "rtk -v npm test", "rtk --verbose proxy npx vitest",
    ];
}

export function listMultiPartTestCommands(): string[] {
    return [
        "cd x && bun test", "touch marker && bun test", "bun test; touch marker", "bun test\ntouch marker",
        "bun test || touch marker", "bun test | tail", "bun test 2>&1", "bun test > out.txt",
        "bun test>marker", "bun test < marker", "bun test &", "$(bun test)",
        "`bun test`", "bun test `touch marker`", "(bun test)", "{ bun test; }",
        "if true; then bun test; fi", "for x in 1; do bun test; done", 'bash -c "touch marker && bun test"',
        'A="x bun test x" touch marker; bun test', "A=x bun test touch marker; bun test", 'bun test -t "a|b"',
        // the inner shell reads this text again, so it can hold more commands
        'bash -c "bun test"', 'eval "bun test"', "bash -c 'bun test '$'\\x3b'' touch marker'",
        "eval bun test $'\\x3b' touch marker", "if bun test; then echo ok; fi",
        "while ! bun test; do sleep 1; done", "until npm test; do sleep 5; done",
        "touch marker; rtk proxy bun test", "cd x && rtk bypass bun test", "cd x && rtk -v bun test",
        ...listRtkScriptCommands(),
    ];
}

// rtk reads the text of these again, so it can hold more commands.
function listRtkScriptCommands(): string[] {
    return [
        'rtk run -c "cd x && bun test"', "rtk run -c 'bun test'", 'rtk run -c "npm test"', 'rtk run --command="bun test"',
        'rtk run --shell zsh -c "bun test"', 'rtk -v run -c "npx vitest"', 'cd x && rtk run -c "bun test"',
        'rtk bypass "bun test"', "rtk proxy 'npm test'", 'touch marker; rtk proxy "bun test"', 'rtk -v proxy "bun test"',
        'rtk bypass rtk run -c "bun test"', 'rtk proxy bash -c "bun test"',
        'X=1 rtk proxy "bun test"', 'time rtk run -c "bun test"', 'env CI=1 rtk run --command "bun test"', 'rtk run -c "bun test" --skip-env',
        'rtk run --shell /bin/zsh -c "bun test"', 'rtk run --shell fish -c "bun test"', "rtk run --command=pytest", "rtk run -c=pytest",
    ];
}

export function listOtherCommands(): string[] {
    return [
        "git status", "ls tests/", "git status && ls tests/ | head", "echo bun test",
        'echo "bun test" | cat', "cat <<'EOF'\nbun test\nEOF", "bun build viewer.ts", "npm install",
        "bun run build", "bun run missing", "bun run test:baseline", "npm run test:baseline",
        // these search or stop running processes, and run no test
        `for p in $(pgrep -f 'bun test --timeout=120000'); do echo "$p $(lsof -a -p $p -d cwd -Fn | rg '^n')"; done`,
        'pgrep -f "bun test"',
        'ps aux | rg "npm test"',
        'pkill -f "bun test"',
        ...listOtherWrappedCommands(),
    ];
}

function listOtherWrappedCommands(): string[] {
    return [
        "rtk proxy git add x", "rtk proxy echo bun test", "rtk test -f x",
        "rtk -v git status", 'rtk run -c "git status"', 'rtk proxy "echo hi"',
        'rtk rg "bun test" .', 'rtk proxy git commit -m "bun test"', "rtk proxy git -c core.pager=cat log",
        'X=1 bash -c "git status"', "/opt/homebrew/bin/rtk proxy git add x", "/usr/bin/env git status", "/usr/bin/git status",
        "env -i git status", "timeout -k 5 60 git status", 'bash -x -c "git status"', 'bash -lc "git status"',
        // -v and -V only print where the program is
        "command -v pytest", "command -V jest", 'bash -o pipefail -c "git status"',
    ];
}
