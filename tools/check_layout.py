#!/usr/bin/env python3
"""Padrões verificáveis do rs-motion (roda no fim do prep + sob demanda).

Uso: python tools/check_layout.py [src/data/timings*.json ...]

Falha (exit 1) se qualquer cena violar:
 1. Altura do visual > palco disponível (canvas - safe areas - cabeçalho -
    legenda mais longa da cena - gaps), por formato;
 2. Visual proibido (`dialogue` = chat) ou não registrado na tabela de alturas;
 3. Texto órfão: última linha de uma frase com 1 palavra curta (<=3 chars);
 4. "continua no próximo episódio" em qualquer texto (conto fechado não usa);
 5. Heterófona ambígua de `AMBIGUOUS` presente no texto sem cobertura em
    data/pronunciacao.json;
 6. Personagem/voz de cena (`peep`/`speaker`) fora do elenco fixo
    (src/data/personagens.json), elenco sem esquema completo, ou
    incoerência sexo/idade/barba × voz (ex.: voz feminina em homem).

A tabela VISUAL_HEIGHTS é a fonte única dos orçamentos de altura por visual
(altura máxima do conteúdo, não do container). Componente novo entra aqui
junto do componente — sem registro, o check falha.
"""
import json, math, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STOP = {"quando", "e", "mas", "que", "de", "do", "da", "em", "com", "por", "para", "se", "o", "a", "os", "as", "um", "uma"}
AMBIGUOUS = {"preze", "sede", "molho", "afeto", "gesto", "colher", "sabia", "corro"}
FORBIDDEN = {"dialogue"}
VISUAL_HEIGHTS = {
    "short": {"hook": 560, "checklist": 460, "morph-doc": 493, "table": 650, "cta": 560, "stat": 330,
              "word-mask": 380, "type-path": 340, "letter-wave": 360},
    "wide": {
        "storm-door": 520, "fireplace": 500, "object-hero": 430, "graveyard": 500,
        "door-horror": 420, "window-bird": 400, "yarn-chase": 410, "stat": 330,
        "quote": 380, "cta-wide": 320, "peep-hero": 430, "lottie": 430, "rive": 430,
    },
}
# tableau/title-card ocupam 100% do palco por construção (responsivos) — isentos.
EXEMPT = {"tableau", "title-card"}
FORMATS = {
    "reels": {"w": 1080, "h": 1920, "padTop": 170, "padBottom": 380, "padSide": 70},
    "tiktok": {"w": 1080, "h": 1920, "padTop": 220, "padBottom": 360, "padSide": 70},
    "ytshorts": {"w": 1080, "h": 1920, "padTop": 160, "padBottom": 320, "padSide": 70},
    "storyig": {"w": 1080, "h": 1920, "padTop": 210, "padBottom": 260, "padSide": 70},
    "youtube": {"w": 1920, "h": 1080, "padTop": 80, "padBottom": 120, "padSide": 110},
    "feed45": {"w": 1080, "h": 1350, "padTop": 60, "padBottom": 70, "padSide": 70},
    "square": {"w": 1080, "h": 1080, "padTop": 60, "padBottom": 60, "padSide": 70},
}
FORMAT_GROUP = {"reels": "short", "tiktok": "short", "ytshorts": "short", "storyig": "short",
                "feed45": "short", "square": "short", "youtube": "wide"}

def wrap_count(text, cpl):
    words = (text or "").split()
    if not words:
        return 1
    lines, cur = 1, 0
    for w in words:
        add = len(w) + (1 if cur else 0)
        if cur and cur + add > cpl:
            lines += 1
            cur = len(w)
        else:
            cur += add
    return lines

def caption_lines(words):
    """Espelha o algoritmo de Template.tsx (Footer): linhas balanceadas por frase."""
    sents, cur = [], []
    for w in words:
        cur.append(w)
        if re.search(r"[.!?]+$", w["t"]):
            sents.append(cur); cur = []
    if cur:
        sents.append(cur)
    lines = []
    for sent in sents:
        total = sum(len(w["t"]) + 1 for w in sent)
        n = max(1, math.ceil(total / 28))
        cum = [0]
        for w in sent:
            cum.append(cum[-1] + len(w["t"]) + 1)
        start = 0
        for li in range(n):
            end = len(sent)
            if li < n - 1:
                target = total * (li + 1) / n
                best, best_score = start + 1, math.inf
                for k in range(start + 1, len(sent) - (n - li - 1) + 1):
                    bonus = 4 if re.search(r"[,;:]$", sent[k - 1]["t"]) else 0
                    norm = re.sub(r"[^a-zà-ÿ]", "", sent[k - 1]["t"].lower())
                    penalty = 10 if norm in STOP else 0
                    score = abs(cum[k] - target) - bonus + penalty
                    if score < best_score:
                        best, best_score = k, score
                end = best
            lines.append({"words": sent[start:end], "newSentence": li == 0})
            start = end
    return lines, len(sents)

_REGISTRY = None
def load_registry():
    """Elenco fixo: ids + falhas de esquema (aparência/peep/voz completos)."""
    global _REGISTRY
    if _REGISTRY is not None:
        return _REGISTRY
    p = ROOT / "src" / "data" / "personagens.json"
    ids, fails = set(), []
    if p.exists():
        data = json.loads(p.read_text())
        for pid, per in (data.get("personagens") or {}).items():
            ids.add(pid)
            for key in ("nome", "aparencia", "peep", "voz"):
                if key not in per:
                    fails.append(f"personagens.json: '{pid}' sem '{key}'")
            for eng in ("edge", "piper", "kokoro"):
                if eng not in (per.get("voz") or {}):
                    fails.append(f"personagens.json: '{pid}' sem voz '{eng}'")
            # coerência sexo/idade/físico × voz (regra do projeto)
            sexo, idade = per.get("sexo"), per.get("idade")
            if sexo not in ("f", "m"):
                fails.append(f"personagens.json: '{pid}' sem sexo (f/m)")
            if idade not in ("crianca", "jovem", "adulto", "idoso"):
                fails.append(f"personagens.json: '{pid}' sem idade válida")
            voz = per.get("voz") or {}
            edge_ok = ("Francisca" in voz.get("edge", "")) if sexo == "f" else ("Antonio" in voz.get("edge", ""))
            kok_ok = voz.get("kokoro", "").startswith("pf_") if sexo == "f" else voz.get("kokoro", "").startswith("pm_")
            if sexo in ("f", "m") and not edge_ok:
                fails.append(f"personagens.json: '{pid}' voz edge incoerente com sexo {sexo} ({voz.get('edge')})")
            if sexo in ("f", "m") and not kok_ok:
                fails.append(f"personagens.json: '{pid}' voz kokoro incoerente com sexo {sexo} ({voz.get('kokoro')})")
            if per.get("barba") and sexo != "m":
                fails.append(f"personagens.json: '{pid}' com barba mas sexo != m")
    else:
        fails.append("src/data/personagens.json não encontrado (elenco fixo)")
    _REGISTRY = (ids, fails)
    return _REGISTRY

def check_file(path, fmt=None):
    data = json.loads(Path(path).read_text())
    if fmt not in FORMATS:
        fmt = "reels" if (fmt == "short" or Path(path).name == "timings.json") else "youtube"
    F = FORMATS[fmt]
    group = FORMAT_GROUP[fmt]
    title_cpl = max(8, (F["w"] - 2 * F["padSide"]) // 38)
    sub_cpl = max(8, (F["w"] - 2 * F["padSide"]) // 22)
    pron = {}
    pp = ROOT / "data" / "pronunciacao.json"
    if pp.exists():
        pron = json.loads(pp.read_text()); pron.pop("_doc", None)
    pron_words = set()
    for k in pron:
        pron_words.update(re.sub(r"[^a-zà-ÿ]", "", w.lower()) for w in k.split())
    fails = []
    worst = 1.0
    cast_ids, cast_fails = load_registry()
    fails.extend(cast_fails)
    for idx, sc in enumerate(data["scenes"]):
        visual = sc.get("visual", "?")
        label = f"{Path(path).name} cena{idx} [{visual}] {sc.get('title','')!r}"
        if visual in FORBIDDEN:
            fails.append(f"{label}: visual proibido '{visual}' (chat não se usa)")
            continue
        for fld in ("peep", "speaker"):
            ref = sc.get(fld)
            if ref and str(ref).lower() not in cast_ids:
                fails.append(f"{label}: {fld} '{ref}' fora do elenco fixo (src/data/personagens.json)")
        words = sc.get("words", [])
        text_all = " ".join(w["t"] for w in words).lower()
        if "continua no próximo" in text_all:
            fails.append(f"{label}: 'continua no próximo episódio' proibido em conto fechado")
        for w in words:
            norm = re.sub(r"[^a-zà-ÿ]", "", w["t"].lower())
            if norm in AMBIGUOUS and norm not in pron_words:
                fails.append(f"{label}: heterófona '{w['t']}' sem entrada em data/pronunciacao.json")
        lines, nsent = caption_lines(words)
        for li, ln in enumerate(lines):
            if li == len(lines) - 1 and len(ln["words"]) == 1 and len(ln["words"][0]["t"]) <= 3 and len(lines) > 1:
                fails.append(f"{label}: palavra órfã na última linha: {ln['words'][0]['t']!r}")
        if visual in EXEMPT:
            continue
        budget = {**VISUAL_HEIGHTS.get("short", {}), **VISUAL_HEIGHTS.get("wide", {})}.get(visual)
        if budget is None:
            fails.append(f"{label}: visual sem altura registrada em VISUAL_HEIGHTS (tools/check_layout.py)")
            continue
        header_h = wrap_count(sc.get("title", ""), title_cpl) * 66 + 14 + wrap_count(sc.get("sub", ""), sub_cpl) * 44
        footer_h = len(lines) * 45 + max(0, len(lines) - 1) * 6 + max(0, nsent - 1) * 12
        avail = F["h"] - F["padTop"] - F["padBottom"] - header_h - footer_h - 72
        scale = avail / budget if budget else 1
        worst = min(worst, scale)
        if scale < 0.55:
            fails.append(f"{label}: visual {budget}px encolhe p/ {scale:.0%} do palco {avail}px (mínimo legível: 55%)")
    status = "OK " if not fails else "FALHA"
    print(f"[{status}] {Path(path).name} ({fmt}) menor escala do palco: {worst:.0%}")
    for f in fails:
        print(f"  - {f}")
    return not fails

def main(argv):
    fmt, files = None, []
    it = iter(argv[1:])
    for a in it:
        if a == "--format":
            fmt = next(it)
        else:
            files.append(a)
    if not files:
        files = sorted(str(p) for p in (ROOT / "src" / "data").glob("timings*.json"))
    ok = all([check_file(f, fmt) for f in files])
    print("check_layout:", "PASSOU" if ok else "FALHOU — corrija cenas/temas antes de renderizar")
    return 0 if ok else 1

if __name__ == "__main__":
    sys.exit(main(sys.argv))
