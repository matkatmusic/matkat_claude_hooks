# test-helpers
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from pythonImportsTestHelpers import writeRepo


def getDefinition() -> str:
    return "def userCheck():\n    return 1\n"


def getTwoOwners() -> str:
    first = "def first():\n    def userCheck():\n        return 1\n"
    second = "def second():\n    def userCheck():\n        return 2\n"
    return first + "    return userCheck()\n" + second + "    return userCheck\n"


def getBox() -> str:
    define = "class Box:\n    def userCheck(self):\n        return 1\n"
    use = "        return self.userCheck() + Box.userCheck(self)\n"
    return define + "    def openBox(self):\n" + use


def renameShortName(
    sources: dict[str, str],
) -> tuple[subprocess.CompletedProcess, dict[str, str]]:
    # renames a to validateUser
    return renameUserCheck(sources, None, "a")


def executeRename(folder: Path, names: list[str], line: int | None = None, oldName: str = "userCheck") -> subprocess.CompletedProcess:
    # renames userCheck of mod.py to validateUser
    filePaths = []
    for name in names:
        filePaths.append(str(folder / name))
    request = {"repoRoot": str(folder), "file": str(folder / "mod.py")}
    request.update(oldName=oldName, newName="validateUser", files=filePaths)
    if line is not None:
        request["line"] = line
    scriptPath = Path(__file__).with_name("renamePythonFunction.py")
    command = [sys.executable, "-B", str(scriptPath)]
    inputText = json.dumps(request)
    return subprocess.run(command, input=inputText, capture_output=True, text=True)


def renameWithTest(testSource: str, extraSources: dict[str, str] | None = None) -> str:
    # renames userCheck of mod.py and returns the new text of test_mod.py
    sources = {"mod.py": getDefinition(), "test_mod.py": testSource}
    sources.update(extraSources or {})
    run, newSources = renameUserCheck(sources)
    assert run.returncode == 0, run.stderr
    return newSources["test_mod.py"]


def renameUserCheck(
    sources: dict[str, str],
    line: int | None = None,
    oldName: str = "userCheck",
) -> tuple[subprocess.CompletedProcess, dict[str, str]]:
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText)
        writeRepo(folder, sources)
        run = executeRename(folder, list(sources), line, oldName)
        newSources = {}
        for name in sources:
            newSources[name] = (folder / name).read_text(encoding="utf-8")
    return run, newSources
