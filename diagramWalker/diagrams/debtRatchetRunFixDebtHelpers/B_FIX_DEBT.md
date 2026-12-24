Fix each item of this list in {repoFolder}: {debtListAfterSplit}
The prompt files are in groups. Each group is for one helper chat:
{promptGroups}
The helper chats are the other chats of your tmux session. Find their names with ListAgents in each lap: a helper chat that swapped has a new number.
Send each group to one helper chat with SendMessage. Send all groups in one message. Tell each helper chat to read each prompt file of its group, do what it says, and report its function name picks and its file name picks. Tell it the two forms of a pick that are written below.
Give your own chat name in each order. Tell each helper chat to send its report to that name with SendMessage. A report that is only on the screen of the helper chat does not reach you. The report holds what the helper chat fixed, its file name picks, and its function name picks in the two forms of a pick.
The list of groups can be empty. Then send nothing. There can be fewer groups than helper chats. Then some helper chats get no group.
Wait for the reports of all the helper chats that got a group. When a helper chat is idle in ListAgents and no report came, send it one message with SendMessage that asks for the report.
After all these helper chats report, fix yourself each item of the debt list that has no prompt file.
Each item that is left is listed again in the next lap, while this lap fixed at least one item. When a lap fixes no item, the debt that is left is stuck and the debt loop ends.
A program already split the long files. It printed this: {splitResult}
The list newFiles holds the new files. The list leftFiles holds each file that the program could not cut. Split by hand only each file of leftFiles. Use these words for each file:
{splitInstructions}
Do not rename a file by hand. Do not rename a function by hand. Do not run a rename command. A program renames the files and the functions that you pick. It also changes each place that uses them.
For a file name item, pick a new stem for the file. For a Python file, pick the stem without test_. Write each pick in this form: {"path":"<file>","newStem":"<stem>"}
For a function name item, pick a new name for the function. Write each pick in this form: {"path":"<file>","oldName":"<name>","newName":"<name>","line":<line>}
Join the picks of all the reports and your own picks. Hand back the list of file picks as one text in the value fileNamePicks. Hand back the list of function picks as one text in the value functionNamePicks.
The program reads each path in {repoFolder}. An empty list is normal for each value. Then hand back the text [].
The program printed this after your last lap. The text is empty before the first pick: {namePicksResult}
The list leftoverLines holds each place that the program could not change. Update each of these places by hand. For a Python file, the list oldPythonStems holds each old file name: search each old name and update each use. The lists refusedFunctionPicks and refusedFileNamePicks hold each pick that the program did not apply. Read its refusal line, and pick again.
