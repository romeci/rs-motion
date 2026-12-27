#!/usr/bin/env python3
"""Curta dialogado (2 personagens, ~30s): voz por fala + karaokê + envelope de boca.

Uso: python3 tools/dialogo.py
Saídas: public/dialogo-narration.wav (vozes+música mix), src/data/dialogo.json
( falas com tempos de palavra p/ legenda e amps[] por frame p/ sincronizar a boca).
Vozes do elenco fixo (src/data/personagens.json): marina=Francisca, ernesto=Antônio.
Gestos/expressões por fala são definidos na composição (src/components/Dialogo.tsx).
"""
import argparse, asyncio, hashlib, importlib.util, json, math, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FPS = 30
_spec = importlib.util.spec_from_file_location("prep", ROOT / "tools" / "prep.py")
prep = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(prep)

CAST = json.loads((ROOT / "src" / "data" / "personagens.json").read_text())["personagens"]

LINES = [
    ("marina",  "Ernesto, você já procurou as chaves de casa?"),
    ("ernesto", "Procurei no bolso, na mochila... e debaixo do tapete!"),
    ("marina",  "Debaixo do tapete? Quem esconde chave debaixo do tapete?"),
    ("ernesto", "Eu escondi. O problema é que esqueci onde escondi."),
    ("marina",  "Olha atrás de você. Bem ali, no vaso de flores."),
    ("ernesto", "Atrás de mim? Obrigado, Marina!"),
    ("marina",  "Da próxima vez, guarde num lugar óbvio... como o bolso."),
]
GAP = 0.2       # respiro entre falas (s)
TAIL = 0.7      # onda final dos dois (s)

def envelope(wav_path, frames):
    """RMS por frame (30fps) normalizado 0..1 — amplitude da boca do falante."""
    with wave.open(str(wav_path)) as wf:
        raw = wf.readframes(wf.getnframes())
        ch, sw, sr = wf.getnchannels(), wf.getsampwidth(), wf.getframerate()
    import struct
    vals = struct.unpack(f"<{len(raw)//2}h", raw)
    if ch > 1:
        vals = [sum(vals[i:i+ch])/ch for i in range(0, len(vals)-ch+1, ch)]
    spf = max(1, int(sr / FPS))
    amps, peak = [], 0.0
    for f in range(frames):
        seg = vals[f*spf:(f+1)*spf]
        rms = math.sqrt(sum(v*v for v in seg)/len(seg))/32768.0 if seg else 0.0
        amps.append(rms); peak = max(peak, rms)
    peak = peak or 1.0
    out, cur = [], 0.0
    for a in amps:
        target = min(1.0, a/peak*1.15)
        cur = target*0.55 + cur*0.45 if target > cur else target*0.35 + cur*0.65  # ataque rápido, solta suave
        out.append(round(max(0.0, min(1.0, cur)), 3))
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--max", type=float, default=30.0,
                    help="teto de duração em segundos (plataforma corta o excesso; menor é ok)")
    args = ap.parse_args()
    pub = ROOT / "public"; pub.mkdir(exist_ok=True)
    tmp = pub / "_dialogo_tmp"; tmp.mkdir(exist_ok=True)
    # Duração é TETO, não meta: começa no ritmo natural (+12%) e só acelera
    # se precisar caber; se nem +21% couber, falha pedindo texto mais curto —
    # nunca espremer fala/legenda só p/ bater o relógio.
    chosen = None
    for rate in (12, 15, 18, 21):
        rdir = tmp / f"r{rate}"; rdir.mkdir(exist_ok=True)
        durs = []
        for i, (speaker, text) in enumerate(LINES):
            voice = CAST[speaker]["voz"]["edge"]
            h = hashlib.md5(f"{text}|{voice}|{rate}".encode()).hexdigest()[:8]
            mp3, wav = rdir / f"l{i}_{h}.mp3", rdir / f"l{i}_{h}.wav"
            if not wav.exists():
                asyncio.run(prep.gen(text, voice, mp3, rate=f"+{rate}%"))
                prep.ff("-i", str(mp3), "-ar", "22050", "-ac", "1", str(wav))
            durs.append(prep.wav_dur(wav))
        total = sum(durs) + GAP * (len(LINES) - 1) + TAIL
        print(f"ritmo +{rate}%: falas {sum(durs):.2f}s + respiros {GAP*(len(LINES)-1):.2f}s + cauda {TAIL}s = {total:.2f}s (teto {args.max:g}s)", flush=True)
        if total <= args.max:
            chosen = (rate, rdir); break
    if not chosen:
        raise SystemExit(f"não coube em {args.max:g}s nem a +21% — encurte LINES (mais curto é ok; estourado, a plataforma corta).")
    rate, rdir = chosen
    lines_out, wavs, acc = [], [], 0.0
    for i, (speaker, text) in enumerate(LINES):
        voice = CAST[speaker]["voz"]["edge"]
        h = hashlib.md5(f"{text}|{voice}|{rate}".encode()).hexdigest()[:8]
        wav = rdir / f"l{i}_{h}.wav"
        aud = prep.wav_dur(wav)
        words = []
        try:
            words = prep.align_to_script(text, prep.whisper_words(wav), aud*1000)
        except Exception as e:
            print(f"whisper indisponível (fala{i}: {e})")
        if not words:  # fallback: captura os tempos do próprio Edge
            words = asyncio.run(prep.gen(text, voice, rdir / f"l{i}_{h}_b.mp3", rate=f"+{rate}%"))
        dur_f = int(math.ceil((aud + GAP) * FPS))
        start = int(round(acc * FPS))
        lines_out.append({
            "speaker": speaker, "text": text,
            "startFrame": start, "durFrames": dur_f, "audSec": round(aud, 3),
            "words": words, "amps": envelope(wav, dur_f),
        })
        wavs.append(wav); acc += aud + GAP
        print(f"fala{i} [{speaker}] {aud:.2f}s '{text[:42]}...'", flush=True)
    total_sec = acc - GAP + TAIL
    assert total_sec <= args.max + 0.05, f"estourou o teto de {args.max:g}s: {total_sec:.2f}s"
    # concat vozes com respiros; cauda de onda em silêncio
    inputs, filt = [], []
    for i, wav in enumerate(wavs):
        inputs += ["-i", str(wav)]
        seg_dur = lines_out[i]["durFrames"] / FPS
        filt.append(f"[{i}:a]aresample=44100,apad,atrim=0:{seg_dur:.3f}[a{i}]")
    filt.append("".join(f"[a{i}]" for i in range(len(wavs))) + f"concat=n={len(wavs)}:v=0:a=1,apad,atrim=0:{total_sec:.3f}[voice]")
    prep.synth_music(total_sec, tmp / "music.wav")
    inputs += ["-i", str(tmp / "music.wav")]
    mi = len(wavs)
    filt.append(f"[voice][{mi}:a]amix=inputs=2:weights=1 0.16:normalize=0[out]")
    prep.ff(*inputs, "-filter_complex", ";".join(filt), "-map", "[out]", "-c:a", "pcm_s16le",
            str(pub / "dialogo-narration.wav"))
    data = {"totalSec": round(total_sec, 3), "totalFrames": int(round(total_sec * FPS)), "lines": lines_out}
    (ROOT / "src" / "data").mkdir(exist_ok=True)
    (ROOT / "src" / "data" / "dialogo.json").write_text(json.dumps(data, ensure_ascii=False, indent=1))
    print(f"total {total_sec:.1f}s de {args.max:g}s (ritmo +{rate}%, {data['totalFrames']} frames) -> public/dialogo-narration.wav, src/data/dialogo.json")

if __name__ == "__main__":
    main()
