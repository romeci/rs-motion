#!/usr/bin/env python3
"""Fatia um personagem gerado por modelo local (fundo branco sólido) em peças animáveis.

Uso:
  python3 tools/gen_character.py --image /tmp/woman.png --name beatriz-gen
  python3 tools/gen_character.py --image /tmp/dog.png --name bidu --whole

Pipeline: chaveia o branco (alfa com feather) -> detecta pele (cabeça/antebraços)
-> fatias: base (sem cabeça/braços), armL/armR (manga+antebraço+mão, pivô no ombro),
head (cabeça+pescoço, pivô no pescoço). Saída em public/chars/<name>/ + meta.json
(pivôs em fração do canvas) p/ src/components/SlicedCharacter.tsx.
Licença: imagens geradas com Z-Image-Turbo (Apache-2.0) = criação própria.
Limite honesto: boca é a da imagem gerada (falar = bob da cabeça + legenda);
giros de braço >~50° mostram a emenda no ombro.
"""
import argparse, json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]

def keyout(im):
    arr = np.asarray(im.convert("RGB")).astype(np.int16)
    d = 255 - arr.min(axis=2)
    a = np.clip(d / 26.0, 0, 1)
    a[d < 4] = 0
    out = im.convert("RGBA").copy()
    out.putalpha(Image.fromarray((a * 255).astype(np.uint8)))
    return out

def skin_mask(rgba):
    arr = np.asarray(rgba.convert("RGB")).astype(np.int16)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    alpha = np.asarray(rgba)[:, :, 3] > 40
    m = (r > 185) & (g > 118) & (b > 92) & (r > b + 18) & (g > b + 3) & (r > g + 6)
    return (m & alpha).astype(np.uint8)

def erase_rect(rgba, x0, y0, x1, y1, feather=5):
    """Apaga um retângulo (alfa 0) com bordas suaves."""
    w, h = rgba.size
    mask = Image.new("L", (w, h), 0)
    px = mask.load()
    for yy in range(max(0, y0), min(h, y1)):
        for xx in range(max(0, x0), min(w, x1)):
            px[xx, yy] = 255
    mask = mask.filter(ImageFilter.GaussianBlur(feather))
    a = np.asarray(rgba)[:, :, 3].astype(np.int16)
    m = np.asarray(mask).astype(np.int16)
    a = np.clip(a - m, 0, 255).astype(np.uint8)
    rgba.putalpha(Image.fromarray(a))
    return rgba

def piece_from(src, box):
    """Recorte em canvas cheio (transparente fora da caixa) p/ manter o pivô simples."""
    out = Image.new("RGBA", src.size, (0, 0, 0, 0))
    out.paste(src, (0, 0))
    a = np.asarray(out)[:, :, 3]
    keep = np.zeros_like(a)
    x0, y0, x1, y1 = box
    keep[max(0, y0):y1, max(0, x0):x1] = 255
    # feather nas bordas da caixa
    keep_img = Image.fromarray(keep).filter(ImageFilter.GaussianBlur(3))
    a2 = np.minimum(a, np.asarray(keep_img)).astype(np.uint8)
    out.putalpha(Image.fromarray(a2))
    return out

def apply_mask(rgba_img, mask):
    out = rgba_img.copy()
    a = np.minimum(np.asarray(out)[:, :, 3], mask).astype(np.uint8)
    out.putalpha(Image.fromarray(a))
    return out

def erase_mask(rgba_img, mask):
    out = rgba_img.copy()
    a = (np.asarray(out)[:, :, 3].astype(np.int32) * (255 - mask.astype(np.int32)) // 255).clip(0, 255).astype(np.uint8)
    out.putalpha(Image.fromarray(a))
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--image", required=True)
    ap.add_argument("--name", required=True)
    ap.add_argument("--whole", action="store_true", help="só recorta o fundo (animal/objeto inteiro)")
    ap.add_argument("--dog", action="store_true", help="cachorro: fatia cabeça (pela coleira vermelha) e rabo (direita)")
    args = ap.parse_args()
    src = Image.open(args.image)
    rgba = keyout(src)
    W, H = rgba.size
    outdir = ROOT / "public" / "chars" / args.name
    outdir.mkdir(parents=True, exist_ok=True)
    if args.whole:
        rgba.save(outdir / "whole.png")
        (outdir / "meta.json").write_text(json.dumps({"whole": True, "w": W, "h": H}))
        print(f"{args.name}: inteiro recortado {W}x{H} -> {outdir}")
        return
    if args.dog:
        arr = np.asarray(rgba.convert("RGB")).astype(np.int16)
        red = (arr[:, :, 0] > 150) & (arr[:, :, 0] > arr[:, :, 1] + 45) & (arr[:, :, 0] > arr[:, :, 2] + 45)
        rows = np.where(red.sum(axis=1) > 18)[0]
        cut = int(rows.max()) + 14 if len(rows) else int(0.55 * H)
        a = np.asarray(rgba)[:, :, 3]
        ys, xs = np.where(a > 40)
        x0, x1, y0 = int(xs.min()), int(xs.max()), int(ys.min())
        tail_c = (int(x0 + 0.84 * (x1 - x0)), int(y0 + 0.68 * H))
        tail_piv = [round((x0 + 0.74 * (x1 - x0)) / W, 4), round((y0 + 0.72 * H) / H, 4)]
        tmask = np.zeros((H, W), np.uint8)
        cv2.ellipse(tmask, tail_c, (int(0.10 * W), int(0.13 * H)), -20, 0, 360, 255, -1)
        tmask = cv2.GaussianBlur(tmask, (0, 0), 3)
        head_piece = piece_from(rgba, (0, 0, W, cut + 14))
        tail_piece = apply_mask(rgba, tmask)
        base = erase_mask(rgba.copy(), tmask)
        erase_rect(base, 0, 0, W, cut)
        base.save(outdir / "base.png"); head_piece.save(outdir / "head.png"); tail_piece.save(outdir / "tail.png")
        meta = {"dog": True, "w": W, "h": H, "neck": [0.5, round(cut / H, 4)], "tailPivot": tail_piv}
        (outdir / "meta.json").write_text(json.dumps(meta))
        print(f"{args.name}: cachorro fatiado headcut={cut} tailC={tail_c} piv={tail_piv}")
        return

    mask = skin_mask(rgba)
    n, labels, stats, cent = cv2.connectedComponentsWithStats(mask, connectivity=8)
    comps = []
    for i in range(1, n):
        x, y, w, h, area = stats[i]
        comps.append({"i": i, "x": int(x), "y": int(y), "w": int(w), "h": int(h), "area": int(area),
                      "cx": float(cent[i][0]), "cy": float(cent[i][1])})
    comps.sort(key=lambda c: -c["area"])
    # cabeça = maior componente de pele no terço superior (rosto+pescoço)
    head = max((c for c in comps if c["y"] < 0.32 * H and c["area"] > 200), key=lambda c: c["area"])
    head_bottom = head["y"] + head["h"]
    # corte logo abaixo do queixo; barba (cinza sob o rosto) desce junto.
    arr = np.asarray(rgba.convert("RGB")).astype(np.int16)
    r_, g_, b_ = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    gray = (np.abs(r_ - g_) < 20) & (np.abs(g_ - b_) < 20) & (r_ > 85) & (r_ < 215)
    alpha = np.asarray(rgba)[:, :, 3] > 40
    hx0, hx1 = head["x"], head["x"] + head["w"]
    neck_y = head_bottom + 18
    for yy in range(head_bottom, min(H, head_bottom + int(0.22 * H))):
        if (gray[yy, hx0:hx1] & alpha[yy, hx0:hx1]).mean() > 0.3:
            neck_y = yy + 10
    neck_pivot_y = head_bottom - int(0.02 * H)
    forearms = [c for c in comps if c is not head and c["cy"] > 0.36 * H and c["area"] > 0.0015 * W * H]
    forearms.sort(key=lambda c: c["cx"])
    if len(forearms) < 2:
        print(f"AVISO {args.name}: antebraços não detectados ({len(forearms)}) — gerando inteiro.")
        rgba.save(outdir / "whole.png")
        (outdir / "meta.json").write_text(json.dumps({"whole": True, "w": W, "h": H}))
        return
    armL_c, armR_c = forearms[0], forearms[-1]

    def arm_mask(c, px, py):
        """Máscara do braço: pele dilatada + corredor da manga (ombro->punho)
        restrito à largura do antebraço — sem cunha do vestido ao lado."""
        skin = (labels == c["i"]).astype(np.uint8) * 255
        dil = cv2.dilate(skin, np.ones((11, 11), np.uint8))
        shoulder = np.zeros((H, W), np.uint8)
        cv2.ellipse(shoulder, (px, py), (32, 28), 0, 0, 360, 255, -1)
        corridor = np.zeros((H, W), np.uint8)
        cv2.rectangle(corridor, (c["x"] - 20, py), (c["x"] + c["w"] + 20, c["y"] + 8), 255, -1)
        m = cv2.bitwise_or(cv2.bitwise_or(dil, shoulder), corridor)
        alpha = (np.asarray(rgba)[:, :, 3] > 0).astype(np.uint8) * 255
        alpha_d = cv2.dilate(alpha, np.ones((7, 7), np.uint8))
        m = cv2.bitwise_and(m, alpha_d)
        return cv2.GaussianBlur(m, (0, 0), 2)

    def arm_pieces(c):
        """Dois segmentos: braço superior (manga, pivô no ombro) + antebraço/mão
        (pele, pivô no cotovelo) — FK de verdade, sem cunha de roupa."""
        px = int(c["cx"]); py = int(min(neck_y + int(0.10 * H), max(neck_y - int(0.06 * H), c["y"] - int(0.07 * H))))
        ex, ey = int(c["cx"]), int(c["y"] + 6)  # cotovelo ≈ topo da pele (fim da manga)
        alpha_d = cv2.dilate((np.asarray(rgba)[:, :, 3] > 0).astype(np.uint8) * 255, np.ones((7, 7), np.uint8))
        # antebraço: pele dilatada, só abaixo do cotovelo
        skin = (labels == c["i"]).astype(np.uint8) * 255
        fore = cv2.dilate(skin, np.ones((11, 11), np.uint8))
        fore[:max(0, ey - 3), :] = 0
        fore = cv2.bitwise_and(fore, alpha_d)
        fore = cv2.GaussianBlur(fore, (0, 0), 2)
        # braço superior: corredor ombro->cotovelo dentro do alpha
        pts = np.array([[px - 27, py], [px + 27, py], [ex + 19, ey + 12], [ex - 19, ey + 12]], np.int32)
        up = np.zeros((H, W), np.uint8); cv2.fillPoly(up, [pts], 255)
        up = cv2.bitwise_and(up, alpha_d)
        up = cv2.GaussianBlur(up, (0, 0), 2)
        return apply_mask(rgba, up), apply_mask(rgba, fore), (px, py), (ex, ey), cv2.bitwise_or(up, fore)

    upL, foreL, pivL, elbL, maskL = arm_pieces(armL_c)
    upR, foreR, pivR, elbR, maskR = arm_pieces(armR_c)
    hx0, hx1 = max(0, head["x"] - 18), min(W, head["x"] + head["w"] + 18)
    head_piece = piece_from(rgba, (hx0, 0, hx1, neck_y + 18))

    base = rgba.copy()
    erase_rect(base, hx0, 0, hx1, neck_y + 4)
    base = erase_mask(base, maskL)
    base = erase_mask(base, maskR)

    # proporção visual da cabeça (peça da cabeça / altura total do alfa)
    _a = np.asarray(rgba)[:, :, 3] > 40
    _ys = np.where(_a.any(axis=1))[0]
    _ha = np.asarray(head_piece)[:, :, 3] > 40
    _hy = np.where(_ha.any(axis=1))[0]
    head_frac = round(float((_hy.max() - _hy.min() + 1) / (_ys.max() - _ys.min() + 1)), 3) if len(_hy) and len(_ys) else 0
    print(f"  proporção cabeça/corpo: {head_frac:.0%} (alvo adulto/idoso ~33-40%, criança ~42-50%)")

    upL.save(outdir / "armL.png"); upR.save(outdir / "armR.png")
    foreL.save(outdir / "foreL.png"); foreR.save(outdir / "foreR.png")
    head_piece.save(outdir / "head.png"); base.save(outdir / "base.png")
    meta = {"whole": False, "v": 2, "w": W, "h": H,
            "pivotL": [round(pivL[0] / W, 4), round(pivL[1] / H, 4)],
            "pivotR": [round(pivR[0] / W, 4), round(pivR[1] / H, 4)],
            "elbowL": [round(elbL[0] / W, 4), round(elbL[1] / H, 4)],
            "elbowR": [round(elbR[0] / W, 4), round(elbR[1] / H, 4)],
            "neck": [round(head["cx"] / W, 4), round(neck_pivot_y / H, 4)],
            "headFrac": head_frac}
    (outdir / "meta.json").write_text(json.dumps(meta))
    print(f"{args.name}: fatiado {W}x{H} head={head['area']} arms=({armL_c['area']},{armR_c['area']}) pivL={pivL} pivR={pivR} neckY={neck_y}")

if __name__ == "__main__":
    main()
