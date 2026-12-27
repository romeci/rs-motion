#!/usr/bin/env python3
"""Curta dialogado 2 (3 humanos + cachorro): vozes do elenco, teto de duração.

Uso: python3 tools/dialogo2.py [--max 30]
Saídas: public/dialogo2-narration.wav, src/data/dialogo2.json (palavras + amps p/ boca).
Ritmos por personagem (criança mais rápida); escada +0/+3/+6/+9 só se estourar o teto —
nunca espremer além disso (ver docs/TEMPLATE.md: duração é teto, não meta).
"""
import argparse, asyncio, hashlib, importlib.util, json, math, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FPS = 30
_spec = importlib.util.spec_from_file_location("prep", ROOT / "tools" / "prep.py")
prep = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(prep)
CAST = json.loads((ROOT / "src" / "data" / "personagens.json").read_text())["personagens"]

LINES = [
    ("ernesto", "O Bidu sumiu de novo!"),
    ("beatriz", "Calma, pai. Ele vive se escondendo no jardim."),
    ("lia",     "Bidu! Cadê você, grandão? Vem cá!"),
    ("beatriz", "Ali! Atrás da roseira — olha a pontinha do rabo!"),
    ("lia",     "Achei! Você tava me esperando, né, Bidu?"),
    ("ernesto", "Ora, Bidu... você quase me matou de susto!"),
    ("beatriz", "Da próxima vez, Bidu, esconde só um pouquinho."),
]
BASE_RATE = {"ernesto": 12, "beatriz": 12, "lia": 22}  # criança: energia/velocidade de criança
GAP, TAIL = 0.3, 1.2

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
    tmp = pub / "_dialogo_tmp"; tmp.mkdir(exist_ok=True)
    chosen = None
    for off in (0, 3, 6, 9):
        rdir = tmp / f"s{off}"; rdir.mkdir(exist_ok=True)
        durs = []
        for i, (speaker, text) in enumerate(LINES):
            voice = CAST[speaker]["voz"]["edge"]
            rate = BASE_RATE[speaker] + off
            h = hashlib.md5(f"{text}|{voice}|{rate}".encode()).hexdigest()[:8]
            mp3, wav = rdir / f"l{i}_{h}.mp3", rdir / f"l{i}_{h}.wav"
            if not wav.exists():
                asyncio.run(prep.gen(text, voice, mp3, rate=f"+{rate}%"))
                prep.ff("-i", str(mp3), "-ar", "22050", "-ac", "1", str(wav))
            durs.append(prep.wav_dur(wav))
        total = sum(durs) + GAP * (len(LINES) - 1) + TAIL
        print(f"escada +{off}: falas {sum(durs):.2f}s total {total:.2f}s (teto {args.max:g}s)", flush=True)
        if total <= args.max:
            chosen = (off, rdir); break
    if not chosen:
        raise SystemExit(f"não coube em {args.max:g}s — encurte LINES (nunca esprema além da escada).")
    off, rdir = chosen
    lines_out, wavs, acc = [], [], 0.0
    for i, (speaker, text) in enumerate(LINES):
        voice = CAST[speaker]["voz"]["edge"]
        rate = BASE_RATE[speaker] + off
        h = hashlib.md5(f"{text}|{voice}|{rate}".encode()).hexdigest()[:8]
        wav = rdir / f"l{i}_{h}.wav"; aud = prep.wav_dur(wav)
        words = []
        try:
            words = prep.align_to_script(text, prep.whisper_words(wav), aud*1000)
        except Exception as e:
            print(f"whisper indisponível (fala{i}: {e})")
        if not words:
            words = asyncio.run(prep.gen(text, voice, rdir / f"l{i}_{h}_b.mp3", rate=f"+{rate}%"))
        dur_f = int(math.ceil((aud + GAP) * FPS)); start = int(round(acc * FPS))
        lines_out.append({"speaker": speaker, "text": text, "startFrame": start, "durFrames": dur_f,
                          "audSec": round(aud, 3), "words": words, "amps": envelope(wav, dur_f)})
        wavs.append(wav); acc += aud + GAP
        print(f"fala{i} [{speaker}] {aud:.2f}s '{text[:44]}...'", flush=True)
    total_sec = acc - GAP + TAIL
    assert total_sec <= args.max + 0.05, f"estourou o teto: {total_sec:.2f}s"
    inputs, filt = [], []
    for i, wav in enumerate(wavs):
        inputs += ["-i", str(wav)]
        filt.append(f"[{i}:a]aresample=44100,apad,atrim=0:{lines_out[i]['durFrames']/FPS:.3f}[a{i}]")
    filt.append("".join(f"[a{i}]" for i in range(len(wavs))) + f"concat=n={len(wavs)}:v=0:a=1,apad,atrim=0:{total_sec:.3f}[voice]")
    prep.synth_music(total_sec, tmp / "music2.wav")
    inputs += ["-i", str(tmp / "music2.wav")]
    filt.append(f"[voice][{len(wavs)}:a]amix=inputs=2:weights=1 0.16:normalize=0[out]")
    prep.ff(*inputs, "-filter_complex", ";".join(filt), "-map", "[out]", "-c:a", "pcm_s16le",
            str(pub / "dialogo2-narration.wav"))
    data = {"totalSec": round(total_sec, 3), "totalFrames": int(round(total_sec * FPS)), "lines": lines_out}
    (ROOT / "src" / "data" / "dialogo2.json").write_text(json.dumps(data, ensure_ascii=False, indent=1))
    print(f"total {total_sec:.1f}s de {args.max:g}s (escada +{off}) -> public/dialogo2-narration.wav, src/data/dialogo2.json")

if __name__ == "__main__":
    main()
