Pick a new name for each function below in {repoFolder}. Another function has the same name.
{workLines}
{nameFacts}
Give each function a name that no other function in the repo has.
A name starts with one of these verbs: {functionVerbs}
After the verb, the next character is a capital letter or a digit, with no underscore: getUserName, not get_user_name.
Before you hand back the picks, check each new name: run bun {checkNameProgram} {repoFolder} <file> <oldName> <newName> <line>. When the output is not ok, pick another name and run the command again. Use only a name that prints ok, in your picks.
Hand back the list of function picks as one text in the value functionNamePicks. Write each pick in this form: {"path":"<file>","oldName":"<name>","newName":"<name>","line":<line>}
A program renames each picked function and each place that uses it. Do not rename by hand.
