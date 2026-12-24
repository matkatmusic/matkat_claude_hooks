Repair the code that makes these tests fail in {repoFolder}: {failingTests}
Do not remove a test. Do not make a test weaker.
When a test fails, repair the code, not the test.
Do not turn off a rule.
Do not rename a function by hand. A program renames the functions that you pick. It also changes each place that uses them.
Hand back the list of picks as one text in the value functionNamePicks. Write the list in JSON. Write each pick in this form: {"path":"<file>","oldName":"<name>","newName":"<name>","line":<line>}
The program reads each path in {repoFolder}.
An empty list is normal. Then hand back the text [].
The rename program printed this after your last lap: {functionNameResult}
The list leftoverLines holds each place that the program could not change. Update each of these places by hand. The list refused holds each pick that the program did not apply. Read its refusal line, and pick again.
