#!/usr/bin/env python3
"""Gera narração + karaokê + SFX a partir de um scenes.json (qualquer tema).

Uso:
  pip install edge-tts faster-whisper
  python tools/prep.py [--tts edge|piper|kokoro] [--voice <voz do engine>] [--scenes data/scenes.json] [--name short]

Engines de voz (todos sem chave/saldo):
  edge   = Edge TTS (padrão, vozes aprovadas Francisca/Antônio; serviço grátis)
  piper  = Piper local CPU/ONNX (100% offline; voz baixa 1x de repo público)
  kokoro = Kokoro-MLX local (100% offline no M5; requer `brew install espeak-ng`)
Cena com "speaker": "<id do elenco>" usa a voz daquele personagem no engine
escolhido (src/data/personagens.json). fx (whisper/tense) só vale p/ edge.

Cena: {visual, title, sub, say} ou {phrases: [{t, fx}]}.
fx por frase: normal | whisper | tense | reveal — SÓ ritmo (rate ±; pitch e
volume NUNCA mudam, p/ não trocar a voz no meio da narração).

Saídas (prefixo conforme --name; "short" = sem prefixo):
  public/<p>narration.wav, public/<p>sfx.wav, src/data/timings<p>.json
Karaokê: Whisper alinha o áudio real e os tempos são realinhados ao texto
do roteiro (difflib) — palavra só aparece quando é falada.
"""
import argparse, asyncio, json, math, random, struct, subprocess, urllib.request, wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FPS = 30
FX = {
    "normal": {"rate": "+10%", "pitch": "+0Hz", "volume": "+0%"},
    "whisper": {"rate": "+2%", "pitch": "+0Hz", "volume": "-6%"},
    "tense": {"rate": "+14%", "pitch": "+0Hz", "volume": "+0%"},
    "reveal": {"rate": "+12%", "pitch": "+0Hz", "volume": "+0%"},
}
IMPACTS = {
    "hook": [(0.25, "pop"), (1.0, "pop"), (1.9, "pop"), (2.3, "pop"), (2.7, "pop"), (4.2, "whoosh")],
    "checklist": [(0.3, "whoosh"), (1.4, "pop"), (2.0, "pop"), (2.6, "pop"), (3.4, "pop")],
    "morph-doc": [(0.4, "pop"), (1.4, "whoosh"), (3.8, "pop")],
    "table": [(0.4, "pop"), (1.6, "pop"), (2.9, "pop")],
    "cta": [(0.5, "pop"), (0.9, "pop"), (1.3, "pop"), (2.2, "pop"), (3.2, "whoosh")],
    "cta-wide": [(0.5, "pop"), (0.9, "pop"), (1.3, "pop"), (2.2, "pop"), (3.2, "whoosh")],
    "word-mask": [(0.2, "pop"), (0.9, "whoosh"), (1.8, "pop"), (2.7, "whoosh")],
    "type-path": [(0.3, "whoosh"), (1.6, "pop")],
    "letter-wave": [(0.3, "pop"), (0.5, "pop"), (0.7, "pop"), (0.9, "pop"), (1.1, "pop"), (1.3, "pop")],
}

_PRONUN_PATH = ROOT / "data" / "pronunciacao.json"
PRONUN = json.loads(_PRONUN_PATH.read_text()) if _PRONUN_PATH.exists() else {}
PRONUN.pop("_doc", None)

def apply_pronunciation(text):
    """Respelling pt-BR antes da síntese (só áudio; legenda mantém o original)."""
    import re
    for key in sorted(PRONUN, key=len, reverse=True):
        repl = PRONUN[key]
        def _sub(m, repl=repl):
            s = m.group(0)
            return repl[0].upper() + repl[1:] if s[:1].isupper() else repl
        text = re.sub(r"\b" + re.escape(key) + r"\b", _sub, text, flags=re.IGNORECASE)
    return text

async def gen(text, voice, mp3path, rate="+5%", pitch="+0Hz", volume="+0%"):
    import edge_tts
    comm = edge_tts.Communicate(apply_pronunciation(text), voice, rate=rate, pitch=pitch, volume=volume)
    sents, audio = [], bytearray()
    async for chunk in comm.stream():
        if chunk.get("type") == "audio":
            audio += chunk["data"]
        elif chunk.get("type") == "SentenceBoundary":
            sents.append({"text": chunk["text"], "start": chunk["offset"] / 10_000_000,
                          "dur": chunk["duration"] / 10_000_000})
    mp3path.write_bytes(bytes(audio))
    words = []
    for s in sents:
        toks = s["text"].split(); tot = sum(len(x) + 1 for x in toks) or 1; acc = s["start"]
        for tk in toks:
            d = s["dur"] * (len(tk) + 1) / tot
            words.append({"t": tk, "startMs": round(acc * 1000), "endMs": round((acc + d) * 1000)}); acc += d
    return words

_CAST_PATH = ROOT / "src" / "data" / "personagens.json"
CAST = json.loads(_CAST_PATH.read_text()).get("personagens", {}) if _CAST_PATH.exists() else {}
TTS_DEFAULTS = {"edge": "pt-BR-FranciscaNeural", "piper": "pt_BR-faber-medium", "kokoro": "pf_dora"}

def resolve_voice(scene, engine, cli_voice):
    """Voz da cena: speaker do elenco > --voice > default do engine."""
    spk = scene.get("speaker")
    if spk and str(spk).lower() in CAST:
        return CAST[str(spk).lower()]["voz"][engine]
    return cli_voice or TTS_DEFAULTS[engine]

_PIPER = {}
def gen_piper(text, voice_id, wavpath):
    d = ROOT / "assets" / "voices" / "piper"; d.mkdir(parents=True, exist_ok=True)
    parts = voice_id.split("-")
    if len(parts) < 3:
        raise SystemExit(f"voz piper inválida: {voice_id} (formato pt_BR-nome-qualidade)")
    lang, name, qual = parts[0], parts[1], parts[2]
    for suf in (".onnx", ".onnx.json"):
        f = d / f"{voice_id}{suf}"
        if not f.exists():
            url = f"https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/{lang}/{name}/{qual}/{voice_id}{suf}"
            print(f"baixando voz piper {url} -> {f}", flush=True)
            urllib.request.urlretrieve(url, f)
    if voice_id not in _PIPER:
        try:
            from piper.voice import PiperVoice
        except ImportError:
            from piper_tts.voice import PiperVoice
        _PIPER[voice_id] = PiperVoice.load(str(d / f"{voice_id}.onnx"))
    with wave.open(str(wavpath), "wb") as wf:
        _PIPER[voice_id].synthesize_wav(apply_pronunciation(text), wf)

_KOKORO = None
def gen_kokoro(text, voice_id, wavpath):
    global _KOKORO
    if _KOKORO is None:
        try:
            from kokoro_mlx import KokoroTTS
            _KOKORO = KokoroTTS.from_pretrained()
        except Exception as e:
            raise SystemExit(f"Kokoro local indisponível ({e}). Instale: brew install espeak-ng && pip install kokoro-mlx")
    _KOKORO.save(apply_pronunciation(text), str(wavpath), voice=voice_id, speed=1.0, language="pt-br")

def synth_local(text, engine, voice, wavpath):
    """Síntese 100% local (piper/kokoro) direto p/ WAV nativo do engine."""
    if engine == "piper":
        gen_piper(text, voice, wavpath)
    else:
        gen_kokoro(text, voice, wavpath)

_MODEL = None
def whisper_words(wav):
    """Alinhamento real palavra-a-palavra (Whisper) sobre o áudio gerado."""
    global _MODEL
    if _MODEL is None:
        from faster_whisper import WhisperModel
        _MODEL = WhisperModel("base", device="cpu", compute_type="int8")
    # Decodifica o WAV manualmente (evita PyAV: versões atuais do faster-whisper
    # chamam av.open(metadata_errors=...) que nem todo PyAV aceita).
    import numpy as np
    with wave.open(str(wav)) as wf:
        raw = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
        sr = wf.getframerate()
        if wf.getnchannels() > 1:
            raw = raw.reshape(-1, wf.getnchannels()).mean(axis=1)
    if sr != 16000:
        raw = np.interp(np.linspace(0, len(raw), int(len(raw) * 16000 / sr)),
                        np.arange(len(raw)), raw).astype(np.float32)
    segments, _info = _MODEL.transcribe(raw, language="pt", word_timestamps=True, vad_filter=False)
    out = []
    for seg in segments:
        for w in (seg.words or []):
            t = w.word.strip()
            if t:
                out.append({"t": t, "startMs": round(w.start * 1000), "endMs": round(w.end * 1000)})
    return out

def align_to_script(script_text, whisper_words, aud_ms):
    """Tempos do Whisper -> palavras do roteiro (texto exato, tempos reais)."""
    import difflib, re
    norm = lambda x: re.sub(r"[^a-zà-ÿ0-9]", "", x.lower())
    script = script_text.split()
    a = [norm(x) for x in script]; b = [norm(w["t"]) for w in whisper_words]
    if not script or not whisper_words: return []
    res = [None] * len(script)
    for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(a=a, b=b, autojunk=False).get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                res[i1 + k] = (whisper_words[j1 + k]["startMs"], whisper_words[j1 + k]["endMs"])
        elif tag == "replace" and j2 > j1:
            s0, e0 = whisper_words[j1]["startMs"], whisper_words[j2 - 1]["endMs"]
            toks = script[i1:i2]; tot = sum(len(x) + 1 for x in toks) or 1; acc = s0
            for ti, tk in enumerate(toks):
                d = (e0 - s0) * (len(tk) + 1) / tot
                res[i1 + ti] = (round(acc), round(acc + d)); acc += d
    filled = [i for i, r in enumerate(res) if r]
    if not filled: return []
    for i in range(len(res)):
        if res[i]: continue
        prev = max([j for j in filled if j < i], default=None)
        nxt = min([j for j in filled if j > i], default=None)
        if prev is not None and nxt is not None:
            s0, e0 = res[prev][1], res[nxt][0]; f = (i - prev) / (nxt - prev)
            res[i] = (round(s0 + (e0 - s0) * f), round(s0 + (e0 - s0) * (f + 0.5 / (nxt - prev))))
        elif nxt is not None:
            res[i] = (whisper_words[0]["startMs"], res[nxt][0])
        else:
            res[i] = (res[prev][1], whisper_words[-1]["endMs"])
    out, last_end = [], 0
    for tok, (s0, e0) in zip(script, res):
        s0 = max(s0, last_end, 0); e0 = max(e0, s0 + 60)
        out.append({"t": tok, "startMs": s0, "endMs": min(e0, int(aud_ms))})
        last_end = s0 + 1
    return out

def synth_music(dur, path):
    sr = 44100; n = int(sr * dur)
    chords = [[220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66], [164.81, 220.0, 261.63]]
    notes = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0]
    frames = bytearray()
    for i in range(n):
        t = i / sr; chord = chords[int(t // 2.0) % 4]
        env = min(1.0, (t % 2.0) / 0.4) * min(1.0, (2.0 - t % 2.0) / 0.4 + 0.2)
        v = sum(math.sin(2 * math.pi * f * t) for f in chord) / len(chord) * 0.04 * env
        nt = t % 0.5; ni = int(t // 0.5) % len(notes)
        v += math.sin(2 * math.pi * notes[ni] * t) * math.exp(-nt * 6) * 0.055
        frames += struct.pack("<h", int(max(-1, min(1, v)) * 32767))
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(sr); wf.writeframes(bytes(frames))

def synth_sfx(total, scenes, starts, path):
    sr = 44100; n = int(sr * total); buf = [0.0] * n
    rng = random.Random(3)
    noise = [rng.uniform(-1, 1) for _ in range(sr // 2)]
    sm, acc = [], 0.0
    for i, v in enumerate(noise):
        acc += v; sm.append(acc / max(1, min(i + 1, 40)))
        if i >= 40: acc -= noise[i - 40]
    for si, sc in enumerate(scenes):
        for off, kind in IMPACTS.get(sc["visual"], [(0.3, "pop"), (1.5, "pop")]):
            i0 = int((starts[si] + off) * sr)
            if kind == "pop":
                L = int(0.14 * sr)
                for j in range(L):
                    if i0 + j >= n: break
                    x = j / L; f = 700 * (180 / 700) ** x
                    buf[i0 + j] += math.sin(2 * math.pi * f * (j / sr)) * math.exp(-x * 6) * 0.5
            else:
                L = int(0.35 * sr)
                for j in range(L):
                    if i0 + j >= n: break
                    x = j / L
                    buf[i0 + j] += sm[int(x * len(sm) * 0.9)] * math.sin(math.pi * x) * 0.30
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(sr)
        wf.writeframes(b"".join(struct.pack("<h", int(max(-1, min(1, v)) * 32767)) for v in buf))

def ff(*args):
    subprocess.run(["ffmpeg", "-y", "-v", "error", *args], check=True)

def wav_dur(p):
    with wave.open(str(p)) as wf:
        return wf.getnframes() / wf.getframerate()

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tts", choices=("edge", "piper", "kokoro"), default="edge",
                    help="engine de voz (edge=padrão grátis; piper/kokoro=100% local)")
    ap.add_argument("--voice", default=None, help="voz do engine (--tts); default por engine ou por speaker")
    ap.add_argument("--scenes", default=str(ROOT / "data" / "scenes.json"))
    ap.add_argument("--name", default="short", help="prefixo das saídas (short=sem prefixo; ex.: parte1)")
    a = ap.parse_args()
    prefix = "" if a.name == "short" else f"{a.name}-"
    scenes_in = json.loads(Path(a.scenes).read_text())
    pub = ROOT / "public"; pub.mkdir(exist_ok=True)
    (ROOT / "src" / "data").mkdir(parents=True, exist_ok=True)
    tmp = pub / "_prep_tmp"; tmp.mkdir(exist_ok=True)
    scenes, starts, acc = [], [], 0.0
    for i, sc in enumerate(scenes_in):
        wav = tmp / f"n{i}.wav"
        script_text = sc.get("say") or " ".join(p["t"] for p in sc.get("phrases", []))
        voice = resolve_voice(sc, a.tts, a.voice)
        words = []
        if sc.get("phrases"):
            frags = []
            for fi, ph in enumerate(sc["phrases"]):
                fwav = tmp / f"n{i}f{fi}.wav"
                if a.tts == "edge":
                    fx = FX.get(ph.get("fx", "normal"), FX["normal"])
                    fmp3 = tmp / f"n{i}f{fi}.mp3"
                    asyncio.run(gen(ph["t"], voice, fmp3, **fx))
                    ff("-i", str(fmp3), "-ar", "22050", "-ac", "1", str(fwav))
                else:
                    # local: fx ignorado (prosódia natural vem da pontuação)
                    fraw = tmp / f"n{i}f{fi}_raw.wav"
                    synth_local(ph["t"], a.tts, voice, fraw)
                    ff("-i", str(fraw), "-ar", "22050", "-ac", "1", str(fwav))
                frags.append((fwav, 0.25))
            inputs, filt = [], []
            for fi, (fw, pause) in enumerate(frags):
                inputs += ["-i", str(fw)]
                trim = wav_dur(fw) + (pause if fi < len(frags) - 1 else 0)
                filt.append(f"[{fi}:a]aresample=22050,apad,atrim=0:{trim:.3f}[f{fi}]")
            filt.append("".join(f"[f{fi}]" for fi in range(len(frags))) + f"concat=n={len(frags)}:v=0:a=1[out]")
            ff(*inputs, "-filter_complex", ";".join(filt), "-map", "[out]", str(wav))
        else:
            # Síntese ÚNICA por cena: reticências/pontuação pausam naturalmente
            # dentro da mesma fala (fragmentar em várias chamadas trava a prosódia).
            if a.tts == "edge":
                mp3 = tmp / f"n{i}.mp3"
                words = asyncio.run(gen(sc["say"], voice, mp3))
                ff("-i", str(mp3), "-ar", "22050", "-ac", "1", str(wav))
            else:
                nraw = tmp / f"n{i}_raw.wav"
                synth_local(sc["say"], a.tts, voice, nraw)
                ff("-i", str(nraw), "-ar", "22050", "-ac", "1", str(wav))
        aud = wav_dur(wav)
        try:
            words_w = whisper_words(wav)
            if words_w:
                words = align_to_script(script_text, words_w, aud * 1000) or words
        except Exception as e:
            print(f"whisper indisponível (cena{i}: {e}); usando SentenceBoundary", flush=True)
        if not words:
            toks = script_text.split(); tot = sum(len(x) + 1 for x in toks) or 1; ac2 = 0.0
            for tk in toks:
                d = aud * (len(tk) + 1) / tot
                words.append({"t": tk, "startMs": round(ac2 * 1000), "endMs": round((ac2 + d) * 1000)}); ac2 += d
        dur = aud + 0.4
        scenes.append({**sc, "audDur": aud, "durSec": dur,
                       "startFrame": round(acc * FPS), "durFrames": round(dur * FPS), "words": words})
        starts.append(acc); acc += dur
        print(f"cena{i} [{sc['visual']}] tts={a.tts}/{voice}: aud={aud:.2f}s dur={dur:.2f}s", flush=True)
    inputs, filt = [], []
    for i, sc in enumerate(scenes):
        inputs += ["-i", str(tmp / f"n{i}.wav")]
        filt.append(f"[{i}:a]aresample=44100,apad,atrim=0:{sc['durSec']:.3f}[a{i}]")
    filt.append("".join(f"[a{i}]" for i in range(len(scenes))) + f"concat=n={len(scenes)}:v=0:a=1,apad,atrim=0:{acc:.3f}[out]")
    ff(*inputs, "-filter_complex", ";".join(filt), "-map", "[out]", "-c:a", "pcm_s16le", str(pub / f"{prefix}narration.wav"))
    synth_sfx(acc, scenes, starts, pub / f"{prefix}sfx.wav")
    if not (pub / "music.wav").exists():
        synth_music(acc, pub / "music.wav")
    data = {"voice": a.voice or TTS_DEFAULTS[a.tts], "tts": a.tts, "totalSec": acc, "totalFrames": round(acc * FPS), "scenes": scenes}
    tname = "timings.json" if a.name == "short" else f"timings-{a.name}.json"
    (ROOT / "src" / "data" / tname).write_text(json.dumps(data, ensure_ascii=False, indent=1))
    try:
        import check_layout
        if not check_layout.check_file(ROOT / "src" / "data" / tname, "reels" if a.name == "short" else "youtube"):
            raise SystemExit("check_layout falhou — corrija a cena (altura/escala) antes de renderizar")
    except ImportError:
        print("aviso: check_layout não encontrado, pulando verificação", flush=True)
    print(f"total {round(acc, 2)}s -> public/{prefix}narration.wav, public/{prefix}sfx.wav, src/data/{tname}")

if __name__ == "__main__":
    main()
