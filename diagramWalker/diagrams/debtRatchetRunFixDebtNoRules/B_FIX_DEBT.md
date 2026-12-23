Fix each item of this list in {repoFolder}: {debtList}
Read each prompt file of this list and do what it says: {promptFiles}
The list of prompt files can be empty. Then fix the items of the debt list with no prompt file.
Each item that is left is listed again in the next lap, while this lap fixed at least one item. When a lap fixes no item, the debt that is left is stuck and the debt loop ends.
For a file name item, pick a new stem for the file. Do not rename the file by hand. Run: bun --cwd={repoFolder} <claude_hooks folder>/skills/clear-debt-ratchet/applyFileNamePicks.ts '[{"path":"<file>","newStem":"<stem>"}]'. The claude_hooks folder is the folder above diagramWalker. The program renames the file, its test file, and each import. It prints leftoverLines: each place that it could not change. Update each of these places by hand. For a Python file it also prints oldPythonStems: search each old name with rg and update each use.
These are the files to split: {splitFiles}
For each of these files, run: bun --cwd={repoFolder} <claude_hooks folder>/skills/clear-debt-ratchet/splitLongFiles.ts N '["<file>"]'. N is the number of lines in the split words below. It prints JSON. The list newFiles holds the new files. The list leftFiles holds each file that it could not cut. Split each file of leftFiles by hand. Use these words for each file:
{splitInstructions}
