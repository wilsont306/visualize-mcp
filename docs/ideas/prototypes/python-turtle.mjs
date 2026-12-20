const base = process.argv[2];
const { loadPyodide } = await import(base + 'pyodide.mjs');
const py = await loadPyodide({ indexURL: base });
let has;
try { py.runPython('import turtle'); has = 'yes'; } catch (e) { has = 'no: ' + e.message.split('\n').at(-2); }
console.log('stdlib turtle:', has);
try { py.runPython('import tkinter'); } catch (e) { console.log('tkinter:', e.message.split('\n').at(-2)); }
// A tiny recording turtle: the page would draw the segments as SVG, animated.
py.FS.writeFile('/home/pyodide/turtle.py', `
import math
_segs = []
class Turtle:
    def __init__(s): s.x = s.y = 0.0; s.h = 0.0; s.down = True; s.color = 'black'
    def forward(s, d):
        nx = s.x + d*math.cos(math.radians(s.h)); ny = s.y + d*math.sin(math.radians(s.h))
        if s.down: _segs.append((round(s.x,2), round(s.y,2), round(nx,2), round(ny,2), s.color))
        s.x, s.y = nx, ny
    def left(s, a): s.h += a
    def right(s, a): s.h -= a
    def penup(s): s.down = False
    def pendown(s): s.down = True
    def pencolor(s, c): s.color = c
    fd = forward; lt = left; rt = right
_t = Turtle()
def __getattr__(name): return getattr(_t, name)
`);
py.runPython(`import sys; sys.path.insert(0, '/home/pyodide')
import turtle
for i in range(5):
    turtle.forward(100); turtle.right(144)
import turtle as T
print(len(T._segs), T._segs[:2])`);
