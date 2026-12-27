#!/usr/bin/env python3
"""Verifica um MP4 entregue: dimensões, fps, SAR/DAR (anti-achatamento) + frames p/ inspeção visual.

Uso: python3 tools/verify_video.py [--expect 1920x1080] [--fps 30] [--frames-dir /tmp/verify_frames] arquivo.mp4 [...]
Falha (exit 1) se: arquivo/stream ausente, SAR != 1:1 (anamórfico), dimensões != --expect,
fps < --fps, ou ffmpeg não extrai frames. Frames extraídos (início/meio/fim) são p/ CONFERIR
a olho antes de entregar — formato errado se pega aqui, não no player do usuário.
Nunca gere cópia de chat com scale anamórfico: copie o master ou escale proporcional.
"""
import argparse, json, subprocess, sys
from pathlib import Path

def probe(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0",
                        "-show_entries", "stream=width,height,sample_aspect_ratio,r_frame_rate,codec_name,nb_frames",
                        "-show_entries", "format=duration", "-of", "json", str(path)],
                       capture_output=True, text=True)
    if r.returncode != 0:
        return None, r.stderr.strip()
    return json.loads(r.stdout), ""

def fps_of(rate):
    try:
        num, den = rate.split("/")
        return float(num) / float(den) if float(den) else 0.0
    except Exception:
        return 0.0

def extract_frames(path, outdir, stem):
    outdir.mkdir(parents=True, exist_ok=True)
    # duração via ffprobe já conhecida pelo chamador; usa timestamps relativos
    got = []
    for label, ts in (("ini", "0.5"), ("meio", None), ("fim", None)):
        out = outdir / f"{stem}_{label}.png"
        if ts is None:
            continue
        r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", ts, "-i", str(path),
                            "-frames:v", "1", str(out)], capture_output=True, text=True)
        if r.returncode == 0 and out.exists():
            got.append(out)
    return got

def mid_frames(path, outdir, stem, dur):
    outdir.mkdir(parents=True, exist_ok=True)
    got = []
    for label, frac in (("ini", 0.02), ("meio", 0.5), ("fim", 0.98)):
        ts = max(0.0, dur * frac)
        out = outdir / f"{stem}_{label}.png"
        r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-ss", f"{ts:.2f}", "-i", str(path),
                            "-frames:v", "1", str(out)], capture_output=True, text=True)
        if r.returncode == 0 and out.exists():
            got.append(out)
    return got

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--expect", default="", help="WxH esperado (ex.: 1920x1080)")
    ap.add_argument("--fps", type=float, default=30.0, help="fps mínimo")
    ap.add_argument("--max-dur", type=float, default=0.0,
                    help="teto de duração em segundos (plataforma corta o excesso; menor é ok)")
    ap.add_argument("--frames-dir", default="/tmp/verify_frames")
    a = ap.parse_args()
    exp = None
    if a.expect:
        w, h = a.expect.lower().split("x")
        exp = (int(w), int(h))
    ok_all = True
    for f in a.files:
        p = Path(f)
        data, err = probe(p)
        fails = []
        if data is None or not data.get("streams"):
            print(f"[FALHA] {p}: sem stream de vídeo ({err or 'ffprobe vazio'})")
            ok_all = False
            continue
        s = data["streams"][0]
        w, h = s.get("width", 0), s.get("height", 0)
        sar = s.get("sample_aspect_ratio", "N/A")
        fps = fps_of(s.get("r_frame_rate", "0/1"))
        dur = float(data.get("format", {}).get("duration", 0) or 0)
        if exp and (w, h) != exp:
            fails.append(f"dimensões {w}x{h} != esperado {exp[0]}x{exp[1]}")
        if sar not in ("N/A", "1:1"):
            fails.append(f"SAR anamórfico {sar} (achatamento!)")
        if fps < a.fps:
            fails.append(f"fps {fps:.2f} < mínimo {a.fps:g}")
        if dur <= 0:
            fails.append("duração inválida")
        if a.max_dur and dur > a.max_dur + 0.05:
            fails.append(f"duração {dur:.2f}s ESTOURA o teto de {a.max_dur:g}s (a plataforma cortaria o final)")
        frames = mid_frames(p, Path(a.frames_dir), p.stem, dur) if dur > 0 else []
        if len(frames) < 3:
            fails.append(f"frames de inspeção: {len(frames)}/3 extraídos")
        status = "OK " if not fails else "FALHA"
        print(f"[{status}] {p} {w}x{h} @{fps:.2f}fps {s.get('codec_name')} SAR={sar} dur={dur:.1f}s")
        for fl in fails:
            print(f"  - {fl}")
        print(f"  frames p/ inspeção visual: {[str(x) for x in frames]}")
        ok_all = ok_all and not fails
    print("verify_video:", "PASSOU" if ok_all else "FALHOU — não entregue antes de corrigir")
    return 0 if ok_all else 1

if __name__ == "__main__":
    sys.exit(main())
