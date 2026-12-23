Fix only this debt in {repoFolder}:
{workLines}
Read the file {promptFile} and do what it says for these items.
Do not rename a file by hand. Do not rename a function by hand. Do not run a rename command. A program renames the files and the functions that you pick. It also changes each place that uses them.
For a file name item, pick a new stem for the file. For a Python file, pick the stem without test_. Hand back the list of file picks as one text in the value fileNamePicks. Write each pick in this form: {"path":"<file>","newStem":"<stem>"}