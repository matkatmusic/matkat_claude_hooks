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
    # return json.loads(run.stdout)["newPath"]
    newPaths = json.loads(run.stdout)["newPaths"]
    return newPaths[0] if newPaths else None


def formatTwoFunctions() -> str:
    return "def first():\n    return 1\n\n\ndef last():\n    return 2\n"


def formatMainBlockTests(otherLine: str) -> str:
    tests = "def test_first():\n    assert 1\n\n\ndef test_last():\n    assert 2\n\n\n"
    calls = '    test_first()\n    test_last()\n    print("all tests passed")\n'
    return tests + 'if __name__ == "__main__":\n' + otherLine + calls


def splitMainBlock(block: str, maxFileLines: int = 7) -> str | None:
    tests = "def test_first():\n    assert 1\n\n\ndef test_last():\n    assert 2\n\n\n"
    source = tests + 'if __name__ == "__main__":\n' + block
    # the import fails the test when the cut leaves a syntax error
    newPath, _ = splitMod({"mod.py": source}, maxFileLines, "import mod")
    return newPath


def formatStayingClass() -> str:
    # a class never moves
    return "class Stays:\n    a = 1\n    b = 2\n    c = 3\n"


def assertRefused(sources: dict[str, str], maxFileLines: int) -> None:
    newPath, newSources = splitMod(sources, maxFileLines)
    assert newPath is None
    assert newSources == sources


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
