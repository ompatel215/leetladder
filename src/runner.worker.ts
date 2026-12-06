// Classic worker: loads Pyodide from the CDN and runs a Solution against test cases.
declare function importScripts(...urls: string[]): void
declare function loadPyodide(): Promise<any>

importScripts('https://cdn.jsdelivr.net/pyodide/v0.29.5/full/pyodide.js')

const HARNESS = `
import json, copy, traceback
def __run(code, fn, tests_json, compare, design):
    ns = {}
    exec("from typing import *\\nfrom collections import *\\nimport heapq, math, bisect", ns)
    try:
        exec(code, ns)
        target = ns[fn] if design else getattr(ns["Solution"](), fn)
    except Exception:
        return json.dumps({"error": traceback.format_exc(limit=0).strip(), "results": []})
    def norm(x):
        if compare == "sorted": return sorted(x)
        if compare == "nested-sorted": return sorted(sorted(i) for i in x)
        return x
    results = []
    for t in json.loads(tests_json):
        try:
            if design:  # replay ops on one instance; the constructor's result is null like LeetCode's
                obj = target(*t["args"][0])
                got = [None] + [getattr(obj, op)(*a) for op, a in zip(t["ops"][1:], t["args"][1:])]
            else:
                got = target(*copy.deepcopy(t["args"]))
            try: ok = norm(got) == norm(t["expected"])
            except Exception: ok = False
            results.append({"pass": ok, "got": got})
        except Exception as e:
            results.append({"pass": False, "got": None, "error": f"{type(e).__name__}: {e}"})
    return json.dumps({"results": results}, default=repr)
`

const ready = loadPyodide().then(async py => {
  await py.runPythonAsync(HARNESS)
  return py
})
ready.then(
  () => postMessage({ type: 'ready' }),
  e => postMessage({ type: 'ready', loadError: String(e) }),
)

onmessage = async e => {
  const py = await ready
  const { code, fn, tests, compare, design } = e.data
  let stdout = ''
  py.setStdout({ batched: (s: string) => (stdout += s + '\n') })
  const out = JSON.parse(py.globals.get('__run')(code, fn, JSON.stringify(tests), compare, design))
  postMessage({ type: 'result', ...out, stdout })
}
