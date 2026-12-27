import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import meshData from '../../assets/chibi/beatriz-mesh.json';
import rigData from '../../assets/bonedry-src/beatriz-test.bd2d.json';
import testData from '../data/beatriz-test.json';

const FONT = "'Baloo 2', 'Arial Rounded MT Bold', Arial, sans-serif";
type Line = {text: string; gesture: string; startFrame: number; durFrames: number;
  words: {t: string; startMs: number; endMs: number}[]; amps: number[]};
type Mesh = {w: number; h: number; verts: number[][]; tris: number[][];
  weights: [string, number][][]; bones: string[]; mouthBox: number[]};
type Bd = {rig: {links: {name: string; rest_world: {pos: {x: number; y: number}; rot: {c: number; s: number}}} [];
    joints?: {child: number; parent: number}[]};
  clip: {link_tracks: {link_name: string; positions: {x: number; y: number}[]; angles: number[]}[]}};

const mesh = meshData as unknown as Mesh;
const bd = rigData as unknown as Bd;
const D = Math.PI / 180;

/** Beatriz chibi TEXTURIZADA: a arte gerada vira malha única deformada por
 * FK (mesmos tracks/gestos do rig anterior) — sem peças, sem emendas. */
export const BeatrizTest: React.FC = () => {
  const frame = useCurrentFrame();
  const {width: W, height: H, fps} = useVideoConfig();
  const lines = testData.lines as Line[];
  let line: Line | null = null;
  let amp = 0;
  for (const l of lines) {
    const local = frame - l.startFrame;
    if (local >= 0 && local < l.durFrames) {
      line = l;
      amp = l.amps[Math.min(local, l.amps.length - 1)] ?? 0;
      break;
    }
  }
  const localMs = line ? ((frame - line.startFrame) / fps) * 1000 : 0;

  const trisPts = useMemo(() => {
    const links = new Map(bd.rig.links.map((l) => [l.name, l]));
    const parent = new Map<string, string>();
    const names = bd.rig.links.map((l) => l.name);
    for (const j of bd.rig.joints ?? []) parent.set(names[j.child], names[j.parent]);
    const tracks = new Map(bd.clip.link_tracks.map((t) => [t.link_name, t]));
    const restAng = (n: string) => {
      const r = links.get(n)!.rest_world.rot;
      return Math.atan2(r.s, r.c);
    };
    const world = new Map<string, {x: number; y: number; ang: number}>();
    const compute = (n: string): {x: number; y: number; ang: number} => {
      const hit = world.get(n);
      if (hit) return hit;
      const tr = tracks.get(n);
      const idx = tr ? Math.min(frame, tr.positions.length - 1) : 0;
      const ang = tr ? tr.angles[idx] : restAng(n);
      const par = parent.get(n);
      let o: {x: number; y: number; ang: number};
      if (!par || !tr) {
        const p = tr ? tr.positions[idx] : links.get(n)!.rest_world.pos;
        o = {x: p.x, y: p.y, ang};
      } else {
        const pw = compute(par);
        const pb = links.get(par)!.rest_world.pos;
        const b = links.get(n)!.rest_world.pos;
        const d = pw.ang - restAng(par);
        const ox = b.x - pb.x, oy = b.y - pb.y;
        o = {x: pw.x + ox * Math.cos(d) - oy * Math.sin(d), y: pw.y + ox * Math.sin(d) + oy * Math.cos(d), ang};
      }
      world.set(n, o);
      return o;
    };
    for (const n of names) compute(n);

    const sy = 0.3 + 0.85 * amp;
    const [mbx0, mby0, mbx1, mby1] = mesh.mouthBox;
    const mcx = (mbx0 + mbx1) / 2, mcy = (mby0 + mby1) / 2;
    const HW = mesh.w, HH = mesh.h;
    const deformed = mesh.verts.map((v, vi) => {
      let [px, py] = v;
      // flap em espaço de repouso (px), com queda suave na caixa da boca
      const dd = ((px - mcx) / ((mbx1 - mbx0) * 0.72)) ** 2 + ((py - mcy) / ((mby1 - mby0) * 0.72)) ** 2;
      if (dd < 1) {
        const wgt = 1 - dd;
        py = py + (mcy - py) * (1 - (1 - sy) * wgt);
      }
      const vm = {x: px / 100, y: (HH - py) / 100};
      let ox = 0, oy = 0;
      for (const [bn, wgt] of mesh.weights[vi]) {
        const bw = world.get(bn) as {x: number; y: number; ang: number};
        const rp = links.get(bn)!.rest_world.pos;
        const d = bw.ang - restAng(bn);
        const rx = vm.x - rp.x, ry = vm.y - rp.y;
        ox += wgt * (bw.x + rx * Math.cos(d) - ry * Math.sin(d));
        oy += wgt * (bw.y + rx * Math.sin(d) + ry * Math.cos(d));
      }
      return [ox * 100, HH - oy * 100] as [number, number];
    });

    return mesh.tris.map((t, ti) => {
      // expande 6% p/ cobrir rachaduras de antialiasing entre triângulos
      const cx = (deformed[t[0]][0] + deformed[t[1]][0] + deformed[t[2]][0]) / 3;
      const cy = (deformed[t[0]][1] + deformed[t[1]][1] + deformed[t[2]][1]) / 3;
      const pts = t.map((vi) => {
        const x = cx + (deformed[vi][0] - cx) * 1.06;
        const y = cy + (deformed[vi][1] - cy) * 1.06;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      }).join(' ');
      return {key: ti, pts};
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame]);

  return (
    <AbsoluteFill style={{fontFamily: FONT, background: 'linear-gradient(#6FA3DC 0%, #A8C8EE 62%, #DCEBF9 100%)', overflow: 'hidden'}}>
      <Audio src={staticFile('beatriz-test.wav')} />
      <div style={{position: 'absolute', left: '8%', right: '8%', bottom: '10%', height: '7%', background: 'rgba(84,140,90,0.55)', borderRadius: '50%'}} />
      <div style={{position: 'absolute', top: '4%', left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.88)', color: '#fff', fontSize: W * 0.032, fontWeight: 900, letterSpacing: 2, padding: `${H * 0.008}px ${W * 0.03}px`, borderRadius: 999}}>
          BEATRIZ — TESTE DE RIG
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: '11%', display: 'flex', justifyContent: 'center'}}>
        <svg viewBox={`-30 -20 ${mesh.w + 60} ${mesh.h + 40}`} style={{height: H * 0.74, width: 'auto', display: 'block'}}>
          <defs>
            <image id="chibiTex" href={staticFile('chibi-s17.png')} x={0} y={0} width={mesh.w} height={mesh.h} preserveAspectRatio="none" />
          </defs>
          {trisPts.map(({key, pts}) => (
            <g key={key}>
              <clipPath id={`ct${key}`}><polygon points={pts} /></clipPath>
              <use href="#chibiTex" clipPath={`url(#ct${key})`} />
            </g>
          ))}
        </svg>
      </div>
      <div style={{position: 'absolute', left: '6%', right: '6%', bottom: '3.5%', display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(10,12,30,0.82)', borderRadius: 18, padding: `${H * 0.012}px ${W * 0.035}px`, maxWidth: '92%', textAlign: 'center'}}>
          {line ? (
            <span style={{color: '#fff', fontSize: W * 0.042, fontWeight: 800, lineHeight: 1.25}}>
              {line.words.length
                ? line.words.map((w, i) => (
                    <span key={i} style={{color: localMs >= w.startMs && localMs < w.endMs ? '#FFD94D' : '#fff'}}>{w.t} </span>
                  ))
                : line.text}
            </span>
          ) : (
            <span style={{color: '#fff', fontSize: W * 0.042, fontWeight: 800}}>…</span>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};
