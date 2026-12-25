"""Render the narrator: every line in src/shared/lines.js and every name in
src/shared/names.js becomes an mp3 in public/stem/.

  pip install piper-tts numpy        (also needs node and ffmpeg)
  python scripts/stem.py path/to/nl_NL-pim-medium.onnx [--alles]

The voice is Piper's nl_NL-pim-medium (CC0 dataset). Only clips whose text
changed are rendered again, unless you pass --alles.
"""
import hashlib, json, os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "stem"
STAMP = ROOT / "scripts" / "stem.json"
# Slightly deeper than the original voice, with a little room around it.
FX = ("silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
      "silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
      "asetrate={rate}*0.94,aresample=22050,atempo=1.03,"
      "apad=pad_dur=0.25,aecho=0.85:0.6:38|71:0.13|0.08,"
      "loudnorm=I=-17:TP=-1.5:LRA=11,aresample=22050")
VERSION = "1"

# Spellings that make the voice say a word the way we want it.
SAY = {}

voice = None

def load(model):
    global voice
    from piper_tts import PiperVoice
    voice = PiperVoice.load(model)

def render(job):
    clip, text, speed = job
    import numpy as np
    from piper_tts import SynthesisConfig
    chunks = [c.audio_int16_array for c in voice.synthesize(text, SynthesisConfig(length_scale=speed, noise_scale=0.6, noise_w_scale=0.75))]
    rate = voice.config.sample_rate
    gap = np.zeros(int(rate * 0.42), dtype=np.int16)  # breathe between sentences
    audio = np.concatenate([x for c in chunks for x in (c, gap)][:-1])
    target = OUT / f"{clip}.mp3"
    target.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(rate), "-ac", "1", "-i", "-",
                    "-af", FX.format(rate=rate), "-ac", "1", "-b:a", "48k", "-map_metadata", "-1", str(target)],
                   input=audio.tobytes(), check=True)
    return clip

def main():
    model = sys.argv[1]
    js = ("import{LINES}from'./src/shared/lines.js';import{NAMES,nameSlug}from'./src/shared/names.js';"
          "console.log(JSON.stringify({l:LINES,n:NAMES.map(n=>[nameSlug(n),n])}))")
    data = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", js], cwd=ROOT))
    jobs = [(f"{k}.{i}", t, 1.12) for k, v in data["l"].items() for i, t in enumerate(v)]
    jobs += [(f"naam/{slug}", SAY.get(name, name) + ".", 1.2) for slug, name in data["n"]]
    stamps = {c: hashlib.sha1(f"{VERSION}|{t}|{s}".encode()).hexdigest()[:10] for c, t, s in jobs}
    old = {} if "--alles" in sys.argv or not STAMP.exists() else json.loads(STAMP.read_text())
    todo = [j for j in jobs if old.get(j[0]) != stamps[j[0]] or not (OUT / f"{j[0]}.mp3").exists()]
    with ProcessPoolExecutor(os.cpu_count(), initializer=load, initargs=(model,)) as pool:
        for _ in pool.map(render, todo, chunksize=4):
            pass
    for f in OUT.rglob("*.mp3"):
        if str(f.relative_to(OUT))[:-4] not in stamps:
            f.unlink()  # line no longer exists
    STAMP.write_text(json.dumps(stamps, indent=0, sort_keys=True) + "\n")
    print(f"{len(todo)} van {len(jobs)} opnames gemaakt")

if __name__ == "__main__":
    main()
