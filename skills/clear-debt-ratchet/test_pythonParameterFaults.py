import ast

from pythonParameterFaults import listParameterFaults


def test_a_test_method_of_a_plain_test_class_with_a_parameter_is_a_fault():
    source = "class TestA:\n    def test_a(self, tmp_path):\n        pass\n"
    faults = listParameterFaults(ast.parse(source))
    assert faults == [{"line": 2, "kind": "parameter", "name": "TestA.test_a"}]


def test_a_test_method_with_only_self_is_no_fault():
    source = "class TestA:\n    async def test_a(self):\n        pass\n"
    assert listParameterFaults(ast.parse(source)) == []
