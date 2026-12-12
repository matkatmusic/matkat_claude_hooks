import json
import subprocess
import sys
from pathlib import Path


def test_lists_only_full_line_comment_rows():
    script = Path(__file__).with_name("listPythonComments.py")
    # a comment line, a trailing comment, a # in a string and in a triple-quoted string
    source = '# one\nx = 1  # two\ny = "# three"\nz = """\n# four\n"""\n'
    request = json.dumps({"source": source})
    command = [sys.executable, "-B", str(script)]
    output = subprocess.check_output(command, input=request, text=True)
    # assert only the index of the comment line
    assert json.loads(output)["commentLineIndexes"] == [0]


def test_gives_the_same_tree_when_only_a_comment_changes():
    script = Path(__file__).with_name("listPythonComments.py")
    command = [sys.executable, "-B", str(script)]
    trees = []
    # two sources that differ only in a comment
    for source in ["x = 1\n# one\n", "x = 1\n# two\n"]:
        request = json.dumps({"source": source})
        output = subprocess.check_output(command, input=request, text=True)
        trees.append(json.loads(output)["tree"])
    # assert the same tree text
    assert trees[0] == trees[1]
