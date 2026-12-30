"""Speaks every line with Kokoro (open weights, runs here), and writes build/<reel>.json (when each word is said, how
open the mouth is each frame) and build/<reel>.wav (voices, made-in-code sound effects and music)."""
import json, os, re, sys
import numpy as np, onnx, onnxruntime as ort, soundfile as sf
from kokoro_onnx import Kokoro
from scipy.signal import butter, sosfilt, resample

HERE = os.path.dirname(os.path.abspath(__file__)); BUILD = f"{HERE}/build"; os.makedirs(BUILD, exist_ok=True)
M = sys.argv[1]  # the folder with kokoro-v1.0.onnx and voices-v1.0.bin
SR, FPS = 24000, 30
DUR = "/encoder/Clip_output_0"  # how many 25 ms slices each phoneme gets
model = f"{M}/kokoro-dur.onnx"
if not os.path.exists(model):
    m = onnx.load(f"{M}/kokoro-v1.0.onnx")
    m.graph.output.append(onnx.helper.make_empty_tensor_value_info(DUR)); onnx.save(m, model)
sess = ort.InferenceSession(model, providers=["CPUExecutionProvider"])
k = Kokoro.from_session(sess, f"{M}/voices-v1.0.bin")
rng = np.random.default_rng(7)

def speak(text, v):
    words = [w for w in re.sub(r"\*", "", text).split()]
    ph = k.tokenizer.phonemize(" ".join(words), "en-us")
    toks = k.tokenizer.tokenize(ph); ph = "".join(c for c in ph if c in k.tokenizer.vocab)
    style = k.get_voice_style(v["voice"])[len(toks)]
    out, dur = sess.run(["audio", DUR], {"tokens": np.array([[0, *toks, 0]], np.int64), "style": np.asarray(style, np.float32).reshape(1, -1), "speed": np.array([v["speed"] / v["pitch"]], np.float32)})
    a = out.ravel(); dur = dur.ravel().astype(float); unit = len(a) / dur.sum()
    edges = np.concatenate([[0], np.cumsum(dur)]) * unit / SR
    spans, start = [], None
    for i, c in enumerate(ph + " "):
        if c == " ":
            if start is not None: spans.append([edges[start + 1], edges[i + 1]]); start = None
        elif start is None: start = i
    if len(spans) != len(words):  # words the phonemizer ran together: share the time out by letters
        s, e = spans[0][0], spans[-1][1]; n = np.cumsum([0] + [len(w) + 1 for w in words]); n = n / n[-1]
        spans = [[s + (e - s) * n[i], s + (e - s) * n[i + 1]] for i in range(len(words))]
        print("  shared out:", text)
    a = resample(a, int(len(a) / v["pitch"])); spans = np.array(spans) / v["pitch"]
    return tighten(a / (np.sqrt(np.mean(a[np.abs(a) > .02] ** 2)) + 1e-9) * 0.12, spans)

def tighten(a, spans, most=0.1, step=240):
    """Cuts the silence before the first and after the last sound, and shortens every pause between two sentences to `most` seconds."""
    n = len(a) // step; level = np.sqrt(np.convolve((a[:n * step].reshape(n, step) ** 2).mean(1), np.ones(3) / 3, "same")); loud = np.where(level > 0.006)[0]
    keep = [(max(0, loud[0] - 2), None)]
    for x, y in zip(loud, loud[1:]):
        if (y - x) * step / SR > most: half = int(most * SR / step / 2); keep[-1] = (keep[-1][0], x + half + 1); keep.append((y - half, None))
    keep[-1] = (keep[-1][0], min(n, loud[-1] + 4)); out, at = [], np.zeros(np.shape(spans))
    for x, y in keep:
        s = a[x * step:y * step].copy(); s[:120] *= np.linspace(0, 1, 120); s[-360:] *= np.linspace(1, 0, 360); out.append(s)
        at += np.clip(np.array(spans) * SR - x * step, 0, len(s)) # how much of what is kept comes before each word
    return np.concatenate(out), at / SR

t_ = lambda d: np.arange(int(d * SR)) / SR
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
def tone(f, d, dec, h=(1, .3)): t = t_(d); return sum(g * np.sin(2 * np.pi * f * (i + 1) * t) for i, g in enumerate(h)) * np.exp(-t * dec)
def seq(parts, d):
    o = np.zeros(int(d * SR))
    for at, s in parts:
        i = int(at * SR); s = s[:max(0, len(o) - i)]; o[i:i + len(s)] += s
    return o
def sfx(n):
    noise = lambda d: rng.normal(size=int(d * SR))
    if n == "whoosh": t = t_(.45); x = noise(.45); return .55 * (bp(x, 300, 1200) * (1 - t / .45) + bp(x, 1200, 5000) * t / .45) * np.sin(np.pi * t / .45) ** 2
    if n in ("slam", "boom"): t = t_(.8); return .8 * np.sin(2 * np.pi * (45 * t + 9 * (1 - np.exp(-t * 18)))) * np.exp(-t * 6) + .35 * bp(noise(.8), 80, 1800) * np.exp(-t * 16)
    if n == "stamp": t = t_(.3); return .6 * np.sin(2 * np.pi * (90 * t + 5 * (1 - np.exp(-t * 40)))) * np.exp(-t * 16) + .3 * bp(noise(.3), 600, 4000) * np.exp(-t * 40)
    if n == "pop": t = t_(.12); return .32 * np.sin(2 * np.pi * (420 * t + 1900 * t * t)) * np.exp(-t * 32)
    if n == "ding": return .16 * seq([(0, tone(1318, .8, 6)), (.07, tone(1760, .8, 6))], .9)
    if n == "sparkle": return .1 * seq([(i * .05, tone(f, .5, 9)) for i, f in enumerate([1046, 1318, 1568, 2093, 2637])], .9)
    if n == "buzz": t = t_(.32); return .13 * np.sign(np.sin(2 * np.pi * 130 * t)) * np.exp(-t * 5)
    if n == "bonk": return .5 * tone(210, .3, 18, (1, .6, .3)) + .2 * tone(640, .3, 30)
    if n == "horn": return .12 * tone(740, .45, 3, (1, .5, .4, .2))
    if n == "keys": return seq([(i * .036 + rng.random() * .012, .16 * bp(noise(.03), 1500, 6000) * np.exp(-t_(.03) * 130)) for i in range(18)], 1.2)
    if n == "ticks": return seq([(i * .05, .2 * tone(1500 + 40 * i, .04, 90)) for i in range(16)], 1.3)
    if n == "tick3": return seq([(i * .16, .3 * tone(900 + 200 * i, .1, 40)) for i in range(4)], 1.2)
    if n == "blips": return seq([(i * .062, .07 * tone([523, 587, 659, 784, 880, 1046][int(rng.integers(6))], .06, 45)) for i in range(28)], 1.9)
    if n == "rewind": t = t_(.7); return .12 * np.sin(2 * np.pi * (900 * t - 500 * t * t)) * (1 + np.sin(2 * np.pi * 18 * t)) * np.sin(np.pi * t / .7)
    if n == "riser": t = t_(.7); return .2 * bp(noise(.7), 700, 7000) * (t / .7) ** 5 + .06 * np.sin(2 * np.pi * (180 * t + 700 * t * t)) * (t / .7) ** 4
    if n == "smash":  # a hit, then the pieces landing
        t = t_(1.1); hit = .9 * np.sin(2 * np.pi * (42 * t + 12 * (1 - np.exp(-t * 20)))) * np.exp(-t * 6) + .5 * bp(noise(1.1), 200, 6000) * np.exp(-t * 14)
        return hit + seq([(.08 + rng.random() ** 1.4 * .8, .14 * rng.random() * tone(1800 + rng.random() * 3500, .12, 40)) for i in range(40)], 1.1)
    if n == "whip": t = t_(.2); return .3 * bp(noise(.2), 900, 7000) * np.sin(np.pi * t / .2) ** 3
    if n == "heart": thump = lambda f: .9 * np.sin(2 * np.pi * (f * t_(.22) + 4 * (1 - np.exp(-t_(.22) * 40)))) * np.exp(-t_(.22) * 18); return seq([(i * .85 + d, thump(f)) for i in range(3) for d, f in ((0, 52), (.2, 62))], 2.4)
    if n == "roll": t = t_(1.5); return .5 * bp(noise(1.5), 90, 900) * np.minimum(1, np.minimum(t * 8, (1.5 - t) * 5)) + seq([(i * .24, .25 * tone(170, .06, 60)) for i in range(6)], 1.5)  # wheels over the joints in the concrete
    if n == "scan": t = t_(.8); return .1 * np.sin(2 * np.pi * (700 * t + 500 * t * t)) * (1 + np.sin(2 * np.pi * 30 * t)) * np.sin(np.pi * t / .8)
    if n == "swaps": return seq([(i * .105, .2 * tone(520 * 2 ** (i / 7), .1, 26, (1, .4))) for i in range(8)], 1.2)
    if n == "lock": return .5 * seq([(0, sfx("stamp")), (0, .3 * tone(660, .7, 6, (1, .5, .3))), (.03, .3 * tone(990, .7, 6))], .9)
    raise KeyError(n)

def music(kind, d):
    bpm = [122, 128, 132][kind]; b = 60 / bpm
    roots = [[57, 53, 60, 55], [60, 57, 65, 67], [62, 58, 65, 60]][kind]; minor = [[1, 0, 0, 0], [0, 1, 0, 0], [1, 0, 0, 0]][kind]
    hz = lambda n: 440 * 2 ** ((n - 69) / 12); o = np.zeros(int((d + 3) * SR))
    def put(at, s):
        i = int(at * SR)
        if i < len(o): s = s[:len(o) - i]; o[i:i + len(s)] += s
    for beat in range(int(d / b) + 1):
        bar = beat // 4 % 4; r = roots[bar]; ch = [r, r + (3 if minor[bar] else 4), r + 7, r + 12]
        t = t_(.3)
        if beat % 2 == 0: put(beat * b, .5 * np.sin(2 * np.pi * (48 * t + 4 * (1 - np.exp(-t * 30)))) * np.exp(-t * 13))
        else: put(beat * b, .13 * bp(rng.normal(size=len(t)), 900, 5000) * np.exp(-t * 24))
        for h in (0, .5): put((beat + h) * b, .035 * bp(rng.normal(size=1200), 6000, 11000) * np.exp(-np.arange(1200) / 200))
        put(beat * b, .16 * tone(hz(r - 24), b, 4, (1, .4)))
        for j, h in enumerate((0, .5)): put((beat + h) * b, .075 * tone(hz(ch[(beat * 2 + j) * (3 if kind else 1) % 4] + 12), .5, 7, (1, .25, .12)))
    return o[:int(d * SR)]

cfg = json.load(open(f"{HERE}/reels.json"))
for name, reel in cfg["reels"].items():
    if "like" in reel: reel = {**cfg["reels"][reel["like"]], **reel}  # the same reel with something changed
    if len(sys.argv) > 2 and name not in sys.argv[2:]: continue
    t, lines, clips, cues = 0.0, [], [], []
    student = cfg["student"] or reel["student"]; voices = {**cfg["students"], **cfg["friends"], "sam": cfg["students"][student], "bot": cfg["voices"]["bot"]}
    # A reel is parts in an order. A part is the reel's own, or one that all reels share.
    parts = {**cfg["parts"], **reel.get("parts", {})}; own = [ln for part in reel["order"] for ln in parts[part]]
    for ln in own:
        a, spans = speak(ln.get("as", ln["say"]), {**voices[ln["who"]], **({"speed": ln["speed"]} if "speed" in ln else {})}); start = t; v = start + ln.get("lead", 0.02)
        shown = ln["say"].split(); hot = False; words = []
        for w, (s, e) in zip(shown, spans):
            hot = hot or w.startswith("*"); words.append({"w": w.replace("*", ""), "s": round(v + s, 3), "e": round(v + e, 3), "hot": hot})
            if w.endswith("*"): hot = False
        # A time is seconds into the line, "last" or "hot" (the last word, the first in *stars*), "end" (when the last word is over), or any word of the line.
        when = lambda at: start + at if not isinstance(at, str) else words[-1]["s"] if at == "last" else words[-1]["e"] if at == "end" else next(w["s"] for w in words if (w["hot"] if at == "hot" else w["w"].lower().startswith(at)))
        clips.append((v, a)); cues += [(when(at), n) for n, at in ln.get("sfx", [])]
        if lines and lines[-1]["shot"] != ln["shot"]: cues.append((max(0, start - .08), "whip"))
        if "cut" in ln: cues.append((start + ln["cut"][1] - .08, "whip"))
        t = max(v + len(a) / SR + ln.get("after", 0.08), start + ln.get("length", 0))
        lines.append({**ln, "fx": [[n, round(when(at), 3), *xy] for n, at, *xy in ln.get("fx", [])], "start": round(start, 3), "voice": round(v, 3), "voiceEnd": round(v + len(a) / SR, 3), "end": round(t, 3), "words": words})
    n = int(np.ceil(t * FPS)); L = int(n / FPS * SR); voice = np.zeros(L); fx = np.zeros(L)
    mouth = {w: np.zeros(n) for w in {"sam", "bot", *(ln["who"] for ln in own)}}
    for (v, a), ln in zip(clips, lines):
        i = int(v * SR); a = a[:L - i]; voice[i:i + len(a)] += a
        for f in range(n):
            s = int(f / FPS * SR) - i; seg = a[max(0, s):max(0, s + SR // FPS)]
            if len(seg): mouth[ln["who"]][f] = min(1, np.sqrt(np.mean(seg ** 2)) * 6)
    for at, s in cues:
        s = sfx(s); i = max(0, int(at * SR)); s = s[:max(0, L - i)]; fx[i:i + len(s)] += s
    env = np.convolve(np.abs(voice), np.ones(4800) / 4800, "same"); duck = 1 / (1 + 14 * env)
    bed = music(reel["music"], n / FPS); bed[:SR] *= np.linspace(.15, 1, SR) ** 2  # the hook's first word comes first
    mix = voice * 1.6 + fx * .45 + bed * .34 * duck
    mix[-4800:] *= np.linspace(1, 0, 4800); mix = np.tanh(mix * 1.15); mix = mix / np.abs(mix).max() * .93
    sf.write(f"{BUILD}/{name}.wav", mix, SR)
    json.dump({"name": name, "world": reel["world"], "student": student, "brand": cfg["brand"], **{key: reel[key] for key in ("sources", "page") if key in reel}, "fps": FPS, "frames": n, "lines": lines, "mouth": {w: [round(float(x), 2) for x in m] for w, m in mouth.items()}}, open(f"{BUILD}/{name}.json", "w"))
    print(name, f"{n / FPS:.1f}s", [f"{l['start']:.1f} {l['say'][:22]}" for l in lines])
