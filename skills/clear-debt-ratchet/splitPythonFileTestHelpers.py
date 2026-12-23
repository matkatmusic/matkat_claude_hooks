# test-helpers
import json
import subprocess
import sys
import tempfile
from pathlib import Path

from pythonImportsTestHelpers import writeRepo


def executeSplit(folder: Path, names: list[str], maxFileLines: int, cutName: str = "mod.py") -> str | None:
    filePaths = []
    for name in names:
        filePaths.append(str(folder / name))
    request = {"repoRoot": str(folder), "file": str(folder / cutName)}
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


def applyRuff(folder: Path) -> None:
    # the same commands as applyRuffFix in debt-ratchet/debtPython.ts
    config = Path(__file__).parents[2] / "debt-ratchet" / "ruff.toml"
    shared = ["--config", str(config), "--no-cache"]
    # ruff check exits 1 for a leftover finding, which applyRuffFix accepts too
    subprocess.run(["ruff", "check", *shared, "--fix", str(folder)], capture_output=True)
    subprocess.run(["ruff", "format", *shared, str(folder)], capture_output=True, check=True)


def splitThenFix(
    sources: dict[str, str], maxFileLines: int, checkedCode: str, cutName: str = "mod.py"
) -> dict[str, str]:
    # cuts the file, runs ruff as the next walk step does, then runs checkedCode
    with tempfile.TemporaryDirectory() as folderText:
        folder = Path(folderText)
        writeRepo(folder, sources)
        newPath = executeSplit(folder, list(sources), maxFileLines, cutName)
        assert newPath is not None
        applyRuff(folder)
        command = [sys.executable, "-B", "-c", checkedCode]
        subprocess.run(command, cwd=folder, check=True)
        newSources = readSources(folder)
    return newSources


def formatCallTest() -> str:
    return "import use\nassert use.run() == 2\n"


def formatCaller(importLine: str, moduleText: str) -> str:
    return f"{importLine}\n\n\ndef run():\n    return {moduleText}.last()\n"


def splitForCaller(caller: str) -> str:
    newSources = splitThenFix({"mod.py": formatTwoFunctions(), "use.py": caller}, 5, formatCallTest())
    return newSources["use.py"]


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
