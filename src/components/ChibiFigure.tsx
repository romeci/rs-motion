import React, {useMemo} from 'react';

type Bone = {parent: string | null; x: number; y: number; rest: number; len: number};
type Part = {id: string; d: string; fill: string; bone: string; strokeWidth: number; strokeColor: string; opacity: number};
export type ChibiRig = {w: number; h: number; stroke: string; parts: Part[]; bones: Record<string, Bone>;
  mouthStates: Record<string, string[]>};

const D = Math.PI / 180;
const rot = (deg: number, x: number, y: number): [number, number] => {
  const r = deg * D, c = Math.cos(r), s = Math.sin(r);
  return [x * c - y * s, x * s + y * c];
};

type World = Map<string, {x: number; y: number; ang: number}>;

function placeAll(B: Record<string, Bone>, angles: Record<string, number>): World {
  const world: World = new Map();
  const place = (name: string): {x: number; y: number; ang: number} => {
    const hit = world.get(name);
    if (hit) return hit;
    const b = B[name];
    const ang = angles[name] ?? b.rest;
    if (!b.parent) {
      const o = {x: b.x, y: b.y, ang};
      world.set(name, o);
      return o;
    }
    const p = place(b.parent);
    const pb = B[b.parent];
    const [dx, dy] = rot(p.ang - pb.rest, b.x - pb.x, b.y - pb.y);
    const o = {x: p.x + dx, y: p.y + dy, ang};
    world.set(name, o);
    return o;
  };
  for (const n of Object.keys(B)) place(n);
  return world;
}

function renderRig(rig: ChibiRig, world: World, mouthState: string) {
  const B = rig.bones;
  const activeMouth = new Set(rig.mouthStates[mouthState] ?? []);
  const allMouth = new Set(Object.values(rig.mouthStates).flat());
  return rig.parts
    .filter((p) => !allMouth.has(p.id) || activeMouth.has(p.id))
    .map((p) => {
      const b = B[p.bone];
      const w = world.get(p.bone) as {x: number; y: number; ang: number};
      const delta = w.ang - b.rest;
      const tr = `translate(${w.x.toFixed(2)} ${w.y.toFixed(2)}) rotate(${delta.toFixed(2)}) translate(${(-b.x).toFixed(2)} ${(-b.y).toFixed(2)})`;
      return (
        <path key={p.id} d={p.d} fill={p.fill} transform={tr}
          stroke={p.strokeWidth ? (p.strokeColor ?? rig.stroke) : 'none'} strokeWidth={p.strokeWidth || undefined}
          strokeLinejoin="round" strokeLinecap="round" opacity={p.opacity} />
      );
    });
}

const ik2 = (S: [number, number], L1: number, L2: number, Wp: [number, number], sgn: number): [number, number] => {
  const dx = Wp[0] - S[0], dy = Wp[1] - S[1];
  const d0 = Math.hypot(dx, dy) || 1e-6;
  const d = Math.max(Math.abs(L1 - L2) + 4, Math.min(d0, L1 + L2 - 2));
  const ux = dx / d0, uy = dy / d0;
  const a1 = Math.atan2(uy, ux);
  const off = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
  let best: [number, number] | null = null;
  let bestScore = -Infinity;
  for (const s of [1, -1]) {
    const a = a1 + s * off;
    const E: [number, number] = [S[0] + L1 * Math.cos(a), S[1] + L1 * Math.sin(a)];
    const score = sgn * (E[0] - S[0]) + (E[1] - S[1]) * 0.6;
    if (score > bestScore) { bestScore = score; best = [a / D, Math.atan2(S[1] + uy * d - E[1], S[0] + ux * d - E[0]) / D]; }
  }
  return best as [number, number];
};

export type Gesture = 'idle' | 'wave' | 'point' | 'both' | 'gait';

/** Humano chibi genérico (qualquer rig_* com os ossos da Beatriz): FK/IK2,
 * gesto por envelope, boca por amplitude da voz. */
export const ChibiFigure: React.FC<{rig: ChibiRig; gesture: Gesture; env: number; amp: number; t: number; tLine: number}> = ({rig, gesture, env, amp, t, tLine}) => {
  const paths = useMemo(() => {
    const B = rig.bones;
    const speaking = amp > 0.02;
    let headA = Math.sin(t * 0.9) * 1.3;
    if (speaking) headA = 1.5 + amp * 5.5 + Math.sin(t * 11.0) * amp * 1.6;
    const gaitEnv = gesture === 'gait' ? env : 0;
    const phR = 2 * Math.PI * t / 0.75;
    const angles: Record<string, number> = {
      pelvis: B.pelvis.rest + 2.2 * Math.sin(phR) * gaitEnv,
      torso: B.torso.rest + headA * 0.35 - 1.5 * Math.sin(phR) * gaitEnv,
      head: B.head.rest + headA,
    };
    // posição provisória do torso p/ IK dos ombros (mesma conta do FK)
    const pv: World = new Map();
    const place1 = (name: string, ang: number) => {
      const b = B[name];
      if (!b.parent) { const o = {x: b.x, y: b.y, ang}; pv.set(name, o); return o; }
      const p = pv.get(b.parent) as {x: number; y: number; ang: number};
      const pb = B[b.parent];
      const [dx, dy] = rot(p.ang - pb.rest, b.x - pb.x, b.y - pb.y);
      const o = {x: p.x + dx, y: p.y + dy, ang};
      pv.set(name, o);
      return o;
    };
    place1('pelvis', angles.pelvis);
    place1('torso', angles.torso);
    for (const side of ['L', 'R'] as const) {
      const sgn = side === 'L' ? -1 : 1;
      const sup = B[`arm_upper_${side}`];
      const sfo = B[`arm_fore_${side}`];
      const sho = pv.get('torso') as {x: number; y: number; ang: number};
      const [sox, soy] = rot(sho.ang - B.torso.rest, sup.x - B.torso.x, sup.y - B.torso.y);
      const S: [number, number] = [sho.x + sox, sho.y + soy];
      const restW = [sfo.x + sfo.len * Math.cos(sfo.rest * D), sfo.y + sfo.len * Math.sin(sfo.rest * D)] as [number, number];
      let target: [number, number] = restW;
      let wristD = 0;
      if (gesture === 'wave' && side === 'R') {
        const seg = Math.floor(tLine / 1.1);
        const tx = 502 + (seg % 2 === 0 ? -16 : 16);
        target = [restW[0] + (tx - restW[0]) * env, restW[1] + (282 - restW[1]) * env];
        wristD = 20 * Math.sin(2 * Math.PI * tLine / 0.55) * env;
      } else if (gesture === 'point' && side === 'R') {
        target = [restW[0] + (578 - restW[0]) * env, restW[1] + (512 - restW[1]) * env];
      } else if (gesture === 'both' || gesture === 'gait') {
        target = [restW[0] + sgn * 30 * env, restW[1] - 46 * env];
        wristD = -sgn * 10 * env;
      }
      const [au, af] = ik2(S, sup.len, sfo.len, target, sgn);
      angles[`arm_upper_${side}`] = au;
      angles[`arm_fore_${side}`] = af;
      angles[`hand_${side}`] = af + wristD;
    }
    for (const side of ['L', 'R'] as const) {
      const sgn = side === 'L' ? -1 : 1;
      const ph = phR + (side === 'L' ? Math.PI : 0);
      const swing = Math.sin(ph), lift = Math.max(0, Math.sin(ph + 1.1)), push = Math.max(0, Math.sin(ph - 2.0));
      const thighD = 4.5 * swing * gaitEnv;
      const kneeRel = -sgn * 14 * lift * gaitEnv;
      const thighA = B[`leg_upper_${side}`].rest + thighD;
      const shinA = thighA + kneeRel;
      angles[`leg_upper_${side}`] = thighA;
      angles[`shin_${side}`] = shinA;
      angles[`foot_${side}`] = B[`foot_${side}`].rest - (thighD + kneeRel) * 0.35 - sgn * 10 * push * gaitEnv;
    }
    const world = placeAll(B, angles);
    const mouthState = amp < 0.22 ? 'closed' : amp < 0.6 ? 'open' : 'big';
    return renderRig(rig, world, mouthState);
  }, [rig, gesture, env, amp, t, tLine]);
  return (
    <svg viewBox={`-30 -20 ${rig.w + 60} ${rig.h + 40}`} style={{width: '100%', height: 'auto', display: 'block'}}>
      {paths}
    </svg>
  );
};

/** Gato sentado (Bidu): rabo abanando sempre, patinha acenando no turno dele,
 * cabeça inclinada, boca sincronizada com a narração do turno. */
export const CatFigure: React.FC<{rig: ChibiRig; env: number; amp: number; t: number}> = ({rig, env, amp, t}) => {
  const paths = useMemo(() => {
    const B = rig.bones;
    const angles: Record<string, number> = {
      body: B.body.rest + Math.sin(t * 1.4) * 0.7,
      head: B.head.rest + Math.sin(t * 2.1) * (2 + 3 * env) + amp * 4 * Math.sin(t * 9.0),
      tail: B.tail.rest + Math.sin(t * (2.6 + 2.2 * env)) * (9 + 7 * env),
      paw_R: B.paw_R.rest - 140 * env + Math.sin(t * 9.0) * 13 * env,
      paw_L: B.paw_L.rest + Math.sin(t * 1.4 + 0.6) * 1.2,
    };
    const world = placeAll(B, angles);
    const mouthState = env < 0.15 ? 'closed' : amp < 0.22 ? 'closed' : amp < 0.6 ? 'open' : 'big';
    return renderRig(rig, world, mouthState);
  }, [rig, env, amp, t]);
  return (
    <svg viewBox={`-30 -20 ${rig.w + 60} ${rig.h + 40}`} style={{width: '100%', height: 'auto', display: 'block'}}>
      {paths}
    </svg>
  );
};
