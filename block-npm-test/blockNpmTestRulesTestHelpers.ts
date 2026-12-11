// test-helpers
export function listOtherLanguageTestCode(): string[][] {
    return [
        ["javascript", 'spawn("bun", ["test"])'],
        ["javascript", 'execSync("npx jest")'],
        ["javascript", 'spawn("node", ["--test"])'],
        ["javascript", 'execSync("/usr/local/bin/bun test")'],
        ["python", 'subprocess.run(["pytest"])'],
        ["python", 'subprocess.run(["python", "-m", "pytest"])'],
        ["typescript", "await $`npm run test:unit`"],
        ["bash", "bun test"],
    ];
}

export function listOtherLanguagePlainCode(): string[][] {
    return [
        ["javascript", "console.log(/x/.test(text))"],
        ["javascript", 'require("./a.test.ts")'],
        ["javascript", 'spawn("bun", ["build"])'],
        ["python", "def test_x(): pass"],
        ["javascript", 'run("npm run test:baseline")'],
    ];
}
