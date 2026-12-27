#!/usr/bin/env python3
"""Baixa footage gratuito (Pexels) p/ assets/footage/ — cenários reais sem GPU.

Requer chave grátis: https://www.pexels.com/api/ (cadastro do usuário, 1x).
Uso:
  PEXELS_API_KEY=xxxx python tools/fetch_footage.py "lighthouse storm ocean" [--count 3] [--out assets/footage]
Licença Pexels: uso pessoal/comercial gratuito, sem atribuição obrigatória.
O MP4 baixado entra como B-roll via <OffthreadVideo> (componente no template).
"""
import argparse, json, os, sys, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("query")
    ap.add_argument("--count", type=int, default=3)
    ap.add_argument("--out", default=str(ROOT / "assets" / "footage"))
    a = ap.parse_args()
    key = os.environ.get("PEXELS_API_KEY", "")
    if not key:
        print("Defina PEXELS_API_KEY (grátis em https://www.pexels.com/api/) e rode de novo.")
        return 2
    url = "https://api.pexels.com/videos/search?" + urllib.parse.urlencode(
        {"query": a.query, "per_page": a.count, "orientation": "landscape"}
    )
    req = urllib.request.Request(url, headers={"Authorization": key})
    with urllib.request.urlopen(req) as r:
        data = json.load(r)
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    slug = "-".join(a.query.lower().split())
    n = 0
    for v in data.get("videos", []):
        files = [f for f in v.get("video_files", []) if f.get("file_type") == "video/mp4" and f.get("width", 0) <= 1920]
        if not files:
            continue
        best = max(files, key=lambda f: f.get("width", 0))
        dest = out / f"{slug}-{v['id']}.mp4"
        print(f"baixando {best['link']} -> {dest}")
        urllib.request.urlretrieve(best["link"], dest)
        n += 1
    print(f"{n} arquivo(s) em {out} (licença Pexels: uso livre, sem atribuição obrigatória)")
    return 0

if __name__ == "__main__":
    sys.exit(main())
