#!/usr/bin/env python3
"""Gera personagem 2D em SVG em camadas nomeadas p/ rig no BoneDry (bind_skin_2d).

Proporções por idade (fração da altura total H, medidas no sprite):
  adulto/idoso: cabeça ~34% | criança: ~44% | pernas/torso conforme layout abaixo.
Uso: python3 tools/svg_character.py --name beatriz --age adulto --sexo f [--vestido] [--barba] ...
Saídas: assets/bonedry-src/<name>.svg + <name>.bones.json (ossos em metros Y-up p/ o .bd).
Convencão BoneDry: load_svg(ppu=100) -> 100px = 1m; metros = (x_px/100, (Hpx-y_px)/100).
"""
import argparse, json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "bonedry-src"

def arc_ellipse(cx, cy, rx, ry):
    """Elipse como POLÍGONO de 24 lados (o parser de arcos do load_svg explode)."""
    pts = []
    for i in range(24):
        a = 2 * math.pi * i / 24
        pts.append(f"{cx + rx * math.cos(a):.1f} {cy + ry * math.sin(a):.1f}")
    return "M " + " L ".join(pts) + " Z"

def capsule(x1, y1, x2, y2, w1, w2):
    """Trapezio arredondado entre dois pontos (coords px, y-down)."""
    dx, dy = x2 - x1, y2 - y1
    L = max(1e-6, math.hypot(dx, dy)); ux, uy = -dy / L, dx / L
    pts = [(x1 + ux * w1, y1 + uy * w1), (x2 + ux * w2, y2 + uy * w2),
           (x2 - ux * w2, y2 - uy * w2), (x1 - ux * w1, y1 - uy * w1)]
    d = f"M {pts[0][0]:.1f} {pts[0][1]:.1f} L {pts[1][0]:.1f} {pts[1][1]:.1f} "
    d += f"Q {x2 + dx/L*w2:.1f} {y2 + dy/L*w2:.1f} {pts[2][0]:.1f} {pts[2][1]:.1f} "
    d += f"L {pts[3][0]:.1f} {pts[3][1]:.1f} Q {x1 - dx/L*w1:.1f} {y1 - dy/L*w1:.1f} {pts[0][0]:.1f} {pts[0][1]:.1f} Z"
    return d

def build(name, age, sexo, skin, hair_c, top_c, bottom_c, shoe_c, hair_style, beard, dress):
    # layout por idade (frações de H): quadril, joelho, cintura, ombro, pescoço
    lay = {
        "adulto": dict(hip=0.50, knee=0.27, waist=0.60, shoulder=0.78, neck=0.815, head=0.34),
        "idoso":  dict(hip=0.48, knee=0.25, waist=0.58, shoulder=0.75, neck=0.79, head=0.36),
        "jovem":  dict(hip=0.50, knee=0.27, waist=0.60, shoulder=0.78, neck=0.815, head=0.33),
        "crianca": dict(hip=0.44, knee=0.24, waist=0.52, shoulder=0.70, neck=0.75, head=0.44),
    }[age]
    H = {"adulto": 1.70, "idoso": 1.62, "jovem": 1.65, "crianca": 1.12}[age]
    PPU = 100
    Hp = round(H * PPU) + 16          # altura do viewBox (px) com folga no topo
    Wp = round(H * PPU * 0.62)
    CX = Wp / 2
    def X(xm): return CX + xm * PPU           # metros (centro=0) -> px
    def Y(ym): return Hp - ym * PPU           # metros do chão -> px (y-down)
    hip, knee, waist, shoulder, neck = (lay[k] * H for k in ("hip", "knee", "waist", "shoulder", "neck"))
    head_h = lay["head"] * H
    chin = H - head_h + 0.055 * H             # queixo sobreposto ao tronco (cartoon)
    face_cy = chin + head_h * 0.40
    head_w = head_h * 0.82
    hip_w, shoulder_w = 0.085 * H, 0.135 * H
    stroke = 'stroke="#221812" stroke-width="2.6"'
    parts = []  # (id, d, fill, bind_bones)
    def P(pid, d, fill, bones, extra=""):
        parts.append((pid, d, fill, bones, extra))
    # cabelo longo atrás (massa única; queixo livre — nunca cobre a mandíbula)
    if hair_style == "long":
        # elipse atrás da cabeça descendo até os ombros (queixo livre no centro)
        d = arc_ellipse(X(0), Y(face_cy + head_h * 0.16), head_w * 0.62 * PPU, head_h * 0.56 * PPU)
        P("hair_back", d, hair_c, ["torso", "head"])
    # pernas: coxa (bone leg) + canela/sapato (bone shin)
    for side, sgn in (("L", -1), ("R", 1)):
        hx, kx, ax = sgn * hip_w * 0.55, sgn * hip_w * 0.62, sgn * hip_w * 0.62
        thigh_c = bottom_c if not dress else skin
        P(f"leg_upper_{side}", capsule(X(hx), Y(hip), X(kx), Y(knee), (0.052*H)*PPU/2, (0.044*H)*PPU/2), thigh_c, [f"leg_upper_{side}"])
        shin_c = skin if dress else bottom_c
        d = capsule(X(kx), Y(knee), X(ax), Y(0.075*H), (0.042*H)*PPU/2, (0.036*H)*PPU/2)
        P(f"leg_shin_{side}", d, shin_c, [f"shin_{side}"])
        P(f"shoe_{side}", arc_ellipse(X(ax + sgn*0.018*H), Y(0.045*H), 0.052*H*PPU, 0.045*H*PPU), shoe_c, [f"shin_{side}"])
    # torso / vestido
    if dress:
        # corpete simples (sem autocruzamento) + saia separada presa ao quadril
        d = (f"M {X(-shoulder_w):.1f} {Y(shoulder):.1f} L {X(shoulder_w):.1f} {Y(shoulder):.1f} "
             f"L {X(0.105*H):.1f} {Y(waist):.1f} L {X(-0.105*H):.1f} {Y(waist):.1f} Z")
        P("torso", d, top_c, ["torso"])
        d2 = (f"M {X(-0.105*H):.1f} {Y(waist+0.03*H):.1f} L {X(0.105*H):.1f} {Y(waist+0.03*H):.1f} "
              f"L {X(0.16*H):.1f} {Y(knee+0.09*H):.1f} Q {X(0):.1f} {Y(knee+0.045*H):.1f} {X(-0.16*H):.1f} {Y(knee+0.09*H):.1f} Z")
        P("skirt", d2, top_c, ["pelvis"])
    else:
        d = (f"M {X(-shoulder_w):.1f} {Y(shoulder):.1f} C {X(-hip_w*1.15):.1f} {Y(waist):.1f} "
             f"{X(-hip_w*1.05):.1f} {Y(hip+0.03*H):.1f} {X(hip_w*1.05):.1f} {Y(hip+0.03*H):.1f} "
             f"C {X(hip_w*1.15):.1f} {Y(waist):.1f} {X(shoulder_w):.1f} {Y(shoulder):.1f} Z")
        P("torso", d, top_c, ["pelvis", "torso"])
        P("pelvis_part", capsule(X(-hip_w*1.02), Y(waist), X(hip_w*1.02), Y(hip-0.05*H), 1, 1).replace("M", "M", 1), bottom_c, ["pelvis"]) if False else None
    # braços: manga (upper) + antebraço/mão (fore, pele)
    for side, sgn in (("L", -1), ("R", 1)):
        sx, sy = sgn * shoulder_w * 0.98, shoulder
        ex, ey = sgn * (shoulder_w + 0.035*H), shoulder - 0.17*H
        wx, wy = sgn * (shoulder_w + 0.045*H), ey - 0.16*H
        P(f"arm_upper_{side}", capsule(X(sx), Y(sy), X(ex), Y(ey), (0.045*H)*PPU/2, (0.038*H)*PPU/2), top_c, [f"arm_upper_{side}"])
        d = capsule(X(ex), Y(ey), X(wx), Y(wy), (0.036*H)*PPU/2, (0.030*H)*PPU/2)
        P(f"arm_fore_{side}", d, skin, [f"arm_fore_{side}"])
        P(f"hand_{side}", arc_ellipse(X(wx), Y(wy), 0.034*H*PPU, 0.04*H*PPU), skin, [f"arm_fore_{side}"])
    # pescoço + orelhas + rosto
    P("neck", capsule(X(0), Y(neck), X(0), Y(chin+0.02*H), (0.032*H)*PPU/2, (0.032*H)*PPU/2), skin, ["head"])
    for side, sgn in (("L", -1), ("R", 1)):
        P(f"ear_{side}", arc_ellipse(X(sgn*head_w*0.46), Y(face_cy), head_w*0.09*PPU, head_h*0.09*PPU), skin, ["head"])
    P("face", arc_ellipse(X(0), Y(face_cy), head_w/2*PPU, head_h*0.44*PPU), skin, ["head"])
    # cabelo topo (cap + franja; estilos)
    top_y = Y(H - 0.012*H)
    cap = (f"M {X(-head_w*0.52):.1f} {Y(face_cy+head_h*0.34):.1f} "
           f"C {X(-head_w*0.5):.1f} {top_y:.1f} {X(head_w*0.5):.1f} {top_y:.1f} {X(head_w*0.52):.1f} {Y(face_cy+head_h*0.34):.1f} "
           f"Q {X(0):.1f} {Y(face_cy+head_h*0.52):.1f} {X(-head_w*0.52):.1f} {Y(face_cy+head_h*0.34):.1f} Z")
    P("hair_top", cap, hair_c, ["head"])
    if hair_style == "long":
        for i, fx in enumerate([-0.32, -0.11, 0.11, 0.32]):
            P(f"fringe_{i}", arc_ellipse(X(fx*head_w), Y(face_cy+head_h*0.36), head_h*0.085*PPU, head_h*0.085*PPU), hair_c, ["head"])
    if hair_style == "bun":
        P("bun", arc_ellipse(X(0), Y(H+0.01*H), head_h*0.16*PPU, head_h*0.16*PPU), hair_c, ["head"])
    if hair_style == "pigtails":
        for side, sgn in (("L", -1), ("R", 1)):
            P(f"pig_{side}", arc_ellipse(X(sgn*head_w*0.58), Y(face_cy+head_h*0.30), head_h*0.17*PPU, head_h*0.24*PPU), hair_c, ["head"])
            P(f"tie_{side}", arc_ellipse(X(sgn*head_w*0.47), Y(face_cy+head_h*0.42), head_h*0.045*PPU, head_h*0.045*PPU), "#F28BA8", ["head"])
    # barba (só homem, explícita)
    if beard:
        d = (f"M {X(-head_w*0.44):.1f} {Y(chin+head_h*0.30):.1f} C {X(-head_w*0.46):.1f} {Y(chin-head_h*0.06):.1f} "
             f"{X(0):.1f} {Y(chin-head_h*0.10):.1f} {X(head_w*0.46):.1f} {Y(chin-head_h*0.06):.1f} "
             f"C {X(head_w*0.46):.1f} {Y(chin+head_h*0.18):.1f} {X(-head_w*0.44):.1f} {Y(chin+head_h*0.30):.1f} Z")
        P("beard", d, hair_c, ["head"])
    # feições
    for side, sgn in (("L", -1), ("R", 1)):
        ex, ey = sgn * head_w * 0.20, face_cy + head_h * 0.05
        P(f"eye_{side}", arc_ellipse(X(ex), Y(ey), head_h*0.045*PPU, head_h*0.06*PPU), "#241E1A", ["head"])
        P(f"brow_{side}", f"M {X(ex-head_h*0.07):.1f} {Y(ey+head_h*0.11):.1f} Q {X(ex):.1f} {Y(ey+head_h*0.14):.1f} {X(ex+head_h*0.07):.1f} {Y(ey+head_h*0.11):.1f}",
          "none", ["head"], extra='fill="none" stroke="#3A2A1A" stroke-width="3" stroke-linecap="round"')
        P(f"cheek_{side}", arc_ellipse(X(sgn*head_w*0.30), Y(face_cy-head_h*0.16), head_h*0.085*PPU, head_h*0.05*PPU), "#F2A49B", ["head"], extra='opacity="0.55" stroke="none"')
    P("nose", arc_ellipse(X(0), Y(face_cy-head_h*0.06), head_h*0.035*PPU, head_h*0.03*PPU), "#E8B48C", ["head"])
    P("mouth", f"M {X(-head_w*0.16):.1f} {Y(face_cy-head_h*0.24):.1f} Q {X(0):.1f} {Y(face_cy-head_h*0.33):.1f} {X(head_w*0.16):.1f} {Y(face_cy-head_h*0.24):.1f}",
      "none", ["head"], extra='fill="none" stroke="#8A4A3A" stroke-width="3" stroke-linecap="round"')

    svg_parts = "".join(
        f'<path id="{pid}" d="{d}" fill="{fill}" {stroke if not extra or "stroke=" not in extra else ""} {extra}/>'
        for pid, d, fill, _b, extra in parts)
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {Wp} {Hp}">{svg_parts}</svg>'

    def B(name, parent, h, t):
        return {"name": name, "parent": parent, "head_m": [round(h[0], 4), round(h[1], 4)], "tail_m": [round(t[0], 4), round(t[1], 4)]}
    sx_c = CX / PPU  # centro em metros (x do viewBox)
    def mx(xm): return round(sx_c + xm, 4)
    bones = [
        B("pelvis", None, (0, hip), (0, waist)),
        B("torso", "pelvis", (0, waist), (0, neck)),
        B("head", "torso", (0, neck), (0, chin + head_h * 0.55)),
    ]
    for side, sgn in (("L", -1), ("R", 1)):
        bones.append(B(f"arm_upper_{side}", "torso", (sgn*shoulder_w*0.98, shoulder), (sgn*(shoulder_w+0.035*H), shoulder-0.17*H)))
        bones.append(B(f"arm_fore_{side}", f"arm_upper_{side}", (sgn*(shoulder_w+0.035*H), shoulder-0.17*H), (sgn*(shoulder_w+0.045*H), shoulder-0.33*H)))
        bones.append(B(f"leg_upper_{side}", "pelvis", (sgn*hip_w*0.55, hip), (sgn*hip_w*0.62, knee)))
        bones.append(B(f"shin_{side}", f"leg_upper_{side}", (sgn*hip_w*0.62, knee), (sgn*hip_w*0.62, 0.075*H)))
    bones = [{**b, "head_m": [mx(b["head_m"][0]), b["head_m"][1]], "tail_m": [mx(b["tail_m"][0]), b["tail_m"][1]]} for b in bones]
    binds = {pid: b for pid, _d, _f, b, _e in parts}
    return svg, {"bones": bones, "binds": binds, "H": H, "headFrac": lay["head"], "Wp": Wp, "Hp": Hp}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--name", required=True)
    ap.add_argument("--age", choices=["adulto", "idoso", "jovem", "crianca"], required=True)
    ap.add_argument("--sexo", choices=["f", "m"], required=True)
    ap.add_argument("--skin", default="#FFD9B3")
    ap.add_argument("--hair-color", default="#4A2E1F")
    ap.add_argument("--hair", default="short", choices=["long", "short", "bun", "pigtails", "cap"])
    ap.add_argument("--beard", action="store_true")
    ap.add_argument("--vestido", action="store_true")
    ap.add_argument("--top", default="#2F7FB8")
    ap.add_argument("--bottom", default="#232A45")
    ap.add_argument("--shoe", default="#1E2438")
    args = ap.parse_args()
    svg, spec = build(args.name, args.age, args.sexo, args.skin, args.hair_color, args.top, args.bottom,
                      args.shoe, args.hair, args.beard, args.vestido)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{args.name}.svg").write_text(svg)
    (OUT / f"{args.name}.bones.json").write_text(json.dumps(spec, indent=1))
    print(f"{args.name}: SVG {spec['Wp']}x{spec['Hp']} H={spec['H']}m headFrac={spec['headFrac']} partes={len(spec['binds'])} ossos={len(spec['bones'])}")

if __name__ == "__main__":
    main()
