These tests of {repoFolder} fail now and did not fail at the start: {newFailingTests}
Start as few subagents as possible, with the model sonnet, because each subagent has a high fixed token cost. Give each subagent only its failing test lines and these rules.
Find the real cause before you edit. The usual cause is that a file split or a rename moved a function, and the test still calls it in the old module or by the old name.
Repair the test or the code so that the test checks the same behaviour as before. Do not make an assert weaker. Do not remove a test.
Obey the style rules. A function name starts with a verb and is camelCase. A function has 15 lines or fewer. A file has fewer than 150 lines. A test file holds only imports and test_ functions.
Run only the failing tests to prove the repair.
