// Classic worker: loads Pyodide from the CDN and runs the shared judge (src/harness.py).
// The judge's source arrives in the first message (classic workers can't import modules).
declare function importScripts(...urls: string[]): void
declare function loadPyodide(): Promise<any>

importScripts('https://cdn.jsdelivr.net/pyodide/v0.29.5/full/pyodide.js')

let py: Promise<any>

onmessage = async e => {
  if (e.data.type === 'init') {
    py = loadPyodide().then(async p => {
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
