import ast
import tempfile
from pathlib import Path

from pythonImportsTestHelpers import writeRepo
from pythonProviders import listProviders


def test_a_file_that_passes_the_name_on_is_a_provider():
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText)
        sources = {
            "mod.py": "",
            "again.py": "from mod import userCheck\n",
            "other.py": "from mod import userCheck as check\n",
        }
        writeRepo(folder, sources)
        importers = {}
        for name in ("again.py", "other.py"):
            importers[folder / name] = (b"", ast.parse(sources[name]))
        providers = listProviders(importers, folder / "mod.py", "userCheck")
        assert providers == {folder / "mod.py", folder / "again.py"}
