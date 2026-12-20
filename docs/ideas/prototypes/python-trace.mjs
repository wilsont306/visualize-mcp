// Scratch prototype: does sys.settrace work in Pyodide 314, and what does a Python-Tutor-style trace look like?
const base = process.argv[2];
const { loadPyodide } = await import(base + 'pyodide.mjs');
const py = await loadPyodide({ indexURL: base });
const TRACER = `
import sys, json, io, contextlib
def _snap(v, heap, seen):
    t = type(v)
    if v is None or t in (int, float, bool, str): return ['val', repr(v)]
    i = id(v)
    if i not in seen:
        seen.add(i)
        if t in (list, tuple): heap[i] = [t.__name__, [_snap(x, heap, seen) for x in v]]
        elif t is dict: heap[i] = ['dict', [[_snap(k, heap, seen), _snap(x, heap, seen)] for k, x in v.items()]]
        else: heap[i] = [t.__name__, repr(v)[:60]]
    return ['ref', i]
def trace_run(src, limit=300):
    steps, out = [], io.StringIO()
    code = compile(src, '<learner>', 'exec')
    def tr(frame, event, arg):
        if frame.f_code.co_filename != '<learner>': return None
        if event in ('line', 'return', 'exception'):
            if len(steps) >= limit: raise RuntimeError('too many steps')
            heap, seen, frames, f = {}, set(), [], frame
            while f and f.f_code.co_filename == '<learner>':
                frames.append({'fn': f.f_code.co_name, 'vars': {k: _snap(v, heap, seen) for k, v in f.f_locals.items() if not k.startswith('__')}})
                f = f.f_back
            steps.append({'line': frame.f_lineno, 'event': event, 'frames': frames[::-1], 'heap': heap, 'out': out.getvalue()})
        return tr
    g = {'__name__': '__main__'}
    err = None
    with contextlib.redirect_stdout(out):
        sys.settrace(tr)
        try: exec(code, g)
        except Exception as e: err = f'{type(e).__name__}: {e}'
        finally: sys.settrace(None)
    return json.dumps({'steps': steps, 'error': err})
`;
py.runPython(TRACER);
const src = `a = [1, 2]
b = a
b.append(3)
def total(xs):
    s = 0
    for x in xs:
        s += x
    return s
print(total(a))`;
const res = JSON.parse(py.globals.get('trace_run')(src));
console.log('steps:', res.steps.length, 'error:', res.error);
for (const s of res.steps) console.log(s.line, s.event, JSON.stringify(s.frames.map(f => [f.fn, f.vars])), Object.keys(s.heap).length ? JSON.stringify(Object.values(s.heap)) : '', JSON.stringify(s.out));
