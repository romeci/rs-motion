#!/usr/bin/env python3
"""Repondera vértices do .bd2d.json por distância aos segmentos dos ossos.

O peso geodésico do BoneDry colapsa peças do braço (mede distância à linha
infinita). Aqui: para cada malha, vértice em espaço-mundo (via slot 0) →
peso por osso candidato (slots já presentes no export) = 1/(d²+eps)² sobre
a distância ao segmento, top-2 renormalizado. Deformação LBS suave, sem
emendas de fatiamento. Uso: reweight.py beatriz-test.bd2d.json beatriz.bones.json"""
import json, math, sys
import numpy as np
from pathlib import Path

def mat_from(pos, ang, sc=(1.0, 1.0), sh=(0.0, 0.0)):
    c, s = math.cos(ang), math.sin(ang)
    return np.array([[c * sc[0], (-s + sh[0] * c) * sc[1], pos[0]],
                     [s * sc[0], (c + sh[0] * s) * sc[1], pos[1]],
                     [0, 0, 1]], float)

def seg_dist(p, a, b):
    ab = b - a
    t = 0.0 if (ab == 0).all() else max(0.0, min(1.0, float(np.dot(p - a, ab) / np.dot(ab, ab))))
    return float(np.linalg.norm(p - (a + t * ab)))

def main(bd2d_path, bones_path):
    d = json.loads(Path(bd2d_path).read_text())
    spec = json.loads(Path(bones_path).read_text())
    segs = {b["name"]: (np.array(b["head_m"], float), np.array(b["tail_m"], float)) for b in spec["bones"]}
    rig = d["rig"]
    links = {l["name"]: l for l in rig["links"]}
    def rest_mat(name):
        rw = links[name]["rest_world"]
        return mat_from((rw["pos"]["x"], rw["pos"]["y"]), math.atan2(rw["rot"]["s"], rw["rot"]["c"]),
                        (rw["scale"]["x"], rw["scale"]["y"]), (rw["shear"]["x"], rw["shear"]["y"]))
    def ib_mat(ib):
        return mat_from((ib["pos"]["x"], ib["pos"]["y"]), math.atan2(ib["rot"]["s"], ib["rot"]["c"]),
                        (ib["scale"]["x"], ib["scale"]["y"]), (ib["shear"]["x"], ib["shear"]["y"]))
    names = [l["name"] for l in rig["links"]]
    for m in rig["skinned_meshes"]:
        jl = m.get("joint_links") or m.get("joints")
        if not jl:
            continue
        cand = [names[i] if isinstance(i, int) else i for i in jl]
        # cabelo (marrom): só cabeça — mecha acompanha o rosto sem abrir fresta
        _fill = m["mesh"]["style"]["fill"][:3]
        _hair_only_head = _fill[0] > _fill[1] > _fill[2] and _fill[0] < 0.55 and "head" in cand
        # mundo via slot 0 (canônico do export)
        M0 = rest_mat(cand[0]) @ ib_mat(m["inverse_bind_transforms"][0])
        pts = np.array([[p["x"], p["y"], 1.0] for p in m["mesh"]["positions"]], float)
        world = (M0 @ pts.T).T[:, :2]
        W = np.zeros((len(world), len(cand)))
        for ci, bn in enumerate(cand):
            a, b = segs[bn]
            dists = np.array([seg_dist(p, a, b) for p in world])
            W[:, ci] = 1.0 / (0.02 + dists ** 2) ** 2
        if _hair_only_head:
            for ci, bn in enumerate(cand):
                if bn != "head":
                    W[:, ci] = 0.0
        # top-2 por vértice + renormaliza
        idx = np.argsort(-W, axis=1)[:, :2]
        W2 = np.zeros_like(W)
        for vi in range(len(world)):
            s = W[vi, idx[vi]].sum()
            if s > 0:
                for k in idx[vi]:
                    W2[vi, k] = W[vi, k] / s
        # devolve no formato: lista por vértice com slots na ordem de joint_links
        # (mantém zero nos slots não usados — avaliador soma w * slot)
        m["weights"] = [[round(float(x), 4) for x in row] for row in W2]
    Path(bd2d_path).write_text(json.dumps(d))
    print(f"reweight ok: {bd2d_path}")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
