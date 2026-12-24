Fix each item of this list in {repoFolder}: {debtListAfterSplit}
Read each prompt file of this list and do what it says: {promptFiles}
The list of prompt files can be empty. Then fix the items of the debt list with no prompt file.
Each item that is left is listed again in the next lap, while this lap fixed at least one item. When a lap fixes no item, the debt that is left is stuck and the debt loop ends.
A program already split the long files. It printed this: {splitResult}
The list newFiles holds the new files. The list leftFiles holds each file that the program could not cut. Split by hand only each file of leftFiles. Use these words for each file:
{splitInstructions}
Do not rename a file by hand. Do not rename a function by hand. Do not run a rename command. A program renames the files and the functions that you pick. It also changes each place that uses them.
For a file name item, pick a new stem for the file. For a Python file, pick the stem without test_. Hand back the list of file picks as one text in the value fileNamePicks. Write each pick in this form: {"path":"<file>","newStem":"<stem>"}
For a function name item, pick a new name for the function. Hand back the list of function picks as one text in the value functionNamePicks. Write each pick in this form: {"path":"<file>","oldName":"<name>","newName":"<name>","line":<line>}
The program reads each path in {repoFolder}. An empty list is normal for each value. Then hand back the text [].
The program printed this after your last lap. The text is empty before the first pick: {namePicksResult}
The list leftoverLines holds each place that the program could not change. Update each of these places by hand. For a Python file, the list oldPythonStems holds each old file name: search each old name and update each use. The lists refusedFunctionPicks and refusedFileNamePicks hold each pick that the program did not apply. Read its refusal line, and pick again.
