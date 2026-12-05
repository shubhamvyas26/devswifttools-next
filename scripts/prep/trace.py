"""Trace one call of a solution file. stdin: {file, call, args[, expect]}; stdout: {steps}.
With --check, runs the call untraced and exits 1 if the result != expect."""
import json, math, sys

MAX_STEPS, MAX_ITEMS = 400, 60
MARK = "# --- tests ---"


def enc(v):
    if v is None or isinstance(v, (str, bool, int)):
        return v
    if isinstance(v, float):
        return "inf" if v == math.inf else "-inf" if v == -math.inf else "nan" if v != v else v
    if isinstance(v, (list, tuple)):
        return [enc(x) for x in v[:MAX_ITEMS]] + (["…"] if len(v) > MAX_ITEMS else [])
    if isinstance(v, dict):  # Counter/defaultdict are dict subclasses
        items = list(v.items())
        out = {str(k): enc(x) for k, x in items[:MAX_ITEMS]}
        if len(items) > MAX_ITEMS:
            out["…"] = "…"
        return out
    if isinstance(v, (set, frozenset)):
        try:
            s = sorted(v)
        except TypeError:
            s = sorted(v, key=repr)
        return {"$set": [enc(x) for x in s[:MAX_ITEMS]] + (["…"] if len(s) > MAX_ITEMS else [])}
    return repr(v)


def main():
    req = json.load(sys.stdin)
    path = req["file"]
    src = open(path).read().split(MARK)[0]
    ns = {"__name__": "solution"}
    exec(compile(src, path, "exec"), ns)
    fn = ns[req["call"]]
    if "--check" in sys.argv:
        # JSON round-trip so tuples compare equal to the expected lists
        sys.exit(0 if json.loads(json.dumps(fn(*req["args"]))) == req["expect"] else 1)

    steps, stack, prev = [], [], {}

    def record(frame, ret=None, is_ret=False):
        vars_ = {k: enc(v) for k, v in frame.f_locals.items()}
        old = prev.get(frame, {})
        s = {"line": frame.f_lineno, "depth": stack.index(frame), "vars": vars_,
             "changed": [k for k, v in vars_.items() if k not in old or old[k] != v]}
        if is_ret:
            s["ret"] = enc(ret)
        prev[frame] = vars_
        steps.append(s)
        if len(steps) > MAX_STEPS:
            sys.settrace(None)
            print("trace too long (>400 steps): use a smaller example", file=sys.stderr)
            sys.exit(2)

    def local(frame, event, arg):
        if event == "line":
            record(frame)
        elif event == "return":
            record(frame, arg, True)
            stack.remove(frame)
        return local

    def glob(frame, event, arg):
        if event == "call" and frame.f_code.co_filename == path:
            stack.append(frame)
            return local

    sys.settrace(glob)
    try:
        fn(*req["args"])
    finally:
        sys.settrace(None)
    json.dump({"steps": steps}, sys.stdout)


main()
