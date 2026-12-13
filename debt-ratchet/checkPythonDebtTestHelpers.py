# test-helpers
import json
import subprocess
import sys
import tempfile
from pathlib import Path


def getAllowedNames() -> dict:
    return {
        "functionNames": ["main", "tearDown"],
        "functionNamePatterns": [r"^do_[A-Z]+$", r"^visit_[A-Z]\w*$"],
        "propertyDecorators": ["property", "setter"],
        "fileNames": ["__init__", "__main__"],
    }


def buildRequestText(filePath: Path, isTestFile: bool) -> str:
    request = {
        "file": str(filePath),
        "functionVerbs": ["get", "validate", "build"],
        "allowedNames": getAllowedNames(),
        "maxFunctionLines": 15,
        "isTestFile": isTestFile,
    }
    return json.dumps(request)


def executeChecker(requestText: str) -> dict:
    checkerPath = Path(__file__).parent / "checkPythonDebt.py"
    command = [sys.executable, "-B", str(checkerPath)]
    completed = subprocess.run(
        command, input=requestText, capture_output=True, encoding="utf-8"
    )
    assert completed.returncode == 0, completed.stderr
    return json.loads(completed.stdout)


def executeCheckerOnBytes(content: bytes) -> subprocess.CompletedProcess:
    checkerPath = Path(__file__).parent / "checkPythonDebt.py"
    command = [sys.executable, "-B", str(checkerPath)]
    with tempfile.TemporaryDirectory() as folder:
        filePath = Path(folder) / "sample.py"
        filePath.write_bytes(content)
        requestText = buildRequestText(filePath, False)
        return subprocess.run(
            command, input=requestText, capture_output=True, encoding="utf-8"
        )


def getResult(
    source: str, fileName: str = "sample.py", isTestFile: bool = False
) -> dict:
    with tempfile.TemporaryDirectory() as folder:
        filePath = Path(folder) / fileName
        filePath.write_text(source, encoding="utf-8")
        requestText = buildRequestText(filePath, isTestFile)
        return executeChecker(requestText)


def listMessages(
    source: str, fileName: str = "sample.py", isTestFile: bool = False
) -> list[dict]:
    result = getResult(source, fileName, isTestFile)
    return result["messages"]
