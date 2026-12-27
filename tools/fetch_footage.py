#!/usr/bin/env python3
"""Baixa footage gratuito (Pexels/Pixabay) p/ assets/footage/ — cenários reais sem GPU.

Dois modos, ambos sem saldo:
  --scrape (padrão novo)  : sem chave —
    wikimedia (padrão)    : API pública do Commons, sem chave e sem limite;
                            filtro de licença CC0/domínio público (política do projeto);
    pexels/pixabay        : página pública (best-effort; hoje os dois sites
                            respondem 403 p/ automação — tratar como contingência).
  (sem --scrape)          : API oficial Pexels (requer PEXELS_API_KEY grátis;
                            tem limite de requisições — use só se preferir).

Uso:
  python tools/fetch_footage.py "lighthouse storm ocean" --scrape [--count 2] [--source pexels|pixabay]
  PEXELS_API_KEY=xxxx python tools/fetch_footage.py "lighthouse storm ocean"
O MP4 baixado entra como B-roll via <OffthreadVideo> (componente no template).
"""
import argparse, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15"}

SOURCES = {
    "pexels": {
        "page": "https://www.pexels.com/search/videos/{q}/",
        "pattern": r"https://videos\.pexels\.com/video-files/(\d+)/([A-Za-z0-9_\-.]+?\.mp4)",
    },
    "pixabay": {
        "page": "https://pixabay.com/videos/search/{q}/",
        "pattern": r"(https://(?:cdn\.pixabay\.com/video/\d+/\d+/[A-Za-z0-9_\-]+\.mp4))",
    },
}

def scrape_wikimedia(query, count, out):
    """Wikimedia Commons: API pública SEM chave e sem limite prático."""
    api = "https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode({
        "action": "query", "format": "json", "generator": "search", "gsrnamespace": 6,
        "gsrlimit": max(count * 10, 25), "gsrsearch": f"{query} filetype:video",
        "prop": "imageinfo|videoinfo", "iiprop": "url|size|mime|extmetadata", "viprop": "url|size|derivatives",
    })
    print(f"buscando {api}")
    # Wikimedia pede UA descritivo com contato (política de robôs) — senão 429.
    # Busca do Commons é intermitente ("too busy"): retry com backoff.
    req = urllib.request.Request(api, headers={"User-Agent": "rs-motion/1.0 (https://github.com/romeci/rs-motion) python-urllib"})
    data = None
    for attempt in range(4):
        with urllib.request.urlopen(req, timeout=30) as r:
            data = json.load(r)
        if "error" not in data:
            break
        print(f"Commons ocupado ({data['error'].get('code')}); nova tentativa em {5 * (attempt + 1)}s...")
        time.sleep(5 * (attempt + 1))
    if not data or "error" in data:
        print("Commons não respondeu à busca agora — tente de novo em alguns minutos.")
        return 1
    slug = "-".join(query.lower().split())
    out.mkdir(parents=True, exist_ok=True)

    def pick(page):
        """Melhor derivação ≤1280px: mp4 > webm; senão o original mp4/webm."""
        vi = (page.get("videoinfo") or [{}])[0]
        ders = [d for d in (vi.get("derivatives") or []) if d.get("src")]
        def score(d):
            ext = "mp4" if str(d.get("type", "")).lower().startswith("mp4") or d["src"].endswith(".mp4") else "webm"
            # width pode vir ausente: altura está no nome do transcode (.720p.)
            m = re.search(r"\.(\d+)p\.", d["src"])
            w = int(d.get("width") or (int(m.group(1)) * 16 // 9 if m else 9999))
            return (0 if ext == "mp4" else 1, 0 if w <= 1280 else 1, -w)
        ders = [d for d in ders if d["src"].endswith((".mp4", ".webm"))]
        if ders:
            return max(ders, key=score)["src"]
        ii = (page.get("imageinfo") or [{}])[0]
        url = ii.get("url") or ""
        return url if url.endswith((".mp4", ".webm")) else None

    def libera(page):
        """Política do projeto: só CC0/domínio público (sem crédito devido)."""
        ii = (page.get("imageinfo") or [{}])[0]
        lic = ((ii.get("extmetadata") or {}).get("LicenseShortName") or {}).get("value", "")
        return lic.strip().lower() in ("cc0", "public domain")

    n = 0
    for page in (data.get("query", {}).get("pages") or {}).values():
        if n >= count:
            break
        if not libera(page):
            continue
        link = pick(page)
        if not link:
            continue
        fname = re.sub(r"[^A-Za-z0-9_.-]+", "-", page.get("title", f"{slug}-{n}").replace("File:", ""))[:80]
        ext = link.rsplit(".", 1)[-1].split("?")[0]
        dest = out / f"{slug}-{fname.rsplit('.', 1)[0]}.{ext}"
        print(f"baixando {link} -> {dest}")
        try:
            # upload.wikimedia.org também exige UA descritivo (403 c/ Python-urllib)
            req = urllib.request.Request(link, headers={"User-Agent": "rs-motion/1.0 (https://github.com/romeci/rs-motion) python-urllib"})
            with urllib.request.urlopen(req, timeout=60) as r, open(dest, "wb") as f:
                while True:
                    chunk = r.read(65536)
                    if not chunk:
                        break
                    f.write(chunk)
        except Exception as e:
            print(f"  falhou ({e}), seguindo")
            continue
        n += 1
    print(f"{n} arquivo(s) em {out} (só CC0/domínio público — política de licença do projeto)")
    return 0 if n else 1

def scrape(query, count, out, source):
    if source == "wikimedia":
        return scrape_wikimedia(query, count, out)
    cfg = SOURCES[source]
    url = cfg["page"].format(q=urllib.parse.quote_plus(query))
    print(f"buscando {url}")
    req = urllib.request.Request(url, headers=UA)
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            html = r.read().decode("utf-8", "ignore").replace("\\/", "/")
    except urllib.error.HTTPError as e:
        print(f"{source} bloqueou o acesso automatizado (HTTP {e.code}).")
        print("Use --source wikimedia (sem chave/limite) ou o modo API com chave grátis.")
        return 1
    slug = "-".join(query.lower().split())
    out.mkdir(parents=True, exist_ok=True)
    # 1 rendition por vídeo: prefere hd_1280 (leve); senão a menor pelo nome.
    by_id = {}
    for m in re.finditer(cfg["pattern"], html):
        if source == "pexels":
            vid = m.group(1)
            full = m.group(0)
            cur = by_id.get(vid)
            score = (0 if "hd_1280" in full else 1 if "hd_" in full else 2, len(full))
            if cur is None or score < cur[0]:
                by_id[vid] = (score, full)
        else:
            link = m.group(1)
            vid = link.split("/")[-1].replace(".mp4", "")
            by_id.setdefault(vid, ((0, len(link)), link))
    links = [v[1] for v in list(by_id.values())[:count]]
    if not links:
        print("nenhum MP4 encontrado na página (layout mudou ou bloqueio anti-bot).")
        print("Alternativa: modo API com PEXELS_API_KEY grátis (https://www.pexels.com/api/).")
        return 1
    n = 0
    for link in links:
        dest = out / f"{slug}-{Path(link).stem}.mp4"
        print(f"baixando {link} -> {dest}")
        urllib.request.urlretrieve(link, dest)
        n += 1
    print(f"{n} arquivo(s) em {out} (licença {source}: uso livre; confira os termos da plataforma)")
    return 0

def via_api(query, count, out):
    key = os.environ.get("PEXELS_API_KEY", "")
    if not key:
        print("Defina PEXELS_API_KEY (grátis em https://www.pexels.com/api/) ou use --scrape (sem chave).")
        return 2
    url = "https://api.pexels.com/videos/search?" + urllib.parse.urlencode(
        {"query": query, "per_page": count, "orientation": "landscape"}
    )
    req = urllib.request.Request(url, headers={"Authorization": key})
    with urllib.request.urlopen(req) as r:
        data = json.load(r)
    out.mkdir(parents=True, exist_ok=True)
    slug = "-".join(query.lower().split())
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

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("query")
    ap.add_argument("--count", type=int, default=2)
    ap.add_argument("--out", default=str(ROOT / "assets" / "footage"))
    ap.add_argument("--scrape", action="store_true", help="sem chave: página pública (padrão recomendado)")
    ap.add_argument("--source", choices=["pexels", "pixabay", "wikimedia"], default="wikimedia")
    a = ap.parse_args()
    out = Path(a.out)
    if a.scrape or not os.environ.get("PEXELS_API_KEY"):
        return scrape(a.query, a.count, out, a.source)
    return via_api(a.query, a.count, out)

if __name__ == "__main__":
    sys.exit(main())
