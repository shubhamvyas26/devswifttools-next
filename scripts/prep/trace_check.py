import json, os, subprocess, sys, tempfile, textwrap, unittest

HERE = os.path.dirname(os.path.abspath(__file__))


def run(src, call, args, expect=None):
    with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False) as f:
        f.write(textwrap.dedent(src))
    req = {"file": f.name, "call": call, "args": args}
    if expect is not None:
        req["expect"] = expect
    p = subprocess.run([sys.executable, os.path.join(HERE, "trace.py")] + (["--check"] if expect is not None else []), input=json.dumps(req),
                       capture_output=True, text=True)
    os.unlink(f.name)
    return p


def steps(src, call, args):
    p = run(src, call, args)
    assert p.returncode == 0, p.stderr
    return json.loads(p.stdout)["steps"]


class T(unittest.TestCase):
    def test_encoding(self):
        s = steps("""
            def f():
                a = {1, 3, 2}
                b = {1: 'x'}
                c = (1, 2)
                d = float('inf')
                e = object
                return 0
        """, "f", [])
        v = s[-1]["vars"]
        self.assertEqual(v["a"], {"$set": [1, 2, 3]})
        self.assertEqual(v["b"], {"1": "x"})
        self.assertEqual(v["c"], [1, 2])
        self.assertEqual(v["d"], "inf")
        self.assertEqual(v["e"], repr(object))

    def test_long_container(self):
        s = steps("def f():\n    a = list(range(100))\n    return 0\n", "f", [])
        self.assertEqual(len(s[-1]["vars"]["a"]), 61)
        self.assertEqual(s[-1]["vars"]["a"][-1], "…")

    def test_too_long(self):
        p = run("def f():\n    while True:\n        pass\n", "f", [])
        self.assertEqual(p.returncode, 2)
        self.assertIn("trace too long (>400 steps): use a smaller example", p.stderr)

    def test_recursion_depth(self):
        s = steps("def f(n):\n    if n == 0:\n        return 0\n    return f(n - 1)\n", "f", [1])
        self.assertEqual({x["depth"] for x in s}, {0, 1})

    def test_changed_and_ret(self):
        s = steps("def f():\n    a = 1\n    b = 2\n    b = 3\n    return a\n", "f", [])
        self.assertEqual(s[1]["changed"], ["a"])
        self.assertEqual(s[2]["changed"], ["b"])
        self.assertEqual(s[3]["changed"], ["b"])
        self.assertEqual(s[-1]["ret"], 1)

    def test_check_mode(self):
        src = "def f(x):\n    return x + 1\n"
        self.assertEqual(run(src, "f", [1], expect=2).returncode, 0)
        self.assertEqual(run(src, "f", [1], expect=3).returncode, 1)


if __name__ == "__main__":
    unittest.main()
