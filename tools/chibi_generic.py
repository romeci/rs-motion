#!/usr/bin/env python3
"""Rig chibi genérico a partir do registro (personagens.json): monta o
personagem com os helpers de chibi_cast (mesmas proporções da Beatriz)
usando pele/cabelo/roupa/estilo/sexo/idade/tipo do cadastro. Cobre
humano (long/short/bun/cap/pigtails, vestido ou calça+camisa, barba,
óculos em idoso) e animal (gato sentado paramétrico do Bidu).
Uso: .venv/bin/python tools/chibi_generic.py --id <id>
Saídas: assets/chibi/<id>-rig.json (+svg) e public/rigs/<id>.json."""
import argparse, json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from chibi_cast import (Rig, limb, ellipse, circle, lerp, legs, arms, face_base,
                        mouth_parts, human_bones, save, transform_rig, MOUTH)

ROOT = Path(__file__).resolve().parents[1]
CX = 320
INK = "#33231B"


def build_human(p):
    ap = p.get("aparencia") or {}
    skin, cab = ap.get("pele", "#F2C49B"), ap.get("cabelo", "#4A2E1F")
    roupa, calca = ap.get("roupa", "#2F7FB8"), ap.get("calca", "#232A45")
    estilo = ap.get("estiloCabelo", "short")
    female = p.get("sexo") == "f"
    idoso = p.get("idade") == "idoso"
    vestido = bool((p.get("visual") or {}).get("vestido"))
    r = Rig()
    if estilo in ("long", "pigtails"):
        r.P("hair_back",
            "M 320 26 C 448 26 538 126 546 284 C 550 386 530 476 484 526 C 458 556 420 552 398 528 "
            "C 386 514 374 516 362 528 C 330 556 310 556 278 528 C 266 516 254 514 242 528 "
            "C 220 552 182 556 156 526 C 110 476 90 386 94 284 C 102 126 192 26 320 26 Z", cab, "torso")
    legs(r, skin, "#7A4A2B" if vestido else "#4A2E1F", leg_fill=None if vestido else calca)
    r.P("neck", limb(CX, 418, CX, 492, 23, 23, 0), skin, "torso", 0)
    r.P("neck_shadow", ellipse(CX, 448, 30, 12), "#00000026", "torso", 0)
    if vestido:
        r.P("skirt", "M 224 566 C 212 618 198 662 184 702 Q 320 726 456 702 C 442 662 428 618 416 566 Q 320 588 224 566 Z", roupa, "pelvis")
        r.P("bodice", "M 232 486 Q 320 454 408 486 C 416 528 422 560 426 594 Q 320 618 214 594 C 218 560 224 528 232 486 Z", roupa, "torso")
        r.P("belt", "M 216 584 Q 320 608 424 584 L 426 604 Q 320 628 214 604 Z", calca, "torso")
        r.P("collar", ellipse(CX, 472, 52, 20), "#FFFFFF", "torso")
    else:
        r.P("pants", "M 228 566 C 220 620 214 664 226 706 Q 320 722 414 706 C 426 664 420 620 412 566 Q 320 590 228 566 Z", calca, "pelvis")
        r.P("bodice", "M 228 486 Q 320 452 412 486 C 424 536 430 572 428 606 Q 320 630 212 606 C 210 572 216 536 228 486 Z", roupa, "torso")
        r.P("collar", "M 282 470 Q 320 496 358 470 L 344 448 Q 320 462 296 448 Z", "#EDE4D3", "torso")
        if p.get("idade") != "crianca":
            for i, by in enumerate((522, 556, 590)):
                r.P(f"button_{i}", circle(CX, by, 7), "#3A2415", "torso", 0)
    face_base(r, skin, "#6B4226", blush=female, lash=female)
    for side, sgn in (("L", -1), ("R", 1)):
        ex, ey = (CX - 92, 284) if side == "L" else (CX + 92, 284)
        r.P(f"brow_{side}", f"M {ex - sgn * 40} {ey - 76} Q {ex} {ey - 90} {ex + sgn * 42} {ey - 80}",
            "#8C8578" if idoso else cab, "head", 11 if idoso else 7)
        if estilo == "long":
            cx = CX + sgn * 186
            r.P(f"hair_lock_{side}",
                f"M {cx - sgn * 30} 150 C {cx - sgn * 58} 240 {cx - sgn * 60} 360 {cx - sgn * 44} 470 "
                f"C {cx - sgn * 30} 528 {cx + sgn * 8} 556 {cx + sgn * 34} 540 C {cx + sgn * 46} 528 {cx + sgn * 34} 500 "
                f"C {cx + sgn * 22} 420 {cx + sgn * 26} 280 {cx + sgn * 6} 190 C {cx - sgn * 2} 162 {cx - sgn * 16} 146 {cx - sgn * 30} 150 Z",
                cab, "head")
        if estilo == "pigtails":
            r.P(f"pigtail_{side}", ellipse(CX + sgn * 188, 258, 42, 82), cab, "head")
            r.P(f"tie_{side}", circle(CX + sgn * 172, 176, 14), "#E84B6B", "head")
    if estilo == "bun":
        r.P("bun", circle(CX, 44, 40), cab, "head")
    if estilo == "cap":
        r.P("hair_front", "M 150 196 C 160 92 240 28 320 28 C 400 28 480 92 490 196 Z", cab, "head")
        r.P("cap_brim", ellipse(CX, 196, 178, 17), cab, "head")
    elif estilo == "pigtails":
        r.P("hair_front", "M 152 208 C 154 112 224 40 320 36 C 416 40 486 112 488 208 C 420 168 220 168 152 208 Z", cab, "head")
    elif estilo == "long":
        r.P("hair_front",
            "M 152 216 C 154 116 224 40 320 36 C 416 40 486 116 488 216 "
            "C 452 172 420 158 384 162 C 396 138 374 116 338 120 C 330 122 310 122 302 120 "
            "C 266 116 244 138 256 162 C 220 158 188 172 152 216 Z", cab, "head")
    else:  # short, bun, chifres/antenas (fallback curto no rig v1)
        r.P("hair_front",
            "M 158 212 C 162 104 228 34 320 30 C 412 34 478 104 482 212 C 450 150 416 118 378 118 "
            "C 384 96 362 78 332 84 C 326 85 314 85 308 84 C 278 78 256 96 262 118 C 224 118 190 150 158 212 Z",
            cab, "head")
    if idoso:
        for i, ry in enumerate((188, 206)):
            r.P(f"wrinkle_{i}", f"M 262 {ry} Q 320 {ry - 10} 378 {ry}", "#0000002e", "head", 4)
        for side, sgn in (("L", -1), ("R", 1)):
            ex, ey = (CX - 92, 284) if side == "L" else (CX + 92, 284)
            r.P(f"glass_{side}", ellipse(ex, ey, 64, 62), "none", "head", 6, "#241A12")
        r.P("glass_bridge", "M 292 282 Q 320 272 348 282", "none", "head", 6, "#241A12")
    if p.get("barba") and not female and idoso:
        r.P("mustache", "M 320 382 C 304 368 278 368 272 380 C 268 392 286 400 306 398 C 314 397 318 392 320 388 C 322 392 326 397 334 398 C 354 400 372 392 368 380 C 362 368 336 368 320 382 Z", cab, "head")
    r.P("nose", "M 315 334 Q 325 345 319 354", "#D98E63", "head", 4)
    mouth_parts(r)
    if vestido or female:
        arms(r, skin, skin, sleeve_fill=roupa, hand_fill=skin)
    else:
        arms(r, roupa, roupa, hand_fill=skin)
    return r, human_bones()


def build_animal(p):
    ap = p.get("aparencia") or {}
    fur, acc, belly = ap.get("pele", "#E8933C"), ap.get("cabelo", "#C46A1B"), ap.get("roupa", "#FBE8C8")
    pink = "#F2A0A0"
    r = Rig()
    def ang(a, b):
        return round(math_deg(a, b), 3)
    import math as _m
    def math_deg(a, b):
        return _m.degrees(_m.atan2(b[1] - a[1], b[0] - a[0]))
    def bone(n, par, a, b):
        return (n, {"parent": par, "x": a[0], "y": a[1], "rest": ang(a, b),
                    "len": round(_m.hypot(b[0] - a[0], b[1] - a[1]), 2)})
    bones = dict([
        bone("body", None, (320, 700), (320, 560)), bone("head", "body", (320, 560), (320, 400)),
        bone("tail", "body", (452, 742), (562, 796)), bone("paw_R", "body", (392, 704), (392, 796)),
        bone("paw_L", "body", (248, 704), (248, 796)),
    ])
    r.P("tail", limb(452, 742, 562, 796, 30, 24, 10), fur, "tail")
    r.P("tail_tip", ellipse(545, 790, 26, 22), acc, "tail", 0)
    for side, sgn in (("L", -1), ("R", 1)):
        r.P(f"hindpaw_{side}", ellipse(CX + sgn * 168, 772, 62, 34), fur, "body")
    r.P("body", "M 320 548 C 420 548 482 640 486 736 C 488 792 446 822 320 822 C 194 822 152 792 154 736 C 158 640 220 548 320 548 Z", fur, "body")
    r.P("chest", ellipse(CX, 700, 86, 108), belly, "body", 0)
    for side, sgn in (("L", -1), ("R", 1)):
        jx = CX + sgn * 72
        r.P(f"pawleg_{side}", limb(jx, 704, jx, 792, 26, 24, 3), fur, f"paw_{side}", 0)
        r.P(f"paw_{side}", ellipse(jx, 798, 34, 22), belly, f"paw_{side}")
    for side, sgn in (("L", -1), ("R", 1)):
        ex = CX + sgn * 132
        r.P(f"ear_{side}", f"M {ex - sgn * 62} 268 L {ex + sgn * 6} 128 L {ex + sgn * 66} 252 C {ex + sgn * 40} 282 {ex - sgn * 34} 288 {ex - sgn * 62} 268 Z", fur, "head")
        r.P(f"ear_in_{side}", f"M {ex - sgn * 34} 250 L {ex + sgn * 2} 170 L {ex + sgn * 38} 242 C {ex + sgn * 18} 262 {ex - sgn * 16} 264 {ex - sgn * 34} 250 Z", pink, "head", 0)
    r.P("head", ellipse(CX, 412, 196, 172), fur, "head")
    r.P("muzzle", ellipse(CX, 486, 96, 62), belly, "head", 0)
    for side, sgn in (("L", -1), ("R", 1)):
        ex, ey = CX + sgn * 88, 402
        r.P(f"eye_{side}", ellipse(ex, ey, 44, 54), "#57B368", "head", 4.5)
        r.P(f"pupil_{side}", ellipse(ex, ey, 11, 34), "#14100E", "head", 0)
        r.P(f"spark_{side}", circle(ex - 13, ey - 18, 10), "#FFFFFF", "head", 0)
    r.P("nose", "M 306 458 Q 320 450 334 458 Q 332 476 320 480 Q 308 476 306 458 Z", "#E86A7A", "head")
    r.P("mouth_closed", "M 320 480 L 320 492 M 320 492 Q 304 508 288 496 M 320 492 Q 336 508 352 496", "#7A3B12", "head", 5)
    r.P("mouth_open", "M 298 492 Q 320 502 342 492 Q 340 524 320 528 Q 300 524 298 492 Z", "#8E2F38", "head", 0)
    r.P("tongue_open", "M 308 514 Q 320 528 332 514 Q 320 520 308 514 Z", "#F28B9A", "head", 0)
    r.P("mouth_big", "M 288 490 Q 320 502 352 490 Q 350 536 320 542 Q 290 536 288 490 Z", "#8E2F38", "head", 0)
    r.P("tongue_big", "M 304 522 Q 320 540 336 522 Q 320 530 304 522 Z", "#F28B9A", "head", 0)
    for side, sgn in (("L", -1), ("R", 1)):
        for i, dy in enumerate((-16, 0, 16)):
            r.P(f"whisker_{side}{i}", f"M {CX + sgn * 84} {472 + dy} L {CX + sgn * 196} {458 + dy * 2}", "#7A3B12", "head", 6)
    rig2, bones2 = transform_rig(r, bones, 0.59, ay=822.0, dy=58.0)
    return rig2, bones2


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--id", required=True)
    a = ap.parse_args()
    cast = json.loads((ROOT / "src" / "data" / "personagens.json").read_text())["personagens"]
    if a.id not in cast:
        raise SystemExit(f"personagem não encontrado no registro: {a.id}")
    p = cast[a.id]
    is_animal = p.get("tipo") == "animal" or (p.get("visual") or {}).get("gato")
    rig, bones = build_animal(p) if is_animal else build_human(p)
    save(a.id, rig, bones, MOUTH)
    dst = ROOT / "public" / "rigs" / f"{a.id}.json"
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text((ROOT / "assets" / "chibi" / f"{a.id}-rig.json").read_text())
    print(f"rig pronto: {a.id} -> public/rigs/{a.id}.json")


if __name__ == "__main__":
    main()
