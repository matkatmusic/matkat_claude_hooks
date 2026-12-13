import ast

from pythonSplitTexts import formatNewSource


def test_the_new_file_takes_only_the_imports_it_uses():
    body = ast.parse("from __future__ import annotations\nimport json, os\n").body
    newText = formatNewSource(body, {"os"}, "def last():\n    return os.sep\n")
    imports = "from __future__ import annotations\nimport os\n\n\n"
    assert newText == imports + "def last():\n    return os.sep\n"
