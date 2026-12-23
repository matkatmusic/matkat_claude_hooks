import tempfile
from pathlib import Path

from pythonImportsTestHelpers import writeRepo
from splitPythonUses import listModuleUses


def test_a_replaced_name_and_a_read_name_of_the_module_are_listed():
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText).resolve()
        writeRepo(folder, {"mod.py": "", "use.py": "import mod\n\nmod.fetch = 1\nmod.read()\n"})
        uses = listModuleUses([str(folder / "use.py")], folder / "mod.py")
    assert uses == ({"fetch", "read"}, {"fetch"})
