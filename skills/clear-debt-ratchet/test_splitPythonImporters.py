import ast
import tempfile
from pathlib import Path

from pythonImportsTestHelpers import writeRepo
from splitPythonImporters import isUnsafeImporter


def test_a_patch_text_of_a_moved_function_is_unsafe():
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText)
        writeRepo(folder, {"mod.py": ""})
        tree = ast.parse("patch('mod.last')\n")
        path = folder / "use.py"
        assert isUnsafeImporter(tree, path, folder / "mod.py", {"last"})


def test_an_import_that_does_not_resolve_is_unsafe():
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText)
        writeRepo(folder, {"lib/mod.py": ""})
        tree = ast.parse("from mod import last\n")
        path = folder / "app/use.py"
        assert isUnsafeImporter(tree, path, folder / "lib/mod.py", {"last"})
