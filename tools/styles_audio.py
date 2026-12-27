#!/usr/bin/env python3
"""Narração da demo de estilos (StylesDemo): 4 falas da narradora + karaokê + teto de duração."""
import argparse, asyncio, importlib.util, json, math, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FPS = 30
_spec = importlib.util.spec_from_file_location("prep", ROOT / "tools" / "prep.py")
prep = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(prep)

LINES = [
    ("cn",     "Estilo cartoon: cabeça grande, contornos grossos e cores simples."),
    ("anime",  "Estilo anime: olhos enormes e emoção em cada detalhe."),
    ("comic",  "E estilo quadrinhos: tinta marcante e cores de capa de revista."),
    ("all",    "Três estilos, uma mesma ideia: personagens com vida própria."),
]
GAP, TAIL = 0.35, 0.9
VOICE = "pt-BR-FranciscaNeural"

def envelope(wav_path, frames):
    with wave.open(str(wav_path)) as wf:
        raw = wf.readframes(wf.getnframes()); ch, sr = wf.getnchannels(), wf.getframerate()
    import struct
    vals = struct.unpack(f"<{len(raw)//2}h", raw)
    if ch > 1:
        vals = [sum(vals[i:i+ch])/ch for i in range(0, len(vals)-ch+1, ch)]
    spf = max(1, int(sr / FPS)); amps, peak = [], 0.0
    for f in range(frames):
        seg = vals[f*spf:(f+1)*spf]
        rms = math.sqrt(sum(v*v for v in seg)/len(seg))/32768.0 if seg else 0.0
        amps.append(rms); peak = max(peak, rms)
    peak = peak or 1.0
    out, cur = [], 0.0
    for a in amps:
        t = min(1.0, a/peak*1.15)
        cur = t*0.55 + cur*0.45 if t > cur else t*0.35 + cur*0.65
        out.append(round(max(0.0, min(1.0, cur)), 3))
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max", type=float, default=30.0)
    args = ap.parse_args()
    pub = ROOT / "public"; pub.mkdir(exist_ok=True)
    tmp = pub / "_dialogo_tmp" / "styles"; tmp.mkdir(parents=True, exist_ok=True)
    wavs, lines_out, acc = [], [], 0.0
    for i, (focus, text) in enumerate(LINES):
        mp3, wav = tmp / f"s{i}.mp3", tmp / f"s{i}.wav"
        words_edge = asyncio.run(prep.gen(text, VOICE, mp3, rate="+8%"))
        prep.ff("-i", str(mp3), "-ar", "22050", "-ac", "1", str(wav))
        aud = prep.wav_dur(wav)
        words = []
        try:
            words = prep.align_to_script(text, prep.whisper_words(wav), aud*1000) or words_edge
        except Exception as e:
            print(f"whisper indisponível (fala{i}: {e})"); words = words_edge
        dur_f = int(math.ceil((aud + GAP) * FPS)); start = int(round(acc * FPS))
        lines_out.append({"focus": focus, "text": text, "startFrame": start, "durFrames": dur_f,
                          "audSec": round(aud, 3), "words": words, "amps": envelope(wav, dur_f)})
        wavs.append(wav); acc += aud + GAP
        print(f"fala{i} [{focus}] {aud:.2f}s", flush=True)
    total_sec = acc - GAP + TAIL
    assert total_sec <= args.max + 0.05, f"estourou o teto de {args.max:g}s: {total_sec:.2f}s"
    inputs, filt = [], []
    for i, wav in enumerate(wavs):
        inputs += ["-i", str(wav)]
        filt.append(f"[{i}:a]aresample=44100,apad,atrim=0:{lines_out[i]['durFrames']/FPS:.3f}[a{i}]")
    filt.append("".join(f"[a{i}]" for i in range(len(wavs))) + f"concat=n={len(wavs)}:v=0:a=1,apad,atrim=0:{total_sec:.3f}[voice]")
    prep.synth_music(total_sec, tmp / "music.wav")
    inputs += ["-i", str(tmp / "music.wav")]
    filt.append(f"[voice][{len(wavs)}:a]amix=inputs=2:weights=1 0.16:normalize=0[out]")
    prep.ff(*inputs, "-filter_complex", ";".join(filt), "-map", "[out]", "-c:a", "pcm_s16le",
            str(pub / "styles-narration.wav"))
    data = {"totalSec": round(total_sec, 3), "totalFrames": int(round(total_sec * FPS)), "lines": lines_out}
    (ROOT / "src" / "data" / "styles.json").write_text(json.dumps(data, ensure_ascii=False, indent=1))
    print(f"total {total_sec:.1f}s de {args.max:g}s -> public/styles-narration.wav, src/data/styles.json")

if __name__ == "__main__":
    main()
