// Classic worker: loads Pyodide and runs the shared judge (src/harness.py). Pyodide is served from our
// own origin (copied from the pinned npm package by `npm run pyodide`), not a CDN.
// The judge's source arrives in the first message (classic workers can't import modules).
declare function importScripts(...urls: string[]): void
declare function loadPyodide(opts: { indexURL: string }): Promise<any>

importScripts('/pyodide/pyodide.js')

let py: Promise<any>

onmessage = async e => {
  if (e.data.type === 'init') {
    py = loadPyodide({ indexURL: '/pyodide/' }).then(async p => {
      await p.runPythonAsync(e.data.harness)
      return p
    })
    py.then(
      () => postMessage({ type: 'ready' }),
      err => postMessage({ type: 'ready', loadError: String(err) }),
    )
    return
  }
  const p = await py
  const { code, problem, stage } = e.data
  let stdout = ''
  // Only the hand-written tests show print() output; random/big runs would flood it.
  p.setStdout({ batched: (s: string) => stage === 'tests' && (stdout += s + '\n') })
  try {
    const out = JSON.parse(p.globals.get('judge')(code, JSON.stringify(problem), stage))
    postMessage({ type: 'result', ...out, stdout })
  } catch (err) {
    // A crash outside the user's code (e.g. a broken generator); reply so the run doesn't hang.
    postMessage({ type: 'result', judgeError: String(err) })
  }
}
