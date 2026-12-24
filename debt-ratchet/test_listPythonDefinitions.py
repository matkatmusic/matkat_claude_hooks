import json
import pathlib
import subprocess
import sys
import tempfile


def test_the_program_lists_a_method_with_its_class_and_bases():
    path = pathlib.Path(tempfile.mkdtemp()) / "mod.py"
    path.write_text("class Box(Base):\n    def get_value(self):\n        return 1\n")
    lister = pathlib.Path(__file__).parent / "listPythonDefinitions.py"
    request = json.dumps({"paths": [str(path)]})
    run = subprocess.run([sys.executable, str(lister)], input=request, capture_output=True, text=True, check=True)
    listing = json.loads(run.stdout)[str(path)]
    assert listing["definitions"] == [{"name": "get_value", "line": 2, "className": "Box"}]
    assert listing["classes"] == [{"name": "Box", "bases": ["Base"]}]
