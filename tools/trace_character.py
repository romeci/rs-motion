#!/usr/bin/env python3
"""Traça um personagem gerado (PNG fundo branco) em SVG vetorial p/ rig BoneDry.

Pipeline: chaveia o branco -> quantiza cores (k-means) -> contornos por região
(cv2) -> polígonos simplificados -> SVG com ids por região. Ossos derivados
da detecção de pele (cabeça/antebraços — mesma lógica de gen_character.py):
cada região é ligada aos 2 ossos mais próximos do seu centroide.

Uso: python3 tools/trace_character.py --image /tmp/cn_woman4.png --name beatriz [--dog]
Saídas: assets/bonedry-src/<name>.svg + <name>.bones.json (formato de svg_character.py)
"""
import argparse, json, math, sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from gen_character import keyout, skin_mask  # noqa: E402

def seg_dist(p, a, b):
    p, a, b = np.array(p, float), np.array(a, float), np.array(b, float)
    ab = b - a
    t = 0 if (ab == 0).all() else max(0.0, min(1.0, float(np.dot(p - a, ab) / np.dot(ab, ab))))
    return float(np.linalg.norm(p - (a + t * ab)))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--image", required=True)
    ap.add_argument("--name", required=True)
    ap.add_argument("--dog", action="store_true")
    ap.add_argument("--nosplit", action="store_true",
                    help="sem cortes nos joints: malha por região + skinning suave (reweight.py)")
    ap.add_argument("--age", choices=["adulto", "idoso", "jovem", "crianca", "chibi"], default="adulto",
                    help="faixa etária p/ validar proporção da cabeça")
    ap.add_argument("--k", type=int, default=18)
    args = ap.parse_args()

    rgba = keyout(Image.open(args.image))
    arr = np.asarray(rgba)
    alpha = arr[:, :, 3] > 40
    # bbox robusto: abertura morfológica remove ruído de borda (linhas soltas
    # de alfa no topo da imagem inflavam top=0 e a headFrac)
    alpha_open = cv2.morphologyEx(alpha.astype(np.uint8), cv2.MORPH_OPEN,
                                  cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))) > 0
    # remove specks (<0.05% do alfa): grudam nas bordas e inflam o bbox
    _nn, _lab, _st, _ct = cv2.connectedComponentsWithStats(alpha_open.astype(np.uint8), connectivity=8)
    _min_area = max(50.0, 0.0005 * float(alpha_open.sum()))
    _keep = np.zeros(alpha_open.shape, bool)
    for _i in range(1, _nn):
        if _st[_i][4] >= _min_area:
            _keep |= (_lab == _i)
    alpha_open = _keep
    ys, xs = np.where(alpha_open)
    top, bot, left, right = int(ys.min()), int(ys.max()), int(xs.min()), int(xs.max())
    touches_border = bool(alpha_open[:3, :].any() or alpha_open[-3:, :].any()
                          or alpha_open[:, :3].any() or alpha_open[:, -3:].any())
    Himg = rgba.size[1]
    def M(px, py):  # px (imagem) -> metros BoneDry (Y-up, ppu=100)
        return [round(px / 100.0, 4), round((Himg - py) / 100.0, 4)]

    # --- ossos a partir da detecção ---
    mask = skin_mask(rgba)
    n, labels, stats, cent = cv2.connectedComponentsWithStats(mask, connectivity=8)
    comps = []
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        comps.append({"i": i, "x": int(x), "y": int(y), "w": int(w), "h": int(h), "area": int(area),
                      "cx": float(cent[i][0]), "cy": float(cent[i][1])})
    cx_px = (left + right) / 2
    bones = []  # (name, parent, head_px, tail_px)
    if args.dog:
        bw = right - left; bh = bot - top
        def P(fx, fy): return (left + fx * bw, top + fy * bh)
        bones = [
            ("body", None, P(0.50, 0.62), P(0.50, 0.38)),
            ("head", "body", P(0.50, 0.38), P(0.50, 0.10)),
            ("tail_1", "body", P(0.80, 0.55), P(0.96, 0.38)),
            ("legFL", "body", P(0.36, 0.55), P(0.36, 0.97)),
            ("legFR", "body", P(0.60, 0.55), P(0.60, 0.97)),
            ("legBL", "body", P(0.22, 0.60), P(0.18, 0.97)),
            ("legBR", "body", P(0.76, 0.60), P(0.80, 0.97)),
        ]
    else:
        head_c = max((c for c in comps if c["y"] < top + 0.32 * (bot - top) and c["area"] > 200), key=lambda c: c["area"])
        neck_y = head_c["y"] + head_c["h"]
        # marcos derivados do pescoço (não frações fixas do adulto — no chibi
        # quadril/joelho a 50%/74% cairiam dentro da cabeça gigante)
        waist_y = neck_y + 0.10 * (bot - top); hip_y = neck_y + 0.18 * (bot - top)
        ankle_y = bot - 0.06 * (bot - top); knee_y = ankle_y - 0.55 * (ankle_y - hip_y)
        sh_y = neck_y - 0.02 * (bot - top)  # linha do ombro (logo acima da gola)
        bones = [
            ("pelvis", None, (cx_px, hip_y), (cx_px, waist_y)),
            ("torso", "pelvis", (cx_px, waist_y), (cx_px, neck_y)),
            ("head", "torso", (cx_px, neck_y), (cx_px, top + 0.06 * (bot - top))),
        ]
        arms = sorted([c for c in comps if c["cy"] > top + 0.45 * (bot - top) and c["area"] > 0.0015 * (bot - top) * (right - left)],
                      key=lambda c: c["cx"])
        if len(arms) >= 2:
            aL, aR = arms[0], arms[-1]
        else:
            aL = aR = head_c
        for side, a in (("L", aL), ("R", aR)):
            sgn = -1 if side == "L" else 1
            shx = a["cx"] + sgn * 0.02 * (right - left)
            tipx, tipy = a["cx"], a["y"] + a["h"] - 2
            # cotovelo anatômico ~42% ombro->mão (o topo da pele é o fim da
            # manga, NÃO o cotovelo — usar ele alongava o antebraço 3x)
            ebx = shx + 0.42 * (tipx - shx); eby = sh_y + 0.42 * (tipy - sh_y)
            # punho ~75% cotovelo->ponta dos dedos (mão articulada própria)
            wbx = ebx + 0.75 * (tipx - ebx); wby = eby + 0.75 * (tipy - eby)
            bones.append((f"arm_upper_{side}", "torso", (shx, sh_y), (ebx, eby)))
            bones.append((f"arm_fore_{side}", f"arm_upper_{side}", (ebx, eby), (wbx, wby)))
            bones.append((f"hand_{side}", f"arm_fore_{side}", (wbx, wby), (tipx, tipy)))
        for side, sgn in (("L", -1), ("R", 1)):
            hx = cx_px + sgn * 0.16 * (right - left) * 0.5
            bones.append((f"leg_upper_{side}", "pelvis", (hx, hip_y), (hx + sgn * 4, knee_y)))
            bones.append((f"shin_{side}", f"leg_upper_{side}", (hx + sgn * 4, knee_y), (hx + sgn * 4, ankle_y)))
            # pé: tornozelo -> ponta do sapato (para fora, vista frontal)
            bones.append((f"foot_{side}", f"shin_{side}", (hx + sgn * 4, ankle_y),
                          (hx + sgn * (4 + 0.09 * (right - left)), bot - 2)))

    bone_segs = [(nm, M(h[0], h[1]), M(t[0], t[1])) for nm, _p, h, t in bones]

    # --- quantização de cores + contornos ---
    cv2.setRNGSeed(0)
    px = arr[alpha][:, :3].astype(np.float32)
    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 24, 1.0)
    _ret, labels_k, centers = cv2.kmeans(px, args.k, None, criteria, 3, cv2.KMEANS_PP_CENTERS)
    label_img = np.full(alpha.shape, -1, np.int32)
    label_img[alpha] = labels_k.flatten()

    # --- validação de corpo COMPLETA (membros/detalhes/proporção) ---
    # Duros (FALHA -> exit 2): corpo cortado, proporção da cabeça fora da faixa
    # etária (style-lock), par de olhos simétrico, boca, pescoço, ombros/
    # tronco/quadril, 2 braços com mãos, pernas separadas e 2 pés/sapatos.
    # Avisos (não reprovam, mas ficam registrados): nariz, orelhas e dedos —
    # estilos cartoon podem omiti-los; conferir visualmente no frame final.
    Hgt = float(bot - top); visW = float(right - left)
    midx = (left + right) / 2.0
    def row_runs(y):
        row = alpha_open[int(y)]; runs = []; s = None
        for i, v in enumerate(row):
            if v and s is None: s = i
            if not v and s is not None: runs.append((s, i - 1)); s = None
        if s is not None: runs.append((s, len(row) - 1))
        return [(a, b) for a, b in runs if b - a + 1 >= 3]
    def wide_runs(y, min_frac=0.035):
        return [(a, b) for a, b in row_runs(y) if b - a + 1 >= min_frac * visW]
    widths = alpha_open[top:bot + 1, left:right + 1].sum(axis=1)
    max_w = float(widths.max()) if len(widths) else 0.0
    band_runs = lambda y0, y1: wide_runs((y0 + y1) / 2)  # placeholder simples
    report = []  # (nome, ok, duro)
    def chk(nome, ok, duro=True): report.append((nome, bool(ok), duro))
    chk("corpo inteiro na imagem (sem tocar bordas/corte)", not touches_border)
    if args.dog:
        hy = top + 0.15 * Hgt
        chk("cabeça no topo", len(wide_runs(hy, 0.20)) >= 1 and widths[min(int(0.15 * Hgt), len(widths) - 1)] >= 0.25 * max_w)
        good = sum(1 for f in (0.82, 0.88, 0.94) if len(wide_runs(top + f * Hgt, 0.04)) >= 2)
        chk(f"patas separadas em 2+ faixas ({good}/3)", good >= 2)
        face_box = (bones[1][2][0] - 0.25 * visW, bones[1][3][1], bones[1][2][0] + 0.25 * visW, bones[1][2][1])
        neck_y = bones[1][2][1]
    else:
        hx0, hy0, hx1, hy1 = head_c["x"], head_c["y"], head_c["x"] + head_c["w"], head_c["y"] + head_c["h"]
        face_box = (hx0, hy0, hx1, hy1)
        mid_face = (hx0 + hx1) / 2.0
        # proporção da cabeça (topo do alfa -> base da cabeça/pescoço) x idade
        head_frac_meas = (neck_y - top) / Hgt if Hgt else 0
        bands = {"adulto": (0.31, 0.42), "idoso": (0.31, 0.42), "jovem": (0.28, 0.42), "crianca": (0.40, 0.52), "chibi": (0.40, 0.60)}
        lo, hi = bands[args.age]
        chk(f"proporção cabeça {head_frac_meas:.2f} em [{lo:.2f},{hi:.2f}] ({args.age})", lo <= head_frac_meas <= hi)
        # feições = componentes NÃO-pele dentro do rosto preenchido (olhos,
        # sobrancelhas, boca, nariz): método que separa feição da pele —
        # limiar escuro/vermelho falhava (boca vermelha funde com a pele).
        _comp = (labels == head_c["i"]).astype(np.uint8) * 255
        _cnts, _ = cv2.findContours(_comp, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        _filled = np.zeros_like(_comp); cv2.drawContours(_filled, _cnts, -1, 255, -1)
        _interior = cv2.erode(_filled, np.ones((5, 5), np.uint8)) > 0
        _skincol = np.median(arr[:, :, :3][labels == head_c["i"]], axis=0)
        _dist = np.linalg.norm(arr[:, :, :3].astype(float) - _skincol, axis=2)
        _nons = (_dist > 50) & _interior & (arr[:, :, :3].astype(int).sum(axis=2) < 700)
        _nn2, _l2, _st2, _ct2 = cv2.connectedComponentsWithStats(_nons.astype(np.uint8), connectivity=8)
        feat = [{"x": int(_st2[i][0]), "y": int(_st2[i][1]), "w": int(_st2[i][2]), "h": int(_st2[i][3]),
                 "area": int(_st2[i][4]), "cx": float(_ct2[i][0]), "cy": float(_ct2[i][1])} for i in range(1, _nn2)]
        def face_frac(c): return (c["cy"] - hy0) / max(1.0, head_c["h"])
        def in_face(c, flo, fhi):
            return hx0 - 6 <= c["x"] and c["x"] + c["w"] <= hx1 + 6 and flo <= face_frac(c) <= fhi
        # olhos ABERTOS (ponto/oval) e FECHADOS (arco) são estados diferentes
        # do mesmo órgão — ambos contam como olho presente; falhar só sem par.
        def _is_arc(c): return c["w"] >= 2 * max(1, c["h"]) and c["h"] <= 0.12 * head_c["h"]
        _ew, _eh, _ea = (0.34, 0.38, 0.035) if args.age == "chibi" else (0.20, 0.20, 0.012)
        eyes = [c for c in feat if in_face(c, 0.25, 0.65) and not _is_arc(c) and c["w"] <= _ew * head_c["w"]
                and c["h"] <= _eh * head_c["h"] and 0.0004 * Hgt * visW <= c["area"] <= _ea * Hgt * visW]
        # olhão chibi: pupila escura pode ficar fora do interior erodido (franja
        # encosta no olho) — unir componentes escuros da caixa do rosto
        _darkm2 = (arr[:, :, :3].astype(int).sum(axis=2) < 300) & alpha
        _nnd, _ld, _std, _ctd = cv2.connectedComponentsWithStats(_darkm2.astype(np.uint8), connectivity=8)
        for _i in range(1, _nnd):
            _c = {"x": int(_std[_i][0]), "y": int(_std[_i][1]), "w": int(_std[_i][2]), "h": int(_std[_i][3]),
                  "area": int(_std[_i][4]), "cx": float(_ctd[_i][0]), "cy": float(_ctd[_i][1])}
            if in_face(_c, 0.25, 0.65) and not _is_arc(_c) and _c["w"] <= _ew * head_c["w"] \
                    and _c["h"] <= _eh * head_c["h"] and 0.0004 * Hgt * visW <= _c["area"] <= _ea * Hgt * visW:
                eyes.append(_c)
        arcs = [c for c in feat if in_face(c, 0.28, 0.52) and _is_arc(c) and 0.07 * head_c["w"] <= c["w"] <= 0.30 * head_c["w"]
                and c["area"] >= 0.00015 * Hgt * visW]
        def _pair(lst):
            L = [c for c in lst if c["cx"] < mid_face]; R = [c for c in lst if c["cx"] > mid_face]
            if not L or not R: return False, len(L), len(R)
            a = max(L, key=lambda c: c["area"]); b = max(R, key=lambda c: c["area"])
            return abs(a["cy"] - b["cy"]) <= 0.15 * head_c["h"], len(L), len(R)
        ok_open, nL, nR = _pair(eyes)
        ok_arc, aL_, aR_ = _pair(arcs)
        if ok_open:
            chk(f"olhos abertos L/R simétricos (L{nL}/R{nR})", True)
        elif ok_arc:
            chk(f"olhos FECHADOS em arco L/R simétricos (L{aL_}/R{aR_}) — presentes, expressão", True)
        else:
            # nível 2: arcos na franja/hairline (fora do interior da pele) —
            # máscara escura na caixa expandida do rosto, sem tocar a borda
            _dark2 = (arr[:, :, :3].astype(int).sum(axis=2) < 320) & alpha
            _nn3, _l3, _st3, _ct3 = cv2.connectedComponentsWithStats(_dark2.astype(np.uint8), connectivity=8)
            _ex0, _ex1 = int(hx0 - 0.18 * head_c["w"]), int(hx1 + 0.18 * head_c["w"])
            _cand = []
            for _i in range(1, _nn3):
                _x, _y, _w, _h, _a = (int(_st3[_i][0]), int(_st3[_i][1]), int(_st3[_i][2]), int(_st3[_i][3]), int(_st3[_i][4]))
                _cx, _cy = float(_ct3[_i][0]), float(_ct3[_i][1])
                _fr = (_cy - hy0) / max(1.0, head_c["h"])
                # faixa SÓ da linha dos olhos (>=0.28): arcos mais altos são
                # SOBRANCELHAS (ficam na franja) — não contam como olho fechado
                if _ex0 <= _x and _x + _w <= _ex1 and 0.28 <= _fr <= 0.55 and _w >= 2 * max(1, _h) \
                        and 0.04 * head_c["w"] <= _w <= 0.30 * head_c["w"] and _a >= 15 \
                        and _x > left + 2 and _x + _w < right - 2:
                    _cand.append((_cx, _cy, _a))
            _cL = [c for c in _cand if c[0] < mid_face]; _cR = [c for c in _cand if c[0] > mid_face]
            if _cL and _cR:
                chk(f"olhos FECHADOS em arco L/R (L{len(_cL)}/R{len(_cR)}) — presentes, expressão", True)
            elif _cand:
                chk(f"olho fechado parcial x{len(_cand)} (só um lado) — fonte ruim p/ rig", False)
            else:
                chk(f"olhos ausentes (abertos L{nL}/R{nR}, arcos L{aL_}/R{aR_})", False)
        _brows = [c for c in feat if _is_arc(c) and in_face(c, 0.08, 0.28)]
        chk(f"sobrancelhas x{len(_brows)} (arcos altos ≠ olhos)", len(_brows) >= 2, duro=False)
        mouths = [c for c in feat if in_face(c, 0.53, 0.95) and abs(c["cx"] - mid_face) <= 0.20 * head_c["w"]
                  and c["area"] >= 0.0003 * Hgt * visW]
        chk(f"boca visível x{len(mouths)} (falante precisa de boca)", len(mouths) >= 1)
        noses = [c for c in feat if in_face(c, 0.42, 0.68) and abs(c["cx"] - mid_face) <= 0.08 * head_c["w"] and c["w"] <= 0.10 * head_c["w"]]
        chk("nariz (detalhe central)", len(noses) >= 1, duro=False)
        chk("orelhas (conferir no frame; cabelo longo pode cobrir)", False, duro=False)
        # pescoço: coluna de pele logo abaixo da cabeça, centrada
        nband = mask[int(neck_y - 2):int(neck_y + 0.06 * Hgt) + 1, :]
        neck_cols = int(nband.any(axis=0).sum()) if nband.size else 0
        chk(f"pescoço (pele {neck_cols}px)", neck_cols >= 0.07 * visW)
        # ombros / tronco / quadril: larguras de alfa nas faixas certas
        # (fileiras relativas à cabeça no chibi — ombro logo abaixo do queixo)
        _rows = (max(0.34, head_frac_meas + 0.02), max(0.50, head_frac_meas + 0.18), max(0.62, head_frac_meas + 0.30)) if args.age == "chibi" else (0.34, 0.50, 0.62)
        for nome, f, mf in (("ombros", _rows[0], 0.30), ("tronco", _rows[1], 0.28), ("quadril", _rows[2], 0.25)):
            y = top + f * Hgt
            chk(f"{nome} (largura @{f:.2f})", widths[min(int(f * Hgt), len(widths) - 1)] >= mf * max_w)
        # --- proporções ALTURA/LARGURA e segmentos (mundo real, relativo à
        # altura; faixas largas p/ o cartoon com cabeça grande do elenco) ---
        hw = Hgt / max(1.0, visW)
        hw_band = (1.25, 2.2) if args.age == "chibi" else ((2.2, 3.2) if args.age == "crianca" else (2.8, 3.9))
        chk(f"altura/largura {hw:.2f} em [{hw_band[0]},{hw_band[1]}]", hw_band[0] <= hw <= hw_band[1])
        # marcos relativos à cabeça: no chibi o ombro fica logo abaixo do queixo
        _sh_f = max(0.34, head_frac_meas + 0.02) if args.age == "chibi" else 0.34
        _hip_f = max(0.58, head_frac_meas + 0.16) if args.age == "chibi" else 0.58
        hip_w = float(widths[min(int(_hip_f * Hgt), len(widths) - 1)])
        _hip_band = (0.24, 0.50) if args.age == "chibi" else (0.17, 0.32)
        chk(f"quadril/altura {hip_w / Hgt:.2f} em [{_hip_band[0]},{_hip_band[1]}] (real ~0.20)", _hip_band[0] <= hip_w / Hgt <= _hip_band[1])
        if args.age == "chibi":
            # cabelo comprido encosta no corpo: silhueta no ombro = cabelo+corpo;
            # proxy documentada = largura do tronco (fileira do quadril)
            sh_w = hip_w
            _sh_band = (0.24, 0.50)
            chk(f"ombros/altura {sh_w / Hgt:.2f} em [{_sh_band[0]},{_sh_band[1]}] (chibi: proxy = tronco)", _sh_band[0] <= sh_w / Hgt <= _sh_band[1])
        else:
            sh_w = float(widths[min(int(_sh_f * Hgt), len(widths) - 1)])
            chk(f"ombros/altura {sh_w / Hgt:.2f} em [0.20,0.34] (real ~0.24)", 0.20 <= sh_w / Hgt <= 0.34)
        _hs_hi = 1.25 if args.age == "chibi" else 1.05
        chk(f"cabeça/ombros {head_c['w'] / max(1.0, sh_w):.2f} em [0.35,{_hs_hi}] (real ~0.38; cartoon 3-cabeças ~0.8-1.0; chibi ~1)", 0.35 <= head_c["w"] / max(1.0, sh_w) <= _hs_hi)
        # braços: 2 lados, comprimentos parelhos, cada um terminando em mão
        if len(arms) >= 2:
            aL, aR = arms[0], arms[-1]
            chk("2 braços L/R da linha central", aL["cx"] < midx < aR["cx"])
            if args.age == "chibi":
                # manga cobre o braço superior: pele visível é só antebraço+mão —
                # simetria pelas pontas dos dedos (ambas abaixo do pescoço)
                _neck_y = head_c["y"] + head_c["h"]
                chk("braços parelhos (pontas simétricas, manga cobre o ombro)",
                    abs((aL["y"] + aL["h"]) - (aR["y"] + aR["h"])) < 0.05 * Hgt
                    and aL["y"] + aL["h"] > _neck_y and aR["y"] + aR["h"] > _neck_y)
            else:
                chk("braços compridos+parelhos", aL["h"] >= 0.16 * Hgt and aR["h"] >= 0.16 * Hgt
                    and 0.55 <= aL["h"] / max(1.0, aR["h"]) <= 1.8)
            def has_hand(a):
                m = (labels_skin == a["i"]) if False else None
                rows = []
                for yy in range(a["y"], a["y"] + a["h"]):
                    xs_ = np.where(mask[yy, a["x"]:a["x"] + a["w"]])[0]
                    rows.append(len(xs_))
                if len(rows) < 8: return False
                mid = rows[len(rows) // 4: 3 * len(rows) // 4]
                base = max(1, sorted(mid)[len(mid) // 2]) if mid else 1
                botq = max(rows[-max(2, len(rows) // 4):])
                taper = min(rows[-3:]) <= 0.6 * base
                return botq >= 0.80 * base and (taper or botq >= 1.05 * base)
            chk("mãos nas pontas dos antebraços", has_hand(aL) and has_hand(aR))
            tip_f = ((aL["y"] + aL["h"] - top) + (aR["y"] + aR["h"] - top)) / 2.0 / Hgt
            _tip_band = (0.55, 0.85) if args.age == "chibi" else (0.50, 0.70)
            chk(f"ponta dos dedos @{tip_f:.2f} da altura em [{_tip_band[0]},{_tip_band[1]}] (real: meio da coxa)", _tip_band[0] <= tip_f <= _tip_band[1])
            hand_len = 0.18 * (aL["h"] + aR["h"]) / 2.0
            chk(f"mão/rosto {hand_len / max(1.0, head_c['h']):.2f} (real ~1.0; cartoon menor)", 0.45 <= hand_len / max(1.0, head_c["h"]) <= 1.35, duro=False)
            chk("dedos (cartoon pode fundir em luva)", False, duro=False)
        else:
            chk("2 braços L/R", False); chk("mãos", False)
        # pernas separadas (2+ faixas) + 2 pés/sapatos na base
        good = sum(1 for f in (0.84, 0.88, 0.92, 0.96) if len(wide_runs(top + f * Hgt, 0.04)) >= 2)
        chk(f"pernas separadas em 2+ faixas ({good}/4)", good >= 2)
        # sapatos por fileira (sombra no chão liga os runs na projeção)
        shoes = []
        for _sf in (0.93, 0.90, 0.96):
            _rr = wide_runs(top + _sf * Hgt, 0.04)
            if len(_rr) >= 2:
                shoes = _rr; break
        if not shoes:
            shoes = wide_runs(top + 0.93 * Hgt, 0.04)
        chk(f"2 pés/sapatos na base (x{len(shoes)})", len(shoes) >= 2)
        if shoes:
            sw = [round((b - a + 1) / Hgt, 3) for a, b in shoes]
            _sw_hi = 0.17 if args.age == "chibi" else 0.13
            chk(f"extensão do sapato/altura {sw} em [0.035,{_sw_hi}] (frontal ~0.055; perfil p/ fora ~comprimento do pé 0.14; chibi pezão)", all(0.035 <= s <= _sw_hi for s in sw))
        sep_f = next((f for f in [x / 100 for x in range(50, 97, 2)] if len(wide_runs(top + f * Hgt, 0.04)) >= 2), None)
        if sep_f is not None:
            _leg_band = (0.08, 0.45) if args.age == "chibi" else (0.22, 0.52)
            chk(f"perna visível {1 - sep_f:.2f} da altura em [{_leg_band[0]},{_leg_band[1]}] (real: virilha ~0.50)", _leg_band[0] <= 1 - sep_f <= _leg_band[1])
    fails = [n for n, ok, duro in report if duro and not ok]
    for n_, ok, duro in report:
        tag = "OK " if ok else ("FALHA" if duro else "AVISO")
        print(f"  [{tag}] {n_}")
    if fails:
        print(f"VALIDAÇÃO FALHOU ({args.name}): {fails} — regenerar/corrigir a fonte antes de fatiar.")
        sys.exit(2)
    # --- coleta polígonos crus e FATIA nos joints (cotovelo + lateral do
    # ombro): malha única ombro->mão com peso geodésico errado descola/
    # dobra; peças separadas por joint bindam no osso certo.
    raw_polys = []
    for li in range(args.k):
        region = (label_img == li).astype(np.uint8) * 255
        contours, _hier = cv2.findContours(region, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        color = centers[li].astype(int)
        hex_c = "#%02X%02X%02X" % (color[0], color[1], color[2])
        for cnt in contours:
            _ca = cv2.contourArea(cnt)
            if _ca < 0.00025 * (bot - top) * (right - left):
                continue
            # dilata 3px: simplificação independente de cada contorno abre
            # rachaduras entre regiões vizinhas — overlap cobre as frestas
            _cm = np.zeros(label_img.shape, np.uint8)
            cv2.drawContours(_cm, [cnt], -1, 255, -1)
            _cm = cv2.dilate(_cm, np.ones((3, 3), np.uint8), iterations=9)
            _dcs, _ = cv2.findContours(_cm, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            for _dc in _dcs:
                approx = cv2.approxPolyDP(_dc, 2.2, True).reshape(-1, 2)
                if len(approx) >= 3:
                    raw_polys.append(([[float(p[0]), float(p[1])] for p in approx], hex_c, li))
    _pupil_boxes = []
    if not args.dog:
        # pupilas sintéticas: componentes escuros erodidos na caixa do rosto
        # (erosão rompe a ligação pupila-franja e separa o disco da pupila)
        _fmask = np.zeros(alpha.shape, bool); _fmask[max(0, hy0 - 6):hy1 + 7, max(0, hx0 - 6):hx1 + 7] = True
        _darkf = (arr[:, :, :3].astype(int).sum(axis=2) < 300) & alpha & _fmask
        _er = cv2.erode(_darkf.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=2)
        _er = cv2.dilate(_er, np.ones((3, 3), np.uint8), iterations=1)
        _nnd, _ld, _std, _ctd = cv2.connectedComponentsWithStats(_er, connectivity=8)
        _dark_li = int(np.argmin(centers.sum(axis=1)))
        for _i in range(1, _nnd):
            if _std[_i][4] < 150:
                continue
            _cx0, _cy0, _cw, _ch = int(_std[_i][0]), int(_std[_i][1]), int(_std[_i][2]), int(_std[_i][3])
            _fx0 = hx0 - 6 + 0.05 * (hx1 - hx0); _fx1 = hx1 - 0.05 * (hx1 - hx0)
            if not (_cx0 >= _fx0 and _cx0 + _cw <= _fx1 and _cw < 0.35 * (hx1 - hx0) and _ch < 0.35 * (hy1 - hy0)):
                continue  # rede cabelo/franja, não pupila
            _pupil_boxes.append((_cx0, _cy0, _cx0 + _cw, _cy0 + _ch))
            # círculo centrado na ESCLERA correspondente (centroide escuro é
            # viesado pelos cílios p/ cima-fora); raio = 0,40*largura da esclera
            _pcx, _pcy = float(_ctd[_i][0]), float(_ctd[_i][1])
            _pr = max(6.0, _cw * 0.41)
            _wm = (arr[:, :, :3].astype(int).sum(axis=2) > 680) & alpha & _fmask
            _nnw, _lw, _stw, _ctw = cv2.connectedComponentsWithStats(_wm.astype(np.uint8), connectivity=8)
            _best = None
            for _j in range(1, _nnw):
                if _stw[_j][4] >= 500 and 50 <= _stw[_j][2] <= 180:
                    _dd = math.hypot(float(_ctw[_j][0]) - _pcx, float(_ctw[_j][1]) - _pcy)
                    if _best is None or _dd < _best[0]:
                        _best = (_dd, float(_ctw[_j][0]), float(_ctw[_j][1]), int(_stw[_j][2]),
                                 (int(_stw[_j][0]), int(_stw[_j][1]), int(_stw[_j][2]), int(_stw[_j][3])))
            if _best is not None and _best[0] < 0.35 * (hx1 - hx0):
                _sb = _best[4]
                _pcx, _pcy, _pr = _sb[0] + _sb[2] / 2, _sb[1] + _sb[3] / 2, max(6.0, _sb[2] * 0.38)
            _circ = [[_pcx + _pr * math.cos(2 * math.pi * _k / 24), _pcy + _pr * math.sin(2 * math.pi * _k / 24)] for _k in range(24)]
            raw_polys.append((_circ, "#0A0A0A", _dark_li))
            # esclera sintética concêntrica (anel real triangula com buraco)
            _sr = _pr * 1.45
            _scirc = [[_pcx + _sr * math.cos(2 * math.pi * _k / 24), _pcy + _sr * math.sin(2 * math.pi * _k / 24)] for _k in range(24)]
            raw_polys.append((_scirc, "#FFFFFF", int(np.argmax(centers.sum(axis=1)))))
    def _clip_half(poly, P, n, keep_neg):
        def sd(p): return (p[0] - P[0]) * n[0] + (p[1] - P[1]) * n[1]
        def inside(p): return sd(p) <= 1e-9 if keep_neg else sd(p) >= -1e-9
        out = []
        for i in range(len(poly)):
            cur, prv = poly[i], poly[i - 1]
            dc, dp = sd(cur), sd(prv)
            cin = dc <= 1e-9 if keep_neg else dc >= -1e-9
            pin = dp <= 1e-9 if keep_neg else dp >= -1e-9
            if cin:
                if not pin:
                    t = dp / (dp - dc) if dp != dc else 0.0
                    out.append([prv[0] + t * (cur[0] - prv[0]), prv[1] + t * (cur[1] - prv[1])])
                out.append(cur)
            elif pin:
                t = dp / (dp - dc) if dp != dc else 0.0
                out.append([prv[0] + t * (cur[0] - prv[0]), prv[1] + t * (cur[1] - prv[1])])
        return out
    def _poly_area(poly):
        return abs(sum(poly[i][0] * poly[i - 1][1] - poly[i - 1][0] * poly[i][1] for i in range(len(poly)))) / 2.0
    shoulder_x = {}; elbow_line = {}; wrist_y = {}; wrist_line = {}; knee_line = {}; ankle_line = {}; leg_cx = {}
    if not args.dog:
        _bmap = {nm: (h, t) for nm, _p, h, t in bones}
        def _unit(a, b):
            vx, vy = b[0] - a[0], b[1] - a[1]; vl = max(1e-9, math.hypot(vx, vy))
            return (vx / vl, vy / vl)
        for _side in ("L", "R"):
            wrist_y[_side] = _bmap[f"arm_fore_{_side}"][1][1]
            _S = _bmap[f"arm_upper_{_side}"][0]; _E = _bmap[f"arm_fore_{_side}"][0]
            _Wr = _bmap[f"arm_fore_{_side}"][1]; _Tip = _bmap[f"hand_{_side}"][1]
            shoulder_x[_side] = _S[0]
            elbow_line[_side] = (list(_E), _unit(_S, _Wr))
            wrist_line[_side] = (list(_Wr), _unit(_E, _Tip))
            _K = _bmap[f"shin_{_side}"][0]; _A = _bmap[f"shin_{_side}"][1]; _Toe = _bmap[f"foot_{_side}"][1]
            leg_cx[_side] = _bmap[f"leg_upper_{_side}"][0][0]
            knee_line[_side] = (list(_K), _unit(_K, _A))
            ankle_line[_side] = (list(_A), _unit(_A, _Toe))
        # splits com OVERLAP nos joints: (P, n, filtro, overlap_px)
        # filtro "all" | "outer" (centroide fora do miolo) | "leg" (corredor da perna)
        _split_lines = []
        for _side in ("L", "R"):
            _sx = shoulder_x[_side] + (0.02 * (right - left) if _side == "L" else -0.02 * (right - left))
            _split_lines.append(([_sx, _bmap[f"arm_upper_{_side}"][0][1]], (1.0, 0.0), "all", 0.045 * (right - left)))
        for _side in ("L", "R"):
            _P, _n = elbow_line[_side]; _split_lines.append((_P, _n, "outer", 0.07 * (bot - top)))
            _P, _n = wrist_line[_side]; _split_lines.append((_P, _n, "outer", 0.02 * (bot - top)))
            _P, _n = knee_line[_side]; _split_lines.append((_P, _n, "leg", 0.05 * (bot - top)))
            _P, _n = ankle_line[_side]; _split_lines.append((_P, _n, "leg", 0.04 * (bot - top)))
        # linha da axila: abaixo dela a tira lateral do vestido é corpo, não braço
        _split_lines.append(([cx_px, sh_y + 0.08 * (bot - top)], (0.0, 1.0), "outer", 0.03 * (bot - top)))
        _core_lo = min(shoulder_x.values()) + 0.10 * (right - left)
        _core_hi = max(shoulder_x.values()) - 0.10 * (right - left)
        if args.nosplit:
            _split_lines = []
        for _P, _n, _kind, _ov in _split_lines:
            _new = []
            for _poly, _hex, _li in raw_polys:
                _ds = [(p[0] - _P[0]) * _n[0] + (p[1] - _P[1]) * _n[1] for p in _poly]
                _cenx = sum(p[0] for p in _poly) / len(_poly)
                _ceny = sum(p[1] for p in _poly) / len(_poly)
                _bw = max(p[0] for p in _poly) - min(p[0] for p in _poly)
                _btop = min(p[1] for p in _poly)
                _skip = False
                if _kind == "outer" and _core_lo <= _cenx <= _core_hi:
                    _skip = True
                elif _kind == "leg" and not (_ceny > hip_y and _btop >= hip_y - 0.05 * (bot - top) and _bw < 0.22 * (right - left)):
                    _skip = True
                if min(_ds) >= -1e-9 or max(_ds) <= 1e-9 or _skip:
                    _new.append((_poly, _hex, _li))
                else:
                    _Pn = [_P[0] - _ov * _n[0], _P[1] - _ov * _n[1]]
                    _Pp = [_P[0] + _ov * _n[0], _P[1] + _ov * _n[1]]
                    _cpn = _clip_half(_poly, _Pp, _n, True)
                    _cpp = _clip_half(_poly, _Pn, _n, False)
                    for _cp in (_cpn, _cpp):
                        if len(_cp) >= 3 and _poly_area(_cp) >= 0.00025 * (bot - top) * (right - left):
                            _new.append((_cp, _hex, _li))
            raw_polys = _new
    parts, binds = [], {}
    layer_sorted = []
    _pid_count = {}
    for approx_list, hex_c, li in raw_polys:
        approx = np.array(approx_list, float)
        area = _poly_area(approx_list)
        if len(approx) < 3:
            continue
        _pid_count[li] = _pid_count.get(li, 0) + 1
        pid = f"r{li}_{_pid_count[li]}"
        cen = approx.mean(axis=0)
        # contorno preto (label mais escura) nas zonas de braço/perna vira fio
        # ao girar a peça rígida — descartar só essas; fills ficam limpos.
        # Na cara: descartar só pedaços sobre as pupilas (rede gigante cobriria
        # os olhos; o resto da rede cola as bordas)
        if not args.dog and li == int(np.argmin(centers.sum(axis=1))) and hex_c != "#0A0A0A":
            _in_core_drop = shoulder_x.get("L", 0) + 0.06 * (right - left) <= cen[0] <= shoulder_x.get("R", 1 << 30) - 0.06 * (right - left)
            if cen[1] >= sh_y and not _in_core_drop:
                continue
            if any(approx[:, 0].max() >= _x0 - 12 and approx[:, 0].min() <= _x1 + 12
                   and approx[:, 1].max() >= _y0 - 12 and approx[:, 1].min() <= _y1 + 12
                   for _x0, _y0, _x1, _y1 in _pupil_boxes):
                continue
        # esclera real (branco) na pupila: anel triangula com buraco — fora (sintética cobre)
        if not args.dog and li == int(np.argmax(centers.sum(axis=1))) and hex_c != "#FFFFFF":
            if any(approx[:, 0].max() >= _x0 - 12 and approx[:, 0].min() <= _x1 + 12
                   and approx[:, 1].max() >= _y0 - 12 and approx[:, 1].min() <= _y1 + 12
                   for _x0, _y0, _x1, _y1 in _pupil_boxes):
                continue
        d = "M " + " L ".join(f"{p[0]:.1f} {p[1]:.1f}" for p in approx) + " Z"
        parts.append(f'<path id="{pid}" d="{d}" fill="{hex_c}" stroke="none"/>')
        cen_m = M(cen[0], cen[1])
        # peça RÍGIDA de um osso só (overlap nos joints cobre a emenda;
        # peso geodésico multi-osso colapsava as peças do braço)
        cand_segs = bone_segs
        if not args.dog:
            _side = "L" if cen[0] < (left + right) / 2 else "R"
            _in_core = shoulder_x.get("L", 0) + 0.06 * (right - left) <= cen[0] <= shoulder_x.get("R", 1 << 30) - 0.06 * (right - left)
            _nonarm = [b for b in bone_segs if not b[0].startswith(("arm_", "hand_"))]
            if cen[1] < hip_y:
                _nonarm = [b for b in _nonarm if b[0] in ("pelvis", "torso", "head")] or _nonarm
            elif cen[1] < knee_y:
                _nonarm = [b for b in _nonarm if not b[0].startswith("foot_")] or _nonarm
            _nonarm = _nonarm or bone_segs
            _bw = float(approx[:, 0].max() - approx[:, 0].min()); _bh = float(approx[:, 1].max() - approx[:, 1].min())
            _btop = float(approx[:, 1].min())
            _leg_side = "L" if abs(cen[0] - leg_cx.get("L", 0)) < abs(cen[0] - leg_cx.get("R", 1 << 30)) else "R"
            _leg_zone = (cen[1] > hip_y and _btop >= hip_y - 0.05 * (bot - top) and _bw < 0.22 * (right - left)
                         and abs(cen[0] - leg_cx[_leg_side]) < 0.10 * (right - left))
            _skin_any = float(np.linalg.norm(centers[li].astype(float) - _skincol)) < 150
            _hairfill = float(centers[li].sum()) < 220 and not _skin_any
            _dressfill = not _skin_any and float(centers[li].sum()) >= 220
            if cen[1] < neck_y:
                # rosto/cabelo alto: TUDO no osso da cabeça (senão pupila e
                # sobrancelha giram separadas na inclinação)
                cand_segs = [b for b in bone_segs if b[0] == "head"] or _nonarm
            elif cen[1] < sh_y or (_in_core and not _skin_any):
                cand_segs = _nonarm
            elif _leg_zone:
                _K, _kn = knee_line[_leg_side]
                _sdk = (cen[0] - _K[0]) * _kn[0] + (cen[1] - _K[1]) * _kn[1]
                if _sdk < 0:
                    _bone = f"leg_upper_{_leg_side}"
                else:
                    _A, _an = ankle_line[_leg_side]
                    _sda = (cen[0] - _A[0]) * _an[0] + (cen[1] - _A[1]) * _an[1]
                    _bone = f"shin_{_leg_side}" if _sda < 0 else f"foot_{_leg_side}"
                cand_segs = [b for b in bone_segs if b[0] == _bone] or _nonarm
            elif _hairfill:
                # mecha de cabelo abaixo do queixo: pendura no torso, nunca no braço
                cand_segs = _nonarm
            elif _dressfill:
                # tecido do vestido: corpo sempre, nunca braço/mão (sem spike)
                cand_segs = [b for b in bone_segs if b[0] in ("torso", "pelvis")] or _nonarm
            else:
                _E, _n = elbow_line[_side]
                _sd = (cen[0] - _E[0]) * _n[0] + (cen[1] - _E[1]) * _n[1]
                _skin = float(np.linalg.norm(centers[li].astype(float) - _skincol)) < 150
                _dark = float(centers[li].sum()) < 110  # só contorno preto, não sombra de tecido
                _fore_seg = next((b for b in bone_segs if b[0] == f"arm_fore_{_side}"), None)
                _near_fore = _fore_seg is not None and seg_dist(cen_m, _fore_seg[1], _fore_seg[2]) < 0.25 \
                    and _bh < 0.18 * (bot - top)
                _hand_seg = next((b for b in bone_segs if b[0] == f"hand_{_side}"), None)
                _near_hand = _hand_seg is not None and seg_dist(cen_m, _hand_seg[1], _hand_seg[2]) < 0.25 \
                    and _bh < 0.15 * (bot - top)
                _Wp, _wn = wrist_line[_side]
                _sdw = (cen[0] - _Wp[0]) * _wn[0] + (cen[1] - _Wp[1]) * _wn[1]
                _upper_seg = next((b for b in bone_segs if b[0] == f"arm_upper_{_side}"), None)
                _near_upper = _upper_seg is not None and seg_dist(cen_m, _upper_seg[1], _upper_seg[2]) < 0.18 \
                    and _bh < 0.15 * (bot - top)
                _fw = float(np.mean([((p[0] - _Wp[0]) * _wn[0] + (p[1] - _Wp[1]) * _wn[1]) > 0 for p in approx]))
                if _skin_any and abs(cen[0] - cx_px) < 0.06 * (right - left) and cen[1] < sh_y + 0.12 * (bot - top):
                    cand_segs = _nonarm  # pescoço/peito central de pele
                elif _sd < 0 and (_skin or cen[1] <= sh_y + 0.08 * (bot - top) or (_dark and _near_upper)):
                    cand_segs = [b for b in bone_segs if b[0] == f"arm_upper_{_side}"] or bone_segs
                elif _sd < 0:
                    cand_segs = _nonarm
                elif _fw >= 0.45 and (_skin or (_dark and _near_hand)):
                    cand_segs = [b for b in bone_segs if b[0] == f"hand_{_side}"] or bone_segs
                elif _skin or (_dark and _near_fore):
                    cand_segs = [b for b in bone_segs if b[0] == f"arm_fore_{_side}"] or bone_segs
                else:
                    # tecido/caindo na zona do braço: gruda no corpo, nunca no braço
                    cand_segs = [b for b in bone_segs if b[0] in ("torso", "pelvis")] or _nonarm
        near = sorted(cand_segs, key=lambda b: seg_dist(cen_m, b[1], b[2]))[:1]
        _zb = near[0][0]
        if args.nosplit and not args.dog:
            # candidatos do skinning suave: osso da zona + pai + filhos
            _par = {nm: par for nm, par, _h, _t in bones}
            _cands = [_zb]
            if _par.get(_zb):
                _cands.append(_par[_zb])
            _cands += [nm for nm, par, _h, _t in bones if par == _zb]
            binds[pid] = list(dict.fromkeys(_cands))
        else:
            binds[pid] = [_zb]
        # camada de pintura: fundo(0) -> corpo(1) -> rosto/esclera(2) -> feições(3) -> pupila sintética(4)
        in_head = face_box[0] - 6 <= cen[0] <= face_box[2] + 6 and face_box[1] - 6 <= cen[1] <= face_box[3] + 6
        lum = float(centers[li].sum())
        if hex_c == "#0A0A0A":
            rank = 4
        elif not args.dog and li == int(np.argmin(centers.sum(axis=1))):
            rank = 0  # rede de contorno: atrás do cabelo marrom
        elif not args.dog and _hairfill:
            rank = 0.5
        elif in_head and area < 0.015 * (bot - top) * (right - left):
            rank = 3
        elif in_head:
            rank = 2
        elif cen[1] < neck_y and lum < 320:
            rank = 0  # cabelo atrás
        else:
            rank = 1
        layer_sorted.append((rank, -float(area), pid))

    if not args.dog:
        from collections import Counter as _Counter
        _cnt = _Counter(b for _bl in binds.values() for b in _bl)
        _missing = [f"{_p}_{_s}" for _p in ("hand", "foot", "shin") for _s in ("L", "R") if _cnt.get(f"{_p}_{_s}", 0) == 0]
        print(f"  peças/osso: mão={_cnt.get('hand_L',0)}/{_cnt.get('hand_R',0)} pé={_cnt.get('foot_L',0)}/{_cnt.get('foot_R',0)} canela={_cnt.get('shin_L',0)}/{_cnt.get('shin_R',0)} coxa={_cnt.get('leg_upper_L',0)}/{_cnt.get('leg_upper_R',0)}")
        if _missing:
            print(f"VALIDAÇÃO FALHOU ({args.name}): ossos sem peça { _missing} — mão/pé/canela precisam existir p/ movimento completo.")
            sys.exit(2)
    Wimg, Himg = rgba.size
    part_by_id = {}
    for pstr in parts:
        import re as _re
        m = _re.search(r'id="(r\d+_\d+)"', pstr)
        if m:
            part_by_id[m.group(1)] = pstr
    ordered = [part_by_id[pid] for _rk, _na, pid in sorted(layer_sorted) if pid in part_by_id]
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {Wimg} {Himg}">' + "".join(ordered) + "</svg>"
    out = ROOT / "assets" / "bonedry-src"
    out.mkdir(parents=True, exist_ok=True)
    (out / f"{args.name}.svg").write_text(svg)
    spec_bones = [{"name": nm, "parent": par, "head_m": M(h[0], h[1]), "tail_m": M(t[0], t[1])} for nm, par, h, t in bones]
    # cabeça: headFrac medido (topo do alfa -> base do osso da cabeça em metros)
    top_m = M(cx_px, top)[1]; neck_m = M(cx_px, bones[2][2][1])[1] if not args.dog else M(cx_px, bones[1][2][1])[1]
    total_m = M(cx_px, bot)[1]
    head_frac = round(abs(top_m - neck_m) / max(1e-6, abs(top_m - total_m)), 3)
    # boca: pids cujos centroides caem sobre os componentes de boca detectados
    mouth_parts = []
    if not args.dog:
        mc = [(m["cx"], m["cy"]) for m in mouths]
        cen_by_pid = {}; range_by_pid = {}
        for pstr in parts:
            import re as _re2
            mm = _re2.search(r'id="(r\d+_\d+)"', pstr)
            dd = _re2.search(r'd="M ([^"]+)"', pstr)
            if mm and dd:
                nums = [float(v) for v in _re2.findall(r"-?\d+\.?\d*", dd.group(1))]
                xs_ = nums[0::2]; ys_ = nums[1::2]
                if xs_ and ys_:
                    cen_by_pid[mm.group(1)] = (sum(xs_) / len(xs_), sum(ys_) / len(ys_))
                    range_by_pid[mm.group(1)] = ((min(xs_), max(xs_)), (min(ys_), max(ys_)))
        for pid, (px_, py_) in cen_by_pid.items():
            (_x0, _x1), (_y0, _y1) = range_by_pid[pid]
            _small = (_y1 - _y0) < 0.35 * head_c["h"] and (_x1 - _x0) < 0.55 * head_c["w"]
            if _small and mc and min((px_ - mx) ** 2 + (py_ - my) ** 2 for mx, my in mc) <= (0.06 * Hgt) ** 2:
                mouth_parts.append(pid)
    # ordem de bind = ordem de desenho (z): trás (cabelo de fundo) -> corpo -> rosto
    binds = {pid: binds[pid] for _rk, _na, pid in sorted(layer_sorted) if pid in binds}
    (out / f"{args.name}.bones.json").write_text(json.dumps(
        {"bones": spec_bones, "binds": binds, "mouth_parts": mouth_parts, "H": round(float(bot - top) / 100, 3), "headFrac": head_frac}, indent=1))
    print(f"{args.name}: {len(parts)} regiões, {len(bones)} ossos, headFrac={head_frac} -> assets/bonedry-src/{args.name}.svg")

if __name__ == "__main__":
    main()
