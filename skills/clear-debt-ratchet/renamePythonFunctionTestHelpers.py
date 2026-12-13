# test-helpers
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from pythonImportsTestHelpers import writeRepo


def getDefinition() -> str:
    return "def userCheck():\n    return 1\n"


def executeRename(folder: Path, names: list[str]) -> subprocess.CompletedProcess:
    # renames userCheck of mod.py to validateUser
    filePaths = []
    for name in names:
        filePaths.append(str(folder / name))
    request = {"repoRoot": str(folder), "file": str(folder / "mod.py")}
    request.update(oldName="userCheck", newName="validateUser", files=filePaths)
    scriptPath = Path(__file__).with_name("renamePythonFunction.py")
    command = [sys.executable, "-B", str(scriptPath)]
    inputText = json.dumps(request)
    return subprocess.run(command, input=inputText, capture_output=True, text=True)


def renameUserCheck(
    sources: dict[str, str],
) -> tuple[subprocess.CompletedProcess, dict[str, str]]:
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText)
        writeRepo(folder, sources)
        run = executeRename(folder, list(sources))
        newSources = {}
        for name in sources:
            newSources[name] = (folder / name).read_text(encoding="utf-8")
    return run, newSources
