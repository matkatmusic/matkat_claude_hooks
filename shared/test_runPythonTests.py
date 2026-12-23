import subprocess
import sys
import tempfile
from pathlib import Path


def test_runner_runs_only_the_named_file():
    runner = Path(__file__).with_name("runPythonTests.py")
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "test_a.py").write_text("def test_a():\n    pass\n")
        # an import of this file fails the run
        Path(folder, "test_b.py").write_text("raise RuntimeError('not named')\n")
        command = [sys.executable, "-B", str(runner), folder, "test_a.py"]
        completed = subprocess.run(command, capture_output=True, text=True)
    assert completed.returncode == 0
    assert "Ran 1 test" in completed.stderr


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


def test_runner_runs_a_test_of_a_plain_test_class():
    runner = Path(__file__).with_name("runPythonTests.py")
    # a failing test in a class that is no TestCase, next to a test function that passes
    text = "class TestA:\n    def test_a(self):\n        assert False\n\ndef test_b():\n    pass\n"
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "test_a.py").write_text(text)
        command = [sys.executable, "-B", str(runner), folder]
        completed = subprocess.run(command, capture_output=True, text=True)
    assert completed.returncode == 1
    assert "Ran 2 tests" in completed.stderr


# The helper class can assert only as a part of a TestCase of a later file.
def test_runner_runs_no_plain_class_that_a_test_case_inherits_from():
    runner = Path(__file__).with_name("runPythonTests.py")
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "test_a.py").write_text("class TestBase:\n    def test_a(self):\n        self.assertTrue(True)\n")
        Path(folder, "test_b.py").write_text("import unittest\nfrom test_a import TestBase\n\nclass Middle(TestBase):\n    pass\n\nclass RealTest(Middle, unittest.TestCase):\n    pass\n")
        command = [sys.executable, "-B", str(runner), folder]
        completed = subprocess.run(command, capture_output=True, text=True)
    assert completed.returncode == 0
    assert "Ran 1 test" in completed.stderr


def test_runner_runs_the_body_of_an_async_test_function():
    runner = Path(__file__).with_name("runPythonTests.py")
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "test_a.py").write_text("async def test_a():\n    assert False\n")
        command = [sys.executable, "-B", str(runner), folder]
        completed = subprocess.run(command, capture_output=True, text=True)
    assert completed.returncode == 1
    assert "AssertionError" in completed.stderr


def test_runner_runs_the_body_of_an_async_method_of_a_plain_test_class():
    runner = Path(__file__).with_name("runPythonTests.py")
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "test_a.py").write_text("class TestA:\n    async def test_a(self):\n        assert False\n")
        command = [sys.executable, "-B", str(runner), folder]
        completed = subprocess.run(command, capture_output=True, text=True)
    assert completed.returncode == 1
    assert "AssertionError" in completed.stderr


def test_runner_calls_setup_method_before_a_test_of_a_plain_test_class():
    runner = Path(__file__).with_name("runPythonTests.py")
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "test_a.py").write_text("class TestA:\n    def setup_method(self, method):\n        self.name = method.__name__\n\n    def test_a(self):\n        assert self.name == 'test_a'\n")
        command = [sys.executable, "-B", str(runner), folder]
        completed = subprocess.run(command, capture_output=True, text=True)
    assert completed.returncode == 0, completed.stderr


def test_runner_calls_teardown_method_after_a_test_of_a_plain_test_class():
    runner = Path(__file__).with_name("runPythonTests.py")
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "test_a.py").write_text("class TestA:\n    def teardown_method(self):\n        raise ValueError('teardown ran')\n\n    def test_a(self):\n        pass\n")
        command = [sys.executable, "-B", str(runner), folder]
        completed = subprocess.run(command, capture_output=True, text=True)
    assert "teardown ran" in completed.stderr


def test_runner_skips_a_test_class_with_its_own_init():
    runner = Path(__file__).with_name("runPythonTests.py")
    with tempfile.TemporaryDirectory() as folder:
        Path(folder, "test_a.py").write_text("class TestA:\n    def __init__(self, size):\n        self.size = size\n\n    def test_a(self):\n        assert False\n\ndef test_b():\n    pass\n")
        command = [sys.executable, "-B", str(runner), folder]
        completed = subprocess.run(command, capture_output=True, text=True)
    assert completed.returncode == 0, completed.stderr
    assert "Ran 1 test" in completed.stderr
