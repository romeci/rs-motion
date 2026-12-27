import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import rigData from '../../assets/chibi/beatriz-rig.json';
export type BeatrizProps = {lines?: Line[]; totalFrames?: number; audioFile?: string};
export const beatrizMetadata = ({props}: {props: BeatrizProps}) => ({durationInFrames: props.totalFrames || 410});

const FONT = "'Baloo 2', 'Arial Rounded MT Bold', Arial, sans-serif";
type Bone = {parent: string | null; x: number; y: number; rest: number; len: number};
type Part = {id: string; d: string; fill: string; bone: string; strokeWidth: number; strokeColor: string; opacity: number};
type Rig = {w: number; h: number; stroke: string; parts: Part[]; bones: Record<string, Bone>;
  mouthStates: Record<string, string[]>};
const rig = rigData as unknown as Rig;
const D = Math.PI / 180;
const rot = (deg: number, x: number, y: number): [number, number] => {
  const r = deg * D, c = Math.cos(r), s = Math.sin(r);
  return [x * c - y * s, x * s + y * c];
};
const smooth01 = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

type Line = {text: string; gesture: string; startFrame: number; durFrames: number;
  words: {t: string; startMs: number; endMs: number}[]; amps: number[]};

/** Beatriz chibi AUTORADA v3: FK direto em paths SVG (sem malha, sem foto).
 * Ombro/cotovelo/punho por IK2 em px; marcha frontal; boca redesenhada
 * por estado (fechada/aberta/aberta grande) conforme amplitude da voz. */
export const BeatrizTest: React.FC<BeatrizProps> = ({lines = [], audioFile = 'beatriz-test.wav'}) => {
  const frame = useCurrentFrame();
  const {width: W, height: H, fps} = useVideoConfig();

  const t = frame / fps;

  const {transforms, mouthState} = useMemo(() => {
    const B = rig.bones;
    let line: Line | null = null;
    let lineIdx = -1;
    let amp = 0;
    lines.forEach((l, i) => {
      const local = frame - l.startFrame;
      if (local >= 0 && local < l.durFrames) {
        line = l; lineIdx = i;
        amp = l.amps[Math.min(local, l.amps.length - 1)] ?? 0;
      }
    });
    const inWin = (i: number, attack = 0.28, release = 0.3) => {
      if (lineIdx !== i || !line) return 0;
      const lt = t - line.startFrame / fps;
      const dur = line.durFrames / fps;
      return smooth01(lt / attack) * smooth01((dur - lt) / release);
    };
    let headA = Math.sin(t * 0.9) * 1.3;
    if (line) headA = 1.5 + amp * 5.5 + Math.sin(t * 11.0) * amp * 1.6;
    const gaitEnv = inWin(2, 0.4, 0.4);
    const phR = 2 * Math.PI * (t - (lines[2]?.startFrame ?? 0) / fps) / 0.75;
    const pelvisA = B.pelvis.rest + 2.2 * Math.sin(phR) * gaitEnv;
    const torsoA = B.torso.rest + headA * 0.35 - 1.5 * Math.sin(phR) * gaitEnv;
    const headAng = B.head.rest + headA;

    const world = new Map<string, {x: number; y: number; ang: number}>();
    const place = (name: string, ang: number) => {
      const b = B[name];
      if (!b.parent) {
        world.set(name, {x: b.x, y: b.y, ang});
        return world.get(name);
      }
      const p = world.get(b.parent) as {x: number; y: number; ang: number};
      const pb = B[b.parent];
      const [dx, dy] = rot(p.ang - pb.rest, b.x - pb.x, b.y - pb.y);
      const o = {x: p.x + dx, y: p.y + dy, ang};
      world.set(name, o);
      return o;
    };
    place('pelvis', pelvisA);
    place('torso', torsoA);
    place('head', headAng);

    const ik2 = (S: [number, number], L1: number, L2: number, Wp: [number, number], sgn: number) => {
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

    const armAngles = (side: 'L' | 'R') => {
      const sgn = side === 'L' ? -1 : 1;
      const sup = B[`arm_upper_${side}`];
      const sfo = B[`arm_fore_${side}`];
      const sho = world.get('torso') as {x: number; y: number; ang: number};
      const [sox, soy] = rot(sho.ang - B.torso.rest, sup.x - B.torso.x, sup.y - B.torso.y);
      const S: [number, number] = [sho.x + sox, sho.y + soy];
      const restW = [sfo.x + sfo.len * Math.cos(sfo.rest * D), sfo.y + sfo.len * Math.sin(sfo.rest * D)] as [number, number];
      let target: [number, number] = restW;
      let wristD = 0;
      if (side === 'R' && lineIdx === 0) {
        const seg = Math.floor((t - lines[0].startFrame / fps) / 1.1);
        const e = inWin(0);
        const tx = 478 + (seg % 2 === 0 ? -16 : 16);
        target = [restW[0] + (tx - restW[0]) * e, restW[1] + (300 - restW[1]) * e];
        wristD = 20 * Math.sin(2 * Math.PI * (t - lines[0].startFrame / fps) / 0.55) * e;
      } else if (side === 'R' && lineIdx === 1) {
        const e = inWin(1);
        target = [restW[0] + (578 - restW[0]) * e, restW[1] + (512 - restW[1]) * e];
      } else if (lineIdx === 2) {
        const e = inWin(2);
        target = [restW[0] + sgn * 30 * e, restW[1] - 46 * e];
        wristD = -sgn * 10 * e;
      }
      const [au, af] = ik2(S, sup.len, sfo.len, target, sgn);
      return {au, af, hand: af + wristD};
    };
    for (const side of ['L', 'R'] as const) {
      const {au, af, hand} = armAngles(side);
      place(`arm_upper_${side}`, au);
      place(`arm_fore_${side}`, af);
      place(`hand_${side}`, hand);
    }
    for (const side of ['L', 'R'] as const) {
      const sgn = side === 'L' ? -1 : 1;
      const ph = phR + (side === 'L' ? Math.PI : 0);
      const swing = Math.sin(ph), lift = Math.max(0, Math.sin(ph + 1.1)), push = Math.max(0, Math.sin(ph - 2.0));
      const thighD = 4.5 * swing * gaitEnv;
      const kneeRel = -sgn * 14 * lift * gaitEnv;
      const thighA = B[`leg_upper_${side}`].rest + thighD;
      const shinA = thighA + kneeRel;
      const footA = B[`foot_${side}`].rest - (thighD + kneeRel) * 0.35 - sgn * 10 * push * gaitEnv;
      place(`leg_upper_${side}`, thighA);
      place(`shin_${side}`, shinA);
      place(`foot_${side}`, footA);
    }
    const mouthState = amp < 0.22 ? 'closed' : amp < 0.6 ? 'open' : 'big';
    const trs = rig.parts.map((p) => {
      const b = B[p.bone];
      const w = world.get(p.bone) as {x: number; y: number; ang: number};
      const delta = w.ang - b.rest;
      return {p, tr: `translate(${w.x.toFixed(2)} ${w.y.toFixed(2)}) rotate(${delta.toFixed(2)}) translate(${(-b.x).toFixed(2)} ${(-b.y).toFixed(2)})`};
    });
    return {transforms: trs, mouthState};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame]);

  let curLine: Line | null = null;
  let curLocal = 0;
  for (const l of lines) {
    const local = frame - l.startFrame;
    if (local >= 0 && local < l.durFrames) { curLine = l; curLocal = local; break; }
  }
  const localMs = curLine ? (curLocal / fps) * 1000 : 0;
  const activeMouth = new Set(rig.mouthStates[mouthState] ?? []);
  const allMouth = new Set(Object.values(rig.mouthStates).flat());
  return (
    <AbsoluteFill style={{fontFamily: FONT, background: 'linear-gradient(#6FA3DC 0%, #A8C8EE 62%, #DCEBF9 100%)', overflow: 'hidden'}}>
      {lines.length > 0 && audioFile ? <Audio src={staticFile(audioFile)} /> : null}
      <div style={{position: 'absolute', left: '8%', right: '8%', bottom: '10%', height: '7%', background: 'rgba(84,140,90,0.55)', borderRadius: '50%'}} />
      <div style={{position: 'absolute', top: '4%', left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.88)', color: '#fff', fontSize: W * 0.032, fontWeight: 900, letterSpacing: 2, padding: `${H * 0.008}px ${W * 0.03}px`, borderRadius: 999}}>
          BEATRIZ — TESTE DE RIG
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: '11%', display: 'flex', justifyContent: 'center'}}>
        <svg viewBox={`-30 -20 ${rig.w + 60} ${rig.h + 40}`} style={{height: H * 0.74, width: 'auto', display: 'block'}}>
          {transforms.filter(({p}) => !allMouth.has(p.id) || activeMouth.has(p.id)).map(({p, tr}) => (
            <path key={p.id} d={p.d} fill={p.fill} transform={tr}
              stroke={p.strokeWidth ? (p.strokeColor ?? rig.stroke) : 'none'} strokeWidth={p.strokeWidth || undefined}
              strokeLinejoin="round" strokeLinecap="round" opacity={p.opacity} />
          ))}
        </svg>
      </div>
      <div style={{position: 'absolute', left: '6%', right: '6%', bottom: '3.5%', display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(10,12,30,0.82)', borderRadius: 18, padding: `${H * 0.012}px ${W * 0.035}px`, maxWidth: '92%', textAlign: 'center'}}>
          {curLine ? (
            <span style={{color: '#fff', fontSize: W * 0.042, fontWeight: 800, lineHeight: 1.25}}>
              {curLine.words.length
                ? curLine.words.map((w, i) => (
                    <span key={i} style={{color: localMs >= w.startMs && localMs < w.endMs ? '#FFD94D' : '#fff'}}>{w.t} </span>
                  ))
                : curLine.text}
            </span>
          ) : (
            <span style={{color: '#fff', fontSize: W * 0.042, fontWeight: 800}}>…</span>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};
