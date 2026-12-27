import React, {useMemo} from 'react';

type V2 = {x: number; y: number};
type M2 = {a: number; b: number; c: number; d: number; e: number; f: number};
type Tf = {pos: V2; rot: {c: number; s: number}; scale: V2; shear: V2};
type SkinMesh = {
  name: string;
  joint_links: number[];
  inverse_bind_transforms: Tf[];
  weights: number[][];
  z_order?: number;
  mesh: {
    positions: V2[];
    indices: number[] | number[][];
    style: {fill: number[]; stroke?: [number[], number]};
  };
};
export type BdRig = {
  rig: {
    links: {name: string; rest_world: {pos: V2; rot: {c: number; s: number}}} [];
    joints?: {child: number; parent: number}[];
    skinned_meshes: SkinMesh[];
  };
  clip: {link_tracks: {link_name: string; positions: V2[]; angles: number[]; scales: V2[]; shears: V2[]}[]; fps: number};
};

const fromTf = (pos: V2, c: number, s: number, sx: number, sy: number, shx: number): M2 => ({
  a: c * sx,
  b: s * sx,
  c: (-s + shx * c) * sy,
  d: (c + shx * s) * sy,
  e: pos.x,
  f: pos.y,
});
const mul = (m1: M2, m2: M2): M2 => ({
  a: m1.a * m2.a + m1.c * m2.b,
  b: m1.b * m2.a + m1.d * m2.b,
  c: m1.a * m2.c + m1.c * m2.d,
  d: m1.b * m2.c + m1.d * m2.d,
  e: m1.a * m2.e + m1.c * m2.f + m1.e,
  f: m1.b * m2.e + m1.d * m2.f + m1.f,
});
const apply = (m: M2, x: number, y: number): V2 => ({x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f});
const cssColor = (rgba: number[]) =>
  `rgba(${Math.round(rgba[0] * 255)},${Math.round(rgba[1] * 255)},${Math.round(rgba[2] * 255)},${rgba[3] ?? 1})`;

/**
 * Avaliador BoneDry 2D (.bd2d.json) em TS puro: tracks de mundo @30fps +
 * pesos por vértice (LBS). Determinístico por frame, sem fatia girando:
 * a pele deforma pelos pesos geodésicos do bind_skin_2d (consolidado).
 */
export const SkinnedFigure: React.FC<{rig: BdRig; height: number; frame: number; flip?: boolean; mouthParts?: string[]; mouthAmp?: number}> = ({rig, height, frame, flip = false, mouthParts, mouthAmp}) => {
  const meshes = useMemo(() => [...rig.rig.skinned_meshes].sort((a, b) => (a.z_order ?? 0) - (b.z_order ?? 0)), [rig]);
  const invBinds = useMemo(
    () =>
      meshes.map((s) =>
        s.inverse_bind_transforms.map((m) => fromTf(m.pos, m.rot.c, m.rot.s, m.scale.x, m.scale.y, m.shear.x)),
      ),
    [meshes],
  );
  const tracks = useMemo(() => {
    const t = new Map<string, BdRig['clip']['link_tracks'][number]>();
    for (const lt of rig.clip.link_tracks) t.set(lt.link_name, lt);
    return t;
  }, [rig]);

  const parentOf = useMemo(() => {
    const m = new Map<number, number>();
    for (const j of rig.rig.joints ?? []) m.set(j.child, j.parent);
    return m;
  }, [rig]);
  // FK hierárquico: tracks exportam pos de repouso + ângulo de mundo; a origem
  // de cada joint é composta pela cadeia do pai (senão o antebraço gira em
  // torno do cotovelo de repouso e descola do braço superior).
  const fkMats = (fi: number): Map<number, M2> => {
    const mats = new Map<number, M2>();
    const origins = new Map<number, V2>();
    const angs = new Map<number, number>();
    const restAng = (li: number) => Math.atan2(rig.rig.links[li].rest_world.rot.s, rig.rig.links[li].rest_world.rot.c);
    const compute = (li: number): void => {
      if (mats.has(li)) return;
      const tr = tracks.get(rig.rig.links[li].name);
      const idx = tr ? Math.min(fi, tr.positions.length - 1) : 0;
      const ang = tr ? tr.angles[idx] : restAng(li);
      angs.set(li, ang);
      const par = parentOf.get(li);
      let origin: V2;
      if (par === undefined || !tr) {
        origin = tr ? tr.positions[idx] : rig.rig.links[li].rest_world.pos;
      } else {
        compute(par);
        const po = origins.get(par) as V2;
        const d = (angs.get(par) as number) - restAng(par);
        const off = {
          x: rig.rig.links[li].rest_world.pos.x - rig.rig.links[par].rest_world.pos.x,
          y: rig.rig.links[li].rest_world.pos.y - rig.rig.links[par].rest_world.pos.y,
        };
        origin = {x: po.x + off.x * Math.cos(d) - off.y * Math.sin(d), y: po.y + off.x * Math.sin(d) + off.y * Math.cos(d)};
      }
      origins.set(li, origin);
      const sc = tr ? tr.scales[idx] : {x: 1, y: 1};
      const sh = tr ? tr.shears[idx] : {x: 0, y: 0};
      mats.set(li, fromTf(origin, Math.cos(ang), Math.sin(ang), sc.x, sc.y, sh.x));
    };
    for (let li = 0; li < rig.rig.links.length; li++) compute(li);
    return mats;
  };
  const skinAt = (fi: number): V2[][] => {
    const mats = fkMats(fi);
    const all = meshes.map((s, si) => {
      const jl = s.joint_links;
      const boneMats: M2[] = jl.map((li, slot) => {
        const w = mats.get(li);
        return w ? mul(w, invBinds[si][slot]) : invBinds[si][slot];
      });
      const pts = s.mesh.positions.map((p, vi) => {
        const wrow = s.weights[vi];
        let x = 0, y = 0;
        for (let slot = 0; slot < wrow.length; slot++) {
          const w = wrow[slot];
          if (!w) continue;
          const q = apply(boneMats[slot], p.x, p.y);
          x += w * q.x;
          y += w * q.y;
        }
        return {x, y};
      });
      return pts;
    });
    // boca sincronizada: escala Y conjunta das peças da boca em torno do
    // centro COMBINADO (não por peça — senão a língua vira um risco solto)
    if (mouthAmp !== undefined && mouthParts && mouthParts.length) {
      const mys: number[] = [];
      all.forEach((pts, si) => {
        if (mouthParts.includes(meshes[si].name)) pts.forEach((p) => mys.push(p.y));
      });
      if (mys.length) {
        const cy = mys.reduce((a, b) => a + b, 0) / mys.length;
        const sy = 0.3 + 0.85 * mouthAmp;
        return all.map((pts, si) =>
          mouthParts.includes(meshes[si].name) ? pts.map((p) => ({x: p.x, y: cy + (p.y - cy) * sy})) : pts,
        );
      }
    }
    return all;
  };

  const {viewBox, framePaths} = useMemo(() => {
    // limites amostrados em 5 frames + folga (gestos estendem além do repouso)
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    const total = rig.clip.link_tracks[0]?.positions.length ?? 1;
    for (const fi of [0, Math.floor(total * 0.25), Math.floor(total * 0.5), Math.floor(total * 0.75), total - 1]) {
      for (const pts of skinAt(fi)) {
        for (const p of pts) {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        }
      }
    }
    const padX = (maxX - minX) * 0.06 + 0.05;
    const padY = (maxY - minY) * 0.06 + 0.05;
    minX -= padX; maxX += padX; minY -= padY; maxY += padY;
    const vb = `${minX} ${-maxY} ${maxX - minX} ${maxY - minY}`;
    return {viewBox: vb, framePaths: null as string[] | null};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rig]);

  const points = skinAt(Math.max(0, Math.min(frame, (tracks.values().next().value?.positions.length ?? 1) - 1)));
  const paths = meshes.map((s, si) => {
    const pts = points[si];
    const idx = s.mesh.indices as number[] | number[][];
    const tris: number[][] = [];
    if (Array.isArray(idx[0])) {
      for (const t of idx as number[][]) if (t.length >= 3) tris.push(t);
    } else {
      const flat = idx as number[];
      for (let i = 0; i + 2 < flat.length; i += 3) tris.push([flat[i], flat[i + 1], flat[i + 2]]);
    }
    const d = tris.map((t) => `M${pts[t[0]].x.toFixed(4)},${(-pts[t[0]].y).toFixed(4)}L${pts[t[1]].x.toFixed(4)},${(-pts[t[1]].y).toFixed(4)}L${pts[t[2]].x.toFixed(4)},${(-pts[t[2]].y).toFixed(4)}Z`).join('');
    const stroke = s.mesh.style.stroke;
    // contorno SÓ na silhueta: arestas de fronteira da topologia (stroke por
    // triângulo viraria teia preta sobre o preenchimento)
    const edgeCount = new Map<string, number>();
    for (const t of tris) {
      for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]] as [number, number][]) {
        const k = a < b ? `${a}_${b}` : `${b}_${a}`;
        edgeCount.set(k, (edgeCount.get(k) ?? 0) + 1);
      }
    }
    const boundary = [...edgeCount.entries()]
      .filter(([, c]) => c === 1)
      .map(([k]) => k.split('_').map(Number) as [number, number])
      .map(([a, b]) => `M${pts[a].x.toFixed(4)},${(-pts[a].y).toFixed(4)}L${pts[b].x.toFixed(4)},${(-pts[b].y).toFixed(4)}`)
      .join('');
    return (
      <g key={si}>
        <path d={d} fill={cssColor(s.mesh.style.fill)} stroke="none" />
        {stroke && boundary ? (
          <path d={boundary} fill="none" stroke={cssColor(stroke[0])} strokeWidth={stroke[1] * 0.55} strokeLinecap="round" />
        ) : null}
      </g>
    );
  });

  return (
    <svg viewBox={viewBox} style={{height, width: 'auto', display: 'block', transform: flip ? 'scaleX(-1)' : undefined, overflow: 'visible'}}>
      {paths}
    </svg>
  );
};
