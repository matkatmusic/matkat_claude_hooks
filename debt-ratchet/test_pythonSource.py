import ast
import tempfile
from pathlib import Path

from checkPythonDebtTestHelpers import listMessages
from pythonSource import (
    SourceFile,
    buildNodeMessage,
    computeColumn,
    listNoqaLineNumbers,
    readSourceFile,
)


def test_computes_a_character_column_after_non_ascii_text():
    # give a line with a two byte letter before the offset of x
    column = computeColumn("é = x", 5)
    # assert the column counts characters, from 1
    assert column == 5


def test_lists_the_line_of_a_bare_noqa_comment():
    # give a text with # noqa on line 2
    lineNumbers = listNoqaLineNumbers("a = 1\nb = 2  # noqa\n")
    # assert the set is {2}
    assert lineNumbers == {2}


def test_does_not_list_a_noqa_with_a_code_or_in_a_string():
    # give # noqa: F401 on line 1 and the string "# noqa" on line 2
    lineNumbers = listNoqaLineNumbers('import os  # noqa: F401\na = "# noqa"\n')
    # assert an empty set
    assert lineNumbers == set()


def test_reads_the_lines_as_the_syntax_tree_counts_them():
    # give a file with a byte order mark, a line separator and a form feed
    lineText = "a = 1  # x\N{LINE SEPARATOR}y\fz"
    with tempfile.TemporaryDirectory() as folder:
        filePath = Path(folder) / "sample.py"
        filePath.write_text(f"\N{BYTE ORDER MARK}{lineText}\n", encoding="utf-8")
        source = readSourceFile(str(filePath))
    # assert only the newline splits the text
    assert source.lines == [lineText, ""]


def test_points_at_the_name_after_a_tab():
    # give a tab between def and the name
    messages = listMessages("def\tpieces():\n    return 1\n")
    # assert the message marks the name
    assert [messages[0]["line"], messages[0]["column"]] == [1, 5]


def test_points_at_the_name_on_a_continuation_line():
    # give the name on the line after def
    messages = listMessages("def \\\n  pieces():\n    return 1\n")
    # assert the message marks the name on line 2
    assert [messages[0]["line"], messages[0]["column"]] == [2, 3]


def test_marks_the_written_form_of_a_normalized_name():
    # give a name with a ligature, which Python reads as two letters
    messages = listMessages("def \N{LATIN SMALL LIGATURE FI}eld():\n    return 1\n")
    # assert the columns cover the four written characters
    assert [messages[0]["column"], messages[0]["endColumn"]] == [5, 9]


def test_builds_a_message_at_the_node_position():
    # give a source file with a name after a two byte letter
    text = "é = xy"
    tree = ast.parse(text)
    source = SourceFile(Path("sample.py"), text, [text], tree)
    # build a message for the name xy
    message = buildNodeMessage(source, tree.body[0].value, "text")
    # assert the line and the character columns
    assert message == {"line": 1, "column": 5, "endColumn": 7, "message": "text"}
