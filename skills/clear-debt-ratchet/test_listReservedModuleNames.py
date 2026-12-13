import json
import subprocess
import sys
from pathlib import Path


def test_the_list_holds_keywords_and_library_names():
    # run the script as a subprocess
    scriptPath = Path(__file__).with_name("listReservedModuleNames.py")
    command = [sys.executable, "-B", str(scriptPath)]
    completed = subprocess.run(
        command, input="{}", capture_output=True, text=True, check=True
    )
    # 'class' and 'logging' are in the answer
    reservedNames = json.loads(completed.stdout)
    assert "class" in reservedNames
    assert "logging" in reservedNames
