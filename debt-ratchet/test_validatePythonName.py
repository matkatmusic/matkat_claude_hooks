import json
import subprocess
import sys
from pathlib import Path


def test_flags_only_a_name_that_starts_with_no_verb():
    script = Path(__file__).with_name("validatePythonName.py")
    allowedNames = {"functionNames": [], "functionNamePatterns": [], "propertyDecorators": []}
    answers = []
    for name in ["getValue", "pieces"]:
        request = {"name": name, "functionVerbs": ["get"], "allowedNames": allowedNames, "isTestFile": False}
        command = [sys.executable, "-B", str(script)]
        result = subprocess.run(command, input=json.dumps(request), capture_output=True, text=True)
        answers.append(json.loads(result.stdout))
    assert answers == [{"isFlagged": False}, {"isFlagged": True}]
