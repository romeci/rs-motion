#!/usr/bin/env python3
"""Malha texturizada da arte gerada (chibi): grade sobre a silhueta com UVs
da imagem e pesos LBS por distância aos segmentos dos ossos (top-3, blur
na grade). A imagem deforma contínua — sem peças, sem emendas, sem fios.
Saídas: public/chibi-s17.png (RGBA chaveado) + assets/chibi/beatriz-mesh.json."""
import json, sys
from pathlib import Path
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
from gen_character import keyout  # noqa: E402

SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/tmp/chibi_s17.png")
BONES = ROOT / "assets" / "bonedry-src" / "beatriz.bones.json"
OUT_PNG = ROOT / "public" / "chibi-s17.png"
OUT_JSON = ROOT / "assets" / "chibi" / "beatriz-mesh.json"

_src = Image.open(SRC).convert("RGBA")
_arr = np.array(_src)
_white = (_arr[:, :, :3].astype(int).sum(axis=2) > 720).astype(np.uint8)
_nn, _lab = cv2.connectedComponents(_white, connectivity=4)
_border = set(np.unique(np.concatenate([_lab[0, :], _lab[-1, :], _lab[:, 0], _lab[:, -1]])).tolist())
_bg = np.isin(_lab, list(_border - {0}))
_arr[_bg, 3] = 0
rgba = Image.fromarray(_arr, "RGBA")
rgba.save(OUT_PNG)
arr = np.asarray(rgba)
alpha = arr[:, :, 3] > 40
ys, xs = np.where(alpha)
x0, x1, y0, y1 = int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())
Himg = rgba.size[1]
mask_d = cv2.dilate(alpha.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=2) > 0

spec = json.loads(BONES.read_text())
segs = {b["name"]: (np.array(b["head_m"], float), np.array(b["tail_m"], float)) for b in spec["bones"]}
neck_y_m = spec["bones"][2]["head_m"][1]  # head bone head = pescoço (m, Y-up)
hip_y_m = spec["bones"][0]["head_m"][1]

def seg_dist(p, a, b):
    ab = b - a
    t = 0.0 if (ab == 0).all() else max(0.0, min(1.0, float(np.dot(p - a, ab) / np.dot(ab, ab))))
    return float(np.linalg.norm(p - (a + t * ab)))

# pontos: grade interior + contorno da silhueta (borda lisa no Delaunay)
from scipy.spatial import Delaunay, cKDTree
CELL = 18
verts, _seen = [], set()
for gy in range(y0, y1 + 1, CELL):
    for gx in range(x0, x1 + 1, CELL):
        if mask_d[gy, gx] and (gx, gy) not in _seen:
            _seen.add((gx, gy)); verts.append([gx, gy])
_cnts, _ = cv2.findContours(mask_d.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
_cnt = max(_cnts, key=cv2.contourArea).reshape(-1, 2)
_acc, _prev = 0.0, _cnt[0].astype(float)
for _p in _cnt[1:]:
    _acc += float(np.hypot(_p[0] - _prev[0], _p[1] - _prev[1])); _prev = _p.astype(float)
    if _acc >= 9:
        _acc = 0.0
        _key = (int(_p[0]), int(_p[1]))
        if _key not in _seen:
            _seen.add(_key); verts.append([int(_p[0]), int(_p[1])])
_tri = Delaunay(np.array(verts, float))
tris = []
for _s in _tri.simplices:
    _cen = np.array(verts, float)[_s].mean(axis=0)
    if mask_d[int(round(_cen[1])), int(round(_cen[0]))]:
        tris.append([int(_s[0]), int(_s[1]), int(_s[2])])

bone_names = [b["name"] for b in spec["bones"]]
def candidates(pm):
    # pm: ponto em metros Y-up
    cand = []
    for nm, (a, b) in segs.items():
        if seg_dist(pm, a, b) < 0.5:
            cand.append(nm)
    if pm[1] > neck_y_m:
        cand += ["head", "torso"]
    elif pm[1] > hip_y_m:
        cand += ["torso", "pelvis"]
    else:
        cand += ["pelvis", "torso"]
    return list(dict.fromkeys(cand))

W = np.zeros((len(verts), len(bone_names)))
bidx = {n: i for i, n in enumerate(bone_names)}
for vi, (px, py) in enumerate(verts):
    pm = np.array([px / 100.0, (Himg - py) / 100.0])
    for nm in candidates(pm):
        a, b = segs[nm]
        W[vi, bidx[nm]] = 1.0 / (0.02 + seg_dist(pm, a, b) ** 2) ** 2
# blur leve por vizinhos (1 passada, 75% próprio) p/ deformação creme
_tree = cKDTree(np.array(verts, float))
_, _nbrs = _tree.query(np.array(verts, float), k=7)
for _ in range(1):
    W = 0.75 * W + 0.25 * W[_nbrs].mean(axis=1)
    _rs = W.sum(axis=1, keepdims=True); _rs[_rs == 0] = 1.0
    W = W / _rs
# top-3 + renormaliza
weights = []
for vi in range(len(verts)):
    order = np.argsort(-W[vi])[:3]
    s = W[vi, order].sum()
    weights.append([[bone_names[k], round(float(W[vi, k] / s), 4)] for k in order if W[vi, k] / s > 0.01])

OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
_rgb = arr[:, :, :3].astype(int)
_redm = ((_rgb[:, :, 0] > _rgb[:, :, 1] + 15) & (_rgb[:, :, 0] < 215) & (_rgb.sum(axis=2) < 520) & alpha)
_nnm, _lm, _stm, _ctm = cv2.connectedComponentsWithStats(_redm.astype(np.uint8), connectivity=8)
_mouth_box = [282, 318, 358, 394]
_best_m = None
for _i in range(1, _nnm):
    if 300 <= _stm[_i][4] <= 4000 and _stm[_i][2] <= 130 and _stm[_i][3] <= 70 \
            and Himg * 0.40 < _ctm[_i][1] < Himg * 0.65 and abs(_ctm[_i][0] - rgba.size[0] / 2) < 70:
        if _best_m is None or _stm[_i][4] > _stm[_best_m][4]:
            _best_m = _i
if _best_m is not None:
    _mx, _my, _mw, _mh = (int(_stm[_best_m][0]), int(_stm[_best_m][1]), int(_stm[_best_m][2]), int(_stm[_best_m][3]))
    _mouth_box = [_mx - 4, _my - 6, _mx + _mw + 4, _my + _mh + 24]  # + língua abaixo
OUT_JSON.write_text(json.dumps({
    "w": rgba.size[0], "h": rgba.size[1], "verts": verts, "tris": tris,
    "weights": weights, "bones": bone_names,
    "mouthBox": _mouth_box,
}))
print(f"malha: {len(verts)} vértices, {len(tris)} triângulos -> {OUT_JSON}")
