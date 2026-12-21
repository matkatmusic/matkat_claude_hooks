// test-helpers
import { createDetail, createRepo } from "./buildFixPromptTestHelpers.ts";
import { writePromptFiles } from "./writePromptFiles.ts";

export { parsePromptGroupText } from "./listPromptGroupsTestHelpers.ts";

// foo.py and its test file test_foo.py both have debt: the prompt of foo.py lists test_foo.py too.
export function writePromptsOfPythonFileAndItsTestFile(): { repo: string; promptPaths: string[] } {
    const sourceText = "def getA():\n    return 1\n";
    const eslintMessages = [{ line: 1, column: 1, message: "debt" }];
    const repo = createRepo({ "foo.py": sourceText, "test_foo.py": sourceText });
    const details = { "foo.py": createDetail({ eslintMessages }), "test_foo.py": createDetail({ eslintMessages }) };
    const log = { files: { "foo.py": 1, "test_foo.py": 1 }, total: 2, details };
    const promptPaths: string[] = [];
    for (const [, promptPath] of writePromptFiles(repo, log, ["foo.py", "test_foo.py"], {}, undefined, [], false))
        promptPaths.push(promptPath);
    return { repo, promptPaths };
}

export function writePromptsOfTwoPythonFiles():{ repo: string; promptPaths: string[] } {
    const sourceText = "def getA():\n    return 1\n";
    const repo = createRepo({ "foo.py": sourceText, "bar.py": sourceText });
    const details = { "foo.py": createDetail({ missingTest: true }), "bar.py": createDetail({ missingTest: true }) };
    const log = { files: { "foo.py": 1, "bar.py": 1 }, total: 2, details };
    const promptPaths: string[] = [];
    for (const [, promptPath] of writePromptFiles(repo, log, ["foo.py", "bar.py"], {}, undefined, [], false))
        promptPaths.push(promptPath);
    return { repo, promptPaths };
}
