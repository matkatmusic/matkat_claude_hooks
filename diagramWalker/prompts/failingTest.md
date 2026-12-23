Repair the code that makes these tests fail in {repoFolder}:
{workLines}
The program ran the test file alone. Its output is below the line "Test output:".
Do not run a test. The program runs the test file after your repair.
When a test fails, repair the code. When the test itself is wrong, repair the test.
Do not remove a test. Do not turn off a test. Do not make a test weaker. Do not turn off a rule.
When the output shows no failing test, the test passes when its file runs alone and fails when the full test suite runs. Then another test file changes something that this test reads: a file, an environment variable or a shared value. Find that change and repair it.
Test output:
{failureOutput}
