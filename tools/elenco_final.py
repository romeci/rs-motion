#!/usr/bin/env python3
"""Vídeo do elenco (5 personagens): voz por fala (Beatriz/Clara/Lia =
Francisca, Lia mais rápida; Ernesto = Antonio), envelope RMS p/ boca,
Whisper p/ karaokê -> public/elenco-final.wav + src/data/elenco-final.json.
Base: elenco_test.py (rate por fala)."""
import asyncio, hashlib, importlib.util, json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FPS = 30
_spec = importlib.util.spec_from_file_location("dialogo2", ROOT / "tools" / "dialogo2.py")
d2 = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(d2)
prep = d2.prep
CAST = json.loads((ROOT / "src" / "data" / "personagens.json").read_text())["personagens"]

LINES = [
    ("beatriz", "Oi! Eu sou a Beatriz!", "wave", 12),
    ("ernesto", "E eu sou o Ernesto, o mais velho da turma!", "wave", 12),
    ("clara", "E eu sou a Clara. Olha o meu coque!", "wave", 12),
    ("lia", "E eu sou a Lia, a menorzinha!", "wave", 38),
    ("clara", "E esse é o Bidu, o nosso gato!", "cat", 12),
    ("beatriz", "Juntos, a gente vive muita aventura!", "both", 12),
]
GAP, TAIL, LEAD = 0.5, 1.2, 0.8


def main():
    pub = ROOT / "public"; pub.mkdir(exist_ok=True)
    tmp = pub / "_elenco_final_tmp"; tmp.mkdir(exist_ok=True)
    lines_out, wavs, acc = [], [], LEAD
    for i, (speaker, text, gesture, rate) in enumerate(LINES):
        voice = CAST[speaker]["voz"]["edge"]
        h = hashlib.md5(f"{text}|{voice}|{rate}".encode()).hexdigest()[:8]
        mp3, wav = tmp / f"l{i}_{h}.mp3", tmp / f"l{i}_{h}.wav"
        if not wav.exists():
            asyncio.run(prep.gen(text, voice, mp3, rate=f"+{rate}%"))
            prep.ff("-i", str(mp3), "-ar", "22050", "-ac", "1", str(wav))
        aud = prep.wav_dur(wav)
        words = []
        try:
            words = prep.align_to_script(text, prep.whisper_words(wav), aud * 1000)
        except Exception as e:
            print(f"whisper indisponível (fala{i}: {e})")
        if not words:
            words = asyncio.run(prep.gen(text, voice, tmp / f"l{i}_{h}_b.mp3", rate=f"+{rate}%"))
        dur_f = int(math.ceil((aud + GAP) * FPS)); start = int(round(acc * FPS))
        lines_out.append({"speaker": speaker, "text": text, "gesture": gesture,
                          "startFrame": start, "durFrames": dur_f, "audSec": round(aud, 3),
                          "words": words, "amps": d2.envelope(wav, dur_f)})
        wavs.append(wav); acc += aud + GAP
        print(f"fala{i} [{speaker}/{gesture}] {aud:.2f}s", flush=True)
    total_sec = acc - GAP + TAIL
    inputs, filt = [], []
    for i, wav in enumerate(wavs):
        inputs += ["-i", str(wav)]
        filt.append(f"[{i}:a]adelay={lines_out[i]['startFrame'] * 1000 // FPS}:all=1,aresample=44100,apad,atrim=0:{total_sec:.3f}[a{i}]")
    filt.append("".join(f"[a{i}]" for i in range(len(wavs))) + f"amix=inputs={len(wavs)}:normalize=0,atrim=0:{total_sec:.3f}[out]")
    prep.ff(*inputs, "-filter_complex", ";".join(filt), "-map", "[out]", "-c:a", "pcm_s16le",
            str(pub / "elenco-final.wav"))
    data = {"totalSec": round(total_sec, 3), "totalFrames": int(round(total_sec * FPS)), "lines": lines_out}
    (ROOT / "src" / "data" / "elenco-final.json").write_text(json.dumps(data, ensure_ascii=False, indent=1))
    print(f"total {total_sec:.1f}s -> public/elenco-final.wav, src/data/elenco-final.json")


if __name__ == "__main__":
    main()
