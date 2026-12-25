"""Render the narrator: every line in src/shared/lines.js and src/pakjes/lines.js and every name in
src/shared/names.js becomes an mp3 in public/stem/.

  pip install sherpa-onnx numpy        (also needs node and ffmpeg)
  python scripts/stem.py path/to/sherpa-onnx-supertonic-3-tts-int8-2026-05-11 \
         [path/to/sherpa-onnx-whisper-small] [--alles]

The model is Supertonic 3, from the tts-models release of k2-fsa/sherpa-onnx.
With the Whisper model (asr-models release) each sentence gets several takes and
the clearest one is kept; without it you get the first take.
Only clips whose text changed are rendered again, unless you pass --alles.
"""
import difflib, hashlib, json, os, re, struct, subprocess, sys, tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "stem"
STAMP = ROOT / "scripts" / "stem.json"
# The narrator: mostly voice 8, with some of the deeper voice 9, at a calm pace.
VOICE = {8: 0.75, 9: 0.25}
STEPS = 24
# Close and warm, like someone telling a story next to you. No echo, no pitch
# tricks: those are what make a voice sound synthetic.
FX = ("silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
      "silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
      "highpass=f=55,equalizer=f=170:t=q:w=0.8:g=3.5,equalizer=f=3200:t=q:w=1:g=-1.5,treble=g=-2.5:f=7000,"
      "acompressor=threshold=-22dB:ratio=2.5:attack=8:release=160,"
      "apad=pad_dur=0.2,loudnorm=I=-17:TP=-1.5:LRA=11,aresample=44100")
VERSION = "2"

# Spellings that make the voice say a word the way we want it.
SAY = {"Cupido": "Kupido", "Jinnie": "Djinnie"}
PAUSE = 0.45  # seconds between sentences

tts = None
listener = None
TAKES = 5

def blend(model, target):
    """voice.bin is six sizes, then two float tables with one row per voice."""
    import numpy as np
    raw = (Path(model) / "voice.bin").read_bytes()
    size = struct.unpack("<6q", raw[:48])
    data = np.frombuffer(raw[48:], dtype="<f4")
    split = size[0] * size[1] * size[2]
    out = raw[:48]
    for table in (data[:split].reshape(size[:3]).copy(), data[split:].reshape(size[3:]).copy()):
        table[0] = sum(w * table[i] for i, w in VOICE.items())
        out += table.astype("<f4").tobytes()
    Path(target).write_bytes(out)

def load(model, style, ears):
    global tts, listener
    import sherpa_onnx as so
    f = lambda name: str(Path(model) / name)
    tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=1, supertonic=so.OfflineTtsSupertonicModelConfig(
        duration_predictor=f("duration_predictor.int8.onnx"), text_encoder=f("text_encoder.int8.onnx"),
        vector_estimator=f("vector_estimator.int8.onnx"), vocoder=f("vocoder.int8.onnx"),
        tts_json=f("tts.json"), unicode_indexer=f("unicode_indexer.bin"), voice_style=style))))
    if ears:
        e = lambda name: str(next(Path(ears).glob(f"*{name}")))
        listener = so.OfflineRecognizer.from_whisper(encoder=e("encoder.int8.onnx"), decoder=e("decoder.int8.onnx"), tokens=e("tokens.txt"), language="nl", num_threads=1)

def best_take(text, g):
    """Every take is a little different, and some drift towards English. With a
    listener, speak again until it is understood, and keep the best take."""
    if not listener or len(text) < 12:
        return tts.generate(text, g)
    import numpy as np
    plain = lambda t: re.sub(r"[^a-zà-ü ]", "", t.lower().replace("hex", "heks").replace("30", "dertig").replace("cupido", "kupido")).strip()
    best = (-1, None)
    for _ in range(TAKES):
        audio = tts.generate(text, g)
        at = np.arange(0, len(audio.samples), audio.sample_rate / 16000)
        stream = listener.create_stream()
        stream.accept_waveform(16000, np.interp(at, np.arange(len(audio.samples)), audio.samples).astype(np.float32))
        listener.decode_stream(stream)
        score = difflib.SequenceMatcher(None, plain(text), plain(stream.result.text)).ratio()
        if score > best[0]:
            best = (score, audio)
        if score > 0.97:
            break
    return best[1]

def render(job):
    clip, text, speed = job
    import numpy as np
    import sherpa_onnx as so
    g = so.GenerationConfig()
    g.sid, g.num_steps = 0, STEPS
    g.extra["lang"] = "nl"
    for word, spoken in SAY.items():
        text = text.replace(word, spoken)
    # Sentence by sentence, with room to breathe. Very short ones stay with
    # the next: on their own they come out rushed. Shorter also means slower.
    parts = []
    for bit in re.findall(r"[^.!?:]+[.!?:]+", text):
        if parts and len(parts[-1]) < 22:
            parts[-1] += bit
        else:
            parts.append(bit)
    samples = []
    for part in parts:
        part = part.strip()
        g.speed = speed if len(part) > 45 else speed * 0.93
        audio = best_take(part, g)
        x = np.array(audio.samples, dtype=np.float32)
        loud = np.flatnonzero(np.abs(x) > 0.01)
        x = x[max(0, loud[0] - 800):loud[-1] + 3000]
        samples += [x, np.zeros(int(audio.sample_rate * PAUSE), dtype=np.float32)]
    target = OUT / f"{clip}.mp3"
    target.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(audio.sample_rate), "-ac", "1", "-i", "-",
                    "-af", FX, "-ac", "1", "-b:a", "64k", "-map_metadata", "-1", str(target)],
                   input=np.concatenate(samples[:-1]).tobytes(), check=True)
    return clip

def main():
    model = sys.argv[1]
    ears = sys.argv[2] if len(sys.argv) > 2 and sys.argv[2] != "--alles" else None
    js = ("import{LINES}from'./src/shared/lines.js';import{LINES as P}from'./src/pakjes/lines.js';import{NAMES,nameSlug}from'./src/shared/names.js';"
          "console.log(JSON.stringify({l:{...LINES,...P},n:NAMES.map(n=>[nameSlug(n),n])}))")
    data = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=ROOT))
    jobs = [(f"{k}.{i}", t, 0.82) for k, v in data["l"].items() for i, t in enumerate(v)]
    jobs += [(f"naam/{slug}", name + ".", 0.88) for slug, name in data["n"]]
    stamps = {c: hashlib.sha1(f"{VERSION}|{t}|{s}".encode()).hexdigest()[:10] for c, t, s in jobs}
    old = {} if "--alles" in sys.argv or not STAMP.exists() else json.loads(STAMP.read_text())
    todo = [j for j in jobs if old.get(j[0]) != stamps[j[0]] or not (OUT / f"{j[0]}.mp3").exists()]
    with tempfile.TemporaryDirectory() as tmp:
        style = str(Path(tmp) / "voice.bin")
        blend(model, style)
        with ProcessPoolExecutor(os.cpu_count(), initializer=load, initargs=(model, style, ears)) as pool:
            for clip in pool.map(render, todo):
                old[clip] = stamps[clip]  # so an interrupted run can continue
                STAMP.write_text(json.dumps(old, indent=0, sort_keys=True) + "\n")
    for f in OUT.rglob("*.mp3"):
        if str(f.relative_to(OUT))[:-4] not in stamps:
            f.unlink()  # line no longer exists
    STAMP.write_text(json.dumps(stamps, indent=0, sort_keys=True) + "\n")
    print(f"{len(todo)} van {len(jobs)} opnames gemaakt")

if __name__ == "__main__":
    main()
