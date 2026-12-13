import json
import subprocess
import sys
from pathlib import Path

from listPythonTestNames import listTestNames


def test_lists_the_module_test_functions_of_a_text():
    names = listTestNames(
        "def test_a():\n    pass\n\n\nasync def test_b():\n    pass\n"
    )
    assert names == [{"name": "test_a", "line": 1}, {"name": "test_b", "line": 5}]


def test_lists_a_class_test_method_by_class_and_method_name():
    names = listTestNames("class TestX:\n    def test_a(self):\n        pass\n")
    assert names == [{"name": "TestX.test_a", "line": 2}]


def test_does_not_list_a_function_without_the_test_prefix():
    names = listTestNames("def buildValue():\n    def test_a():\n        pass\n")
    assert names == []


def test_lists_the_names_of_a_text_with_a_byte_order_mark():
    names = listTestNames("\N{BYTE ORDER MARK}def test_a():\n    pass\n")
    assert names == [{"name": "test_a", "line": 1}]


def test_lists_a_class_method_with_no_underscore_after_test():
    names = listTestNames("class TestX:\n    def testA(self):\n        pass\n")
    assert names == [{"name": "TestX.testA", "line": 2}]


def test_marks_a_function_with_a_skip_decorator_as_off():
    names = listTestNames("@pytest.mark.skip\ndef test_a():\n    pass\n")
    assert names == [{"name": "test_a", "line": 2, "isOff": True}]


def test_marks_a_function_with_a_skip_call_as_off():
    names = listTestNames("def test_a():\n    pytest.skip('no')\n")
    assert names[0].get("isOff") is True


def test_marks_a_method_that_raises_skip_test_as_off():
    text = (
        "class TestX:\n    def test_a(self):\n        raise unittest.SkipTest('no')\n"
    )
    assert listTestNames(text)[0].get("isOff") is True


def test_marks_each_method_of_a_skipped_class_as_off():
    text = "@unittest.skip('no')\nclass TestX:\n    def test_a(self):\n        pass\n"
    assert listTestNames(text)[0].get("isOff") is True


def test_marks_each_test_of_a_module_with_a_skip_mark_as_off():
    text = "pytestmark = [pytest.mark.skip]\n\n\ndef test_a():\n    pass\n"
    assert listTestNames(text)[0].get("isOff") is True


def test_marks_each_test_of_a_module_that_sets_test_to_false_as_off():
    text = "__test__ = False\n\n\ndef test_a():\n    pass\n"
    assert listTestNames(text)[0].get("isOff") is True


def test_prints_the_test_names_of_each_text_from_stdin():
    testFile = Path(__file__)
    script = testFile.with_name("listPythonTestNames.py")
    request = json.dumps({"texts": {"test_one.py": "def test_a():\n    pass\n"}})
    command = [sys.executable, "-B", str(script)]
    result = subprocess.run(command, input=request, capture_output=True, text=True)
    assert json.loads(result.stdout) == {"test_one.py": [{"name": "test_a", "line": 1}]}
