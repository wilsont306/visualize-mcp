// Runs Python for code blocks: Pyodide (CPython compiled to WebAssembly), fetched from a CDN as soon as a lesson with code
// opens (about 13 MB, too big to inline). The server lists its domain in the page's content security policy. Python loads
// and runs in a worker, so the lesson does not stand still for the seconds it takes to load, and a loop that never ends can
// be stopped after a few more. It also keeps the code away from the page: Python can reach all that JavaScript can where
// it runs, and on the page that would be the student's answers and what is sent in their name. So where no worker can be
// made there is no Python, and the lesson's own way without it is offered.

const VERSION = '314.0.8';
export const PYTHON = {
  base: `https://cdn.jsdelivr.net/npm/pyodide@${VERSION}/`,
  domains: ['https://cdn.jsdelivr.net'],
};

// For the worker, which gets their source text: load Pyodide once, then run each piece of
// code in fresh globals, collecting what it prints. input() is refused with a message rather than left waiting for a
// keyboard the page does not have. They use nothing outside themselves but their arguments.
async function pyReady(state, base) {
  if (!state.py) {
    const { loadPyodide } = await import(base + 'pyodide.mjs');
    state.py = await loadPyodide({ indexURL: base });
    state.py.setStdin({
      stdin: () => {
        throw new Error('input() does not work here. Put the values in the code instead.');
      },
    });
  }
  return state.py;
}
// A traceback without Pyodide's own frames: from the first line of the student's code to the error.
function pyTidy(message) {
  const lines = String(message).trimEnd().split('\n');
  const from = lines.findIndex((l) => l.includes('File "<exec>"'));
  return (from >= 0 ? ['Traceback (most recent call last):', ...lines.slice(from)] : lines.slice(-1)).join('\n');
}
// Ends a run's output. Sends on what waits for a newline, in Python's buffers and in Pyodide's: without it, the last line
// of print(n, end=' ') shows at the start of the next run instead of this one. Then puts back sys.stdout and sys.stderr
// if the code replaced them, so the next run prints as usual. A replacement is not flushed: its flush would be the
// code's own, run here with no time limit.
function pyFlush(p, state) {
  try {
    state.flush ??= p.runPython(
      `import sys, os
def flush():
    for f in (sys.__stdout__, sys.__stderr__):
        try:
            f.flush()
        except Exception:  # closed by the code
            pass
    for fd in (1, 2):
        try:
            os.fsync(fd)
        except Exception:
            pass
    sys.stdout, sys.stderr = sys.__stdout__, sys.__stderr__
flush`,
      { globals: p.globals.get('dict')(), filename: '<flush>' },
    );
    state.flush();
  } catch {
    // Python itself has failed: the run already says so.
  }
}
async function pyRun(state, base, code) {
  const p = await pyReady(state, base);
  let out = '';
  p.setStdout({ batched: (s) => (out += s + '\n') });
  p.setStderr({ batched: (s) => (out += s + '\n') });
  const globals = p.globals.get('dict')();
  let end = {};
  try {
    await p.runPythonAsync(code, { globals });
  } catch (err) {
    end = { error: pyTidy(err.message) };
  } finally {
    globals.destroy();
  }
  pyFlush(p, state);
  return { out, ...end };
}

// The worker says it is up as soon as it starts, so a worker that cannot start at all (a strict sandbox, say) can be
// told apart from Python failing to load inside one that runs. Pyodide asks for a module worker, and knows a classic one
// by its importScripts. A classic one loads modules as well (import()), so that is hidden from it.
const WORKER = `self.importScripts = undefined;
${pyReady}
${pyTidy}
${pyFlush}
${pyRun}
const state = {};
postMessage({ up: true });
self.onmessage = async ({ data }) => {
  try {
    if (data.load) {
      await pyReady(state, data.base);
      postMessage({ id: data.id, loaded: true });
    } else postMessage({ id: data.id, ...(await pyRun(state, data.base, data.code)) });
  } catch (err) {
    postMessage({ id: data.id, fail: String(err && err.message ? err.message : err) });
  }
};
`;

// Returns run(code) -> { out, error?, timedOut? }. Rejects when Python itself cannot be loaded, or with crashed when it
// breaks while code runs; either way the next run tries again, in a new worker.
export function createRunner({ timeout = 5000, loadTimeout = 90000, base = PYTHON.base } = {}) {
  let worker = null;
  let loading = null;
  let ids = 0;
  const waiting = new Map();

  function stop(reason) {
    worker?.terminate();
    worker = null;
    loading = null;
    for (const { reject } of waiting.values()) reject(reason);
    waiting.clear();
  }
  function ask(message, ms) {
    const id = ++ids;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        waiting.delete(id);
        stop(new Error('timed out'));
        reject(Object.assign(new Error('timed out'), { timedOut: true }));
      }, ms);
      waiting.set(id, {
        resolve: (v) => (clearTimeout(timer), resolve(v)),
        reject: (e) => (clearTimeout(timer), reject(e)),
      });
      worker.postMessage({ id, base, ...message });
    });
  }
  // Starts a worker and loads Python in it. A worker that cannot start rejects with noWorker; Python failing to load in
  // a worker that runs (a network blip, a blocked CDN) rejects without it.
  function startWorker(type) {
    let w;
    try {
      const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
      w = new Worker(url, { type });
      URL.revokeObjectURL(url);
    } catch (err) {
      return Promise.reject(Object.assign(new Error(err.message), { noWorker: true }));
    }
    worker = w;
    let up = false;
    w.onmessage = ({ data }) => {
      if (data.up) {
        up = true;
        return;
      }
      const waiter = waiting.get(data.id);
      if (!waiter) return;
      waiting.delete(data.id);
      if (data.fail) waiter.reject(new Error(data.fail));
      else waiter.resolve(data);
    };
    w.onerror = (e) => {
      e.preventDefault?.();
      if (worker === w) stop(Object.assign(new Error(e.message || 'the Python worker failed'), { noWorker: !up }));
    };
    return ask({ load: true }, loadTimeout);
  }

  // The kinds of worker, each tried only where the one before it cannot start. In a frame with an origin of its own (a
  // sandbox without allow-same-origin) a module worker cannot, and a classic one can.
  let kinds = typeof Worker === 'undefined' ? [] : ['module', 'classic'];
  async function run(code) {
    while (kinds.length) {
      if (!worker) loading = startWorker(kinds[0]);
      try {
        await loading;
        break;
      } catch (err) {
        stop(err); // a worker whose Python did not load is not kept: the next run starts afresh
        if (err.timedOut) throw new Error('Python took too long to load. Check the connection and try again.');
        if (!err.noWorker) throw err;
        kinds = kinds.slice(1);
        if (!kinds.length) console.warn(`[python] no worker here, so no Python: ${err.message}`);
      }
    }
    if (!kinds.length) throw new Error('Python can’t run in this app.');
    try {
      return await ask({ code }, timeout);
    } catch (err) {
      if (err.timedOut) return { out: '', error: `Stopped after ${timeout / 1000} seconds. The code may loop forever. Python restarts on the next run.`, timedOut: true };
      // Python broke while the code ran, through no fault of the code: nothing to mark. This worker is not kept (a
      // Python that failed once fails every call after), so the next run starts a new one.
      stop(err);
      throw Object.assign(new Error(`Python stopped. It said “${String(err.message).replace(/\.$/, '')}”. Run it again to start Python afresh.`), { crashed: true });
    }
  }
  // One run at a time, each from the end of the one before: Python has one place to print to, so two at once would mix
  // what they print, and the seconds a run has are its own.
  let last = Promise.resolve();
  return (code) => {
    const next = () => run(code);
    return (last = last.then(next, next));
  };
}
