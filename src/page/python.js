// Runs Python in the page, for code blocks: Pyodide (CPython compiled to WebAssembly), fetched from a CDN the first
// time a student runs code (about 13 MB, too big to inline). The server lists its domain in the page's content security
// policy. Code runs in a worker, so a loop that never ends can be stopped after a few seconds without freezing the
// lesson. Where a worker cannot be made, it runs on the page itself, and is stopped at its next line or jump once the
// time is up, even if it catches the stop; a loop outside the student's own code, such as sum(itertools.count()) in C,
// runs on.
import { straighten } from './answers.js';

const VERSION = '314.0.8';
export const PYTHON = {
  base: `https://cdn.jsdelivr.net/npm/pyodide@${VERSION}/`,
  domains: ['https://cdn.jsdelivr.net'],
};

// Shared by the worker and the page (the worker gets their source text): load Pyodide once, then run each piece of
// code in fresh globals, collecting what it prints. input() is refused with a message rather than left waiting for a
// keyboard the page does not have. They use nothing outside themselves but their arguments.
async function pyReady(state, base) {
  if (!state.py) {
    const { loadPyodide } = await import(base + 'pyodide.mjs');
    state.py = await loadPyodide({ indexURL: base });
    state.py.setStdin({
      stdin: () => {
        throw new Error('input() does not work here: put the values in the code instead.');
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
// Runs the code with a time limit, where there is no worker to stop: a sys.monitoring callback, called at each new line
// and each jump in the student's code, stops it once limit seconds have passed. Unlike a trace function, which Python
// drops the first time it raises, the callback stays: a loop that catches the stop (a bare except) is stopped again at
// its next line or jump. Returns true if it was stopped. Its own code is in "<limit>", so a traceback still starts at
// the student's code.
function pyTimed(p, state) {
  state.timed ??= p.runPython(
    `import sys, time
class Stopped(BaseException):
    pass
def timed(src, g, limit):
    m = sys.monitoring
    end = time.monotonic() + limit
    def check(code, *where):
        if code.co_filename != '<exec>':
            return m.DISABLE  # not the student's code: not called here again
        if time.monotonic() > end:
            raise Stopped()
    tool = m.PROFILER_ID
    m.use_tool_id(tool, 'time limit')
    try:
        m.register_callback(tool, m.events.LINE, check)
        m.register_callback(tool, m.events.JUMP, check)
        m.set_events(tool, m.events.LINE | m.events.JUMP)
        exec(compile(src, '<exec>', 'exec'), g)
    except Stopped as stop:
        # Code that kept catching the stop and raising again leaves a chain of exceptions, each the context of the
        # next. Freed in one go, a long chain overflows the browser's stack and ends Pyodide: free it link by link.
        while stop is not None:
            older = stop.__context__
            stop.__context__ = None
            stop = older
        return True
    finally:
        m.set_events(tool, 0)
        m.register_callback(tool, m.events.LINE, None)
        m.register_callback(tool, m.events.JUMP, None)
        m.free_tool_id(tool)
    return False
timed`,
    { globals: p.globals.get('dict')(), filename: '<limit>' },
  );
  return state.timed;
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
// limit: seconds to stop the code after, on the page (in a worker, the worker is stopped instead).
async function pyRun(state, base, code, limit = 0) {
  const p = await pyReady(state, base);
  let out = '';
  p.setStdout({ batched: (s) => (out += s + '\n') });
  p.setStderr({ batched: (s) => (out += s + '\n') });
  const globals = p.globals.get('dict')();
  let end = {};
  try {
    if (!limit) await p.runPythonAsync(code, { globals });
    else if (pyTimed(p, state)(code, globals, limit)) end = { error: `Stopped after ${limit} seconds: the code may loop forever.`, timedOut: true };
  } catch (err) {
    end = { error: pyTidy(err.message) };
  } finally {
    globals.destroy();
  }
  pyFlush(p, state);
  if (end.timedOut) {
    // It may have printed all that time, megabytes of it, maybe on one line: keep its first 20 lines, at most 400
    // characters (not half an emoji), so the stop shows just below them.
    let head = out.slice(0, 400);
    if (/[\ud800-\udbff]$/.test(head)) head = head.slice(0, -1);
    head = head.split('\n', 20).join('\n');
    if (out.length > head.length + 1) out = `${head}${out[head.length] === '\n' ? '\n' : ''}…\n`;
  }
  return { out, ...end };
}

// The worker says it is up as soon as it starts, so a worker that cannot start at all (a strict sandbox, say) can be
// told apart from Python failing to load inside one that runs.
const WORKER = `${pyReady}
${pyTidy}
${pyTimed}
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
  let onPage = null; // the fallback: run(code) on the page itself, once Python has loaded there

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
  function startWorker() {
    let w;
    try {
      const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }));
      w = new Worker(url, { type: 'module' }); // Pyodide runs only in module workers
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
  async function pageRunner() {
    if (!onPage) {
      onPage = (async () => {
        const state = {};
        await pyReady(state, base);
        return (code) => pyRun(state, base, code, timeout / 1000);
      })().catch((err) => {
        onPage = null;
        throw err;
      });
    }
    return onPage;
  }

  let useWorker = typeof Worker !== 'undefined';
  return async function run(code) {
    if (useWorker) {
      if (!worker) loading = startWorker();
      const started = loading;
      try {
        await started;
      } catch (err) {
        if (loading === started) stop(err); // a worker whose Python did not load is not kept: the next run starts afresh
        if (err.timedOut) throw new Error('Python took too long to load. Check the connection and try again.');
        if (!err.noWorker) throw err;
        if (useWorker) console.warn(`[python] no worker here, so Python runs on the page: ${err.message}`);
        useWorker = false;
      }
    }
    if (!useWorker) return (await pageRunner())(code);
    try {
      return await ask({ code }, timeout);
    } catch (err) {
      if (err.timedOut) return { out: '', error: `Stopped after ${timeout / 1000} seconds: the code may loop forever. Python restarts on the next run.`, timedOut: true };
      // Python broke while the code ran, through no fault of the code: nothing to mark. This worker is not kept (a
      // Python that failed once fails every call after), so the next run starts a new one.
      stop(err);
      throw Object.assign(new Error(`Python stopped: ${String(err.message).replace(/\.$/, '')}. Run it again to start Python afresh.`), { crashed: true });
    }
  };
}

// Output as it is compared: lines without trailing spaces, no blank lines at the end. A prediction is compared more
// loosely, ignoring all spaces, since "[1,2]" and "[1, 2]" mean the same to a student, and with the curly quotes a
// phone types as the straight ones Python printed. Capitals count: Python prints what it prints.
export const sameOutput = (a, b) => tidyOut(a) === tidyOut(b);
export const samePrediction = (typed, out) => tidyOut(straighten(typed, out)).replace(/\s+/g, '') === tidyOut(out).replace(/\s+/g, '');
function tidyOut(s) {
  const lines = String(s).replace(/\r\n?/g, '\n').split('\n').map((l) => l.trimEnd());
  while (lines.length && !lines.at(-1)) lines.pop();
  return lines.join('\n');
}
