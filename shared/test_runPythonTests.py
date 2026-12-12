import subprocess
import sys
import tempfile
from pathlib import Path


def test_runner_runs_a_plain_test_function():
    runner = Path(__file__).with_name("runPythonTests.py")
    # temp folder with test_a.py that holds one failing test_ function
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "test_a.py").write_text("def test_a():\n    assert False\n")
        # run runPythonTests.py on it
        command = [sys.executable, "-B", str(runner), folder]
        completed = subprocess.run(command, capture_output=True, text=True)
    # assert exit code 1 and 'Ran 1 test' in stderr
    assert completed.returncode == 1
    assert "Ran 1 test" in completed.stderr


def test_runner_fails_when_no_test_runs():
    runner = Path(__file__).with_name("runPythonTests.py")
    # an empty temp folder
    with tempfile.TemporaryDirectory() as folder:
        command = [sys.executable, "-B", str(runner), folder]
        completed = subprocess.run(command, capture_output=True, text=True)
    # assert exit code 1
    assert completed.returncode == 1
    assert "Ran 0 tests" in completed.stderr
