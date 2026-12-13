# test-helpers
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from pythonImportsTestHelpers import writeRepo


def executeSplit(folder: Path, names: list[str], maxFileLines: int) -> str | None:
    filePaths = []
    for name in names:
        filePaths.append(str(folder / name))
    request = {"repoRoot": str(folder), "file": str(folder / "mod.py")}
    request.update(maxFileLines=maxFileLines, files=filePaths)
    scriptPath = Path(__file__).with_name("splitPythonFile.py")
    command = [sys.executable, "-B", str(scriptPath)]
    run = subprocess.run(
        command, input=json.dumps(request), capture_output=True, text=True, check=True
    )
    return json.loads(run.stdout)["newPath"]


def readSources(folder: Path) -> dict[str, str]:
    sources = {}
    for path in folder.rglob("*.py"):
        sources[path.relative_to(folder).as_posix()] = path.read_text(encoding="utf-8")
    return sources


def splitMod(
    sources: dict[str, str], maxFileLines: int, checkedCode: str = "pass"
) -> tuple[str | None, dict[str, str]]:
    # cuts mod.py, then runs checkedCode in the repo so each import must resolve
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText)
        writeRepo(folder, sources)
        newPath = executeSplit(folder, list(sources), maxFileLines)
        command = [sys.executable, "-B", "-c", checkedCode]
        subprocess.run(command, cwd=folder, check=True)
        newSources = readSources(folder)
    return newPath, newSources
