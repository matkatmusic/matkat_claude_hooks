import ast

from pythonTestSwitches import containsOffSwitch


def test_finds_a_module_skip_call_inside_an_if():
    tree = ast.parse("if True:\n    pytest.skip('no', allow_module_level=True)\n")
    assert containsOffSwitch(tree.body)


def test_ignores_a_skip_call_inside_a_function():
    tree = ast.parse("def test_a():\n    pytest.skip('no')\n")
    assert not containsOffSwitch(tree.body)
