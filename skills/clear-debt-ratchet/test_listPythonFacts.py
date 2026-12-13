import ast
import tempfile
from pathlib import Path

from listPythonFacts import containsImportWork, listFunctionNames, listImportedFiles


def test_listFunctionNames_gives_functions_and_class_methods():
    # parse a module with a function, a class method and __init__
    tree = ast.parse(
        "def getA(): pass\n"
        "class Order:\n"
        "    def __init__(self): pass\n"
        "    def getTotal(self): pass\n"
    )
    # assert the function and Class.method are listed, __init__ is not listed
    assert listFunctionNames(tree) == ["getA", "Order.getTotal"]


def test_containsImportWork_is_true_for_a_top_level_call():
    # parse a module with a bare call at the top level
    tree = ast.parse("startServer()\n")
    # assert true
    assert containsImportWork(tree) is True


def test_containsImportWork_is_false_for_a_main_guard():
    # parse a docstring, an import, a function and a main guard that calls main
    tree = ast.parse(
        '"""Totals."""\n'
        "import sys\n"
        "def main(): pass\n"
        'if __name__ == "__main__":\n'
        "    main()\n"
    )
    # assert false
    assert containsImportWork(tree) is False


def test_listImportedFiles_resolves_an_absolute_import():
    with tempfile.TemporaryDirectory() as folderText:
        # make a temp folder with a .git folder, a source file and its test file
        folder = Path(folderText)
        (folder / ".git").mkdir()
        (folder / "orderTotals.py").write_text("")
        testPath = folder / "test_orderTotals.py"
        testPath.write_text("import orderTotals\n")
        importedFiles = listImportedFiles(testPath, ast.parse(testPath.read_bytes()))
        # assert the source path is listed
        assert importedFiles == [str(folder / "orderTotals.py")]


def test_listImportedFiles_resolves_a_relative_import():
    with tempfile.TemporaryDirectory() as folderText:
        # make a package where a.py does `from . import b`
        folder = Path(folderText)
        (folder / ".git").mkdir()
        (folder / "package").mkdir()
        (folder / "package" / "b.py").write_text("")
        sourcePath = folder / "package" / "a.py"
        sourcePath.write_text("from . import b\n")
        importedFiles = listImportedFiles(
            sourcePath, ast.parse(sourcePath.read_bytes())
        )
        # assert b.py is listed
        assert str(folder / "package" / "b.py") in importedFiles


def test_listImportedFiles_adds_nothing_for_a_standard_library_import():
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText)
        (folder / ".git").mkdir()
        # import json, which has no file in the repo
        tree = ast.parse("import json\n")
        # assert nothing is listed
        assert listImportedFiles(folder / "a.py", tree) == []
