Pick a new name for each function below in {repoFolder}.
{nameFacts}
A name starts with one of these verbs: {functionVerbs}
After the verb, the next character is a capital letter or a digit, with no underscore: getUserName, not get_user_name.
Before you hand back the picks, check each new name: run bun {checkNameProgram} {repoFolder} <file> <oldName> <newName> . For a function inside another function, add byHand at the end. When the output is not ok, pick another name and run the command again. Use only a name that prints ok, in your picks and in a rename by hand.
Hand back the list of function picks as one text in the value functionNamePicks. Write each pick in this form: {"path":"<file>","oldName":"<name>","newName":"<name>"}
A program renames each picked function and each place that uses it. Do not rename by hand, except a function marked '(inside another function: rename it by hand)'. Do not put that one in the list.
