import React, {useMemo} from 'react';
import {spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Effigy} from '@opeepsfun/open-peeps';
import {Theme} from '../theme';
import {Character, CharacterPose, IDLE_POSE} from './Character';
import {getPersonagem, peepPresetOf, personagemByName, PeepPreset} from '../personagens';

export type TableauFigure = {
  name: string;
  color: string;
  side?: string;
  hair?: string;
  hairColor?: string;
};
export type TableauScene = {
  env?: string;
  figures?: TableauFigure[];
  zoom?: number;
  durFrames: number;
};

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SKIN = '#F2C49B';

/* Personagens via Open Peeps (CC0, @opeepsfun/open-peeps) — presets vêm do
   elenco FIXO (src/personagens.ts); figura fora do elenco usa fallback. */
function presetFor(fig: TableauFigure): PeepPreset {
  const hit = personagemByName(fig.name);
  if (hit) return peepPresetOf(hit.p);
  return {body: 'Explaining', head: 'Bun', face: 'Smile', skin: SKIN, top: fig.color, hair: fig.hairColor ?? '#3A2418'};
}

export const PeepFigure: React.FC<{preset: string; height?: number}> = ({preset, height = 380}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const hit = getPersonagem(preset.toLowerCase()) ?? getPersonagem('marina');
  const p0: PeepPreset = hit ? peepPresetOf(hit) : {body: 'Explaining', head: 'Bun', face: 'Smile', skin: '#D9A066', top: '#2F7FB8', hair: '#4A2E1F'};
  const s = spring({frame: frame - 6, fps, config: {damping: 13, stiffness: 120}});
  return (
    <div
      style={{
        transform: `scale(${s}) rotate(${Math.sin(frame * 0.045) * 1.6}deg) translateY(${Math.sin(frame * 0.06) * 5}px)`,
      }}
    >
      <Effigy
        body={{type: p0.body, options: {skinColor: p0.skin, topColor: p0.top, outlineColor: '#241A12'}}}
        head={{type: p0.head, options: {skinColor: p0.skin, outlineColor: p0.hair}}}
        face={{type: p0.face, options: {outlineColor: '#241A12'}}}
        style={{width: height * 0.83, height: 'auto', overflow: 'visible'}}
      />
    </div>
  );
};

const PeepGroup: React.FC<{fig: TableauFigure; x: number; y: number; s: number; frame: number; phase: number}> = ({
  fig,
  x,
  y,
  s,
  frame,
  phase,
}) => {
  const p0 = presetFor(fig);
  const sway = Math.sin(frame * 0.045 + phase) * 1.6;
  return (
    <g transform={`translate(${x} ${y}) rotate(${sway} 470 750) scale(${s})`}>
      <Effigy
        body={{type: p0.body, options: {skinColor: p0.skin, topColor: p0.top, outlineColor: '#241A12'}}}
        head={{type: p0.head, options: {skinColor: p0.skin, outlineColor: p0.hair}}}
        face={{type: p0.face, options: {outlineColor: '#241A12'}}}
        style={{overflow: 'visible'}}
      />
    </g>
  );
};

/** Figura do tableau no rig Character (elenco fixo por nome; fallback = cor da cena). */
const RigFigure: React.FC<{
  fig: TableauFigure;
  x: number;
  y: number;
  s?: number;
  flip?: boolean;
  frame: number;
  pose?: CharacterPose;
  prop?: 'torch'|'umbrella';
}> = ({fig, x, y, s = 1, flip = false, frame, pose, prop}) => {
  const p = personagemByName(fig.name)?.p;
  const hairStyle = (p?.aparencia.estiloCabelo ?? fig.hair ?? 'short') as 'long'|'short'|'bun'|'cap';
  return (
    <Character
      x={x}
      y={y}
      s={s}
      flip={flip}
      frame={frame}
      seed={fig.name.length}
      skin={p?.aparencia.pele ?? SKIN}
      hairColor={p?.aparencia.cabelo ?? fig.hairColor ?? '#3A2418'}
      hair={hairStyle}
      beard={p?.barba ?? false}
      shirt={p?.aparencia.roupa ?? fig.color}
      pants={p?.aparencia.calca}
      pose={pose ?? IDLE_POSE}
      prop={prop}
    />
  );
};

const Parlor: React.FC<{theme: Theme; figs: TableauFigure[]; frame: number}> = ({theme, figs, frame}) => {
  const rnd = useMemo(() => mulberry32(17), []);
  const rain = useMemo(
    () => Array.from({length: 30}, () => ({x: rnd() * 330, off: rnd() * 400, spd: 5 + rnd() * 4})),
    [rnd]
  );
  const flames = useMemo(() => {
    const r2 = mulberry32(23);
    return Array.from({length: 7}, (_, i) => ({x: 46 + i * 32 + (r2() - 0.5) * 12, h: 58 + r2() * 66, ph: r2() * 6.28}));
  }, []);
  const f = (i: number, flip: boolean) => figs[i];
  return (
    <>
      <rect width={1400} height={700} fill="#241A38" />
      <rect y={560} width={1400} height={140} fill="#120D1E" />
      <ellipse cx={700} cy={648} rx={430} ry={36} fill="#1E1633" />
      {/* janela com chuva */}
      <g transform="translate(84 64)">
        <rect width={340} height={400} fill="#0B1026" stroke="#453A66" strokeWidth={6} />
        <circle cx={288} cy={66} r={30} fill="#F5EBD0" opacity={0.9} />
        <clipPath id="winClip"><rect width={340} height={400} /></clipPath>
        <g clipPath="url(#winClip)">
          {rain.map((r, i) => (
            <line key={i} x1={r.x} y1={(frame * r.spd + r.off) % 440 - 40} x2={r.x - 8} y2={(frame * r.spd + r.off) % 440} stroke={theme.blue} strokeWidth={2.5} opacity={0.4} />
          ))}
        </g>
        <line x1={170} y1={0} x2={170} y2={400} stroke="#453A66" strokeWidth={8} />
        <line x1={0} y1={200} x2={340} y2={200} stroke="#453A66" strokeWidth={8} />
        <polygon points="0,0 64,0 40,400 0,400" fill="#171126" />
        <polygon points="340,0 276,0 300,400 340,400" fill="#171126" />
      </g>
      {/* lareira */}
      <g transform="translate(972 296)">
        <circle cx={150} cy={150} r={185} fill="#FF8C28" opacity={0.13 + 0.03 * Math.sin(frame * 0.4)} />
        <rect x={-16} y={0} width={332} height={26} rx={8} fill="#4A2E1F" />
        <rect x={14} y={26} width={272} height={224} fill="#170D08" />
        {[0, 1, 2].map((i) => (
          <rect key={i} x={52} y={196 - i * 14} width={196} height={24} rx={12} fill="#5A3A22" transform={`rotate(${-7 + i * 6} 150 ${208 - i * 14})`} />
        ))}
        {flames.map((fl, i) => {
          const fh = fl.h * (1 + 0.22 * Math.sin(frame * 0.55 + fl.ph));
          return (
            <g key={i}>
              <path
                d={`M${fl.x},${238 - fh} Q${fl.x + 24},${238 - fh * 0.4} ${fl.x},238 Q${fl.x - 24},${238 - fh * 0.4} ${fl.x},${238 - fh} Z`}
                fill={i % 2 ? '#FFB347' : '#FF8C28'}
                opacity={0.92}
              />
              <path
                d={`M${fl.x},${238 - fh * 0.55} Q${fl.x + 12},${238 - fh * 0.25} ${fl.x},238 Q${fl.x - 12},${238 - fh * 0.25} ${fl.x},${238 - fh * 0.55} Z`}
                fill="#FFE29A"
                opacity={0.95}
              />
            </g>
          );
        })}
      </g>
      {/* luminária */}
      <line x1={700} y1={0} x2={700} y2={112} stroke="#0E0A18" strokeWidth={6} />
      <polygon points="656,112 744,112 726,154 674,154" fill="#0E0A18" />
      <circle cx={700} cy={162} r={13} fill="#FFD98A" />
      <circle cx={700} cy={162} r={66} fill="#FFD98A" opacity={0.13 + 0.02 * Math.sin(frame * 0.3)} />
      {/* personagens sentados (atrás da mesa) */}
      {figs[0] ? <PeepGroup fig={figs[0]} x={238} y={205} s={0.30} frame={frame} phase={0} /> : null}
      {figs[1] ? <PeepGroup fig={figs[1]} x={758} y={205} s={0.30} frame={frame} phase={2} /> : null}
      {/* mesa por cima dos torsos */}
      <rect x={362} y={512} width={676} height={28} rx={12} fill="#3A2418" />
      <rect x={402} y={540} width={24} height={92} fill="#2A1A10" />
      <rect x={974} y={540} width={24} height={92} fill="#2A1A10" />
      <rect x={640} y={484} width={120} height={28} rx={6} fill="#171126" />
    </>
  );
};

const Harbor: React.FC<{theme: Theme; figs: TableauFigure[]; frame: number}> = ({theme, figs, frame}) => {
  const gulls = useMemo(() => {
    const rnd = mulberry32(37);
    return Array.from({length: 5}, (_, i) => ({y: 80 + i * 38, off: rnd() * 1500, spd: 0.35 + rnd() * 0.3}));
  }, []);
  return (
    <>
      <rect width={1400} height={430} fill="#1B2440" />
      <rect y={430} width={1400} height={270} fill="#16233C" />
      <circle cx={1240} cy={110} r={44} fill="#F5EBD0" opacity={0.9} />
      {gulls.map((g, i) => {
        const x = ((g.off + frame * g.spd) % 1500) - 60;
        return <path key={i} d="M0,0 Q10,-9 20,0 Q30,-9 40,0" transform={`translate(${x} ${g.y})`} stroke="#DCE6F5" strokeWidth={3} fill="none" opacity={0.7} strokeLinecap="round" />;
      })}
      <g transform={`translate(80 ${452 + Math.sin(frame * 0.05) * 5})`}>
        <polygon points="0,40 300,40 258,112 48,112" fill="#10182C" />
        <rect x={96} y={-6} width={118} height={46} fill="#1B2A45" />
        <line x1={150} y1={-120} x2={150} y2={40} stroke="#0B1220" strokeWidth={8} />
        <rect x={120} y={-128} width={60} height={12} fill="#1B2A45" />
      </g>
      <g transform="translate(1180 442)">
        <rect width={92} height={88} fill="#4A3826" stroke="#2E2014" strokeWidth={4} />
        <rect x={86} y={-84} width={84} height={84} fill="#54402C" stroke="#2E2014" strokeWidth={4} />
        <line x1={0} y1={0} x2={92} y2={88} stroke="#2E2014" strokeWidth={4} />
      </g>
      <rect y={520} width={1400} height={26} fill="#3A2A1E" />
      {[140, 420, 700, 980, 1260].map((x) => (
        <rect key={x} x={x} y={546} width={26} height={96} fill="#2A1E14" />
      ))}
      {figs[0] ? <RigFigure fig={figs[0]} x={520} y={522} frame={frame} pose={{...IDLE_POSE, lookX: 0.8}} /> : null}
      {figs[1] ? <RigFigure fig={figs[1]} x={880} y={522} flip frame={frame} pose={{...IDLE_POSE, lookX: 0.8}} /> : null}
      {[0, 1, 2].map((i) => (
        <rect
          key={i}
          x={300 + Math.sin(frame * 0.012 + i * 2.1) * 90}
          y={400 + i * 78}
          width={800}
          height={44}
          rx={22}
          fill="#FFFFFF"
          opacity={0.06}
        />
      ))}
    </>
  );
};

const Stairwell: React.FC<{theme: Theme; figs: TableauFigure[]; frame: number}> = ({theme, figs, frame}) => {
  const dust = useMemo(() => {
    const rnd = mulberry32(53);
    return Array.from({length: 18}, () => ({x: 320 + rnd() * 620, y: 220 + rnd() * 190, ph: rnd() * 6.28}));
  }, []);
  return (
    <>
      <rect width={1400} height={700} fill="#171126" />
      <polygon points="1050,0 1400,0 1400,700 1150,700" fill="#120C1E" />
      <g transform="translate(150 170)">
        <rect width={240} height={460} fill="#1E1420" stroke="#3A2A44" strokeWidth={5} />
        <rect x={22} y={26} width={196} height={180} fill="none" stroke="#2E1E38" strokeWidth={4} />
        <rect x={22} y={236} width={196} height={180} fill="none" stroke="#2E1E38" strokeWidth={4} />
        <circle cx={204} cy={252} r={11} fill="#C9A44C" />
        <rect x={6} y={452} width={228} height={8} fill="#FFD98A" opacity={0.45 + 0.3 * Math.sin(frame * 0.3)} />
      </g>
      <polygon points="0,700 0,612 300,612 300,540 560,540 560,468 820,468 820,396 1080,396 1080,324 1400,324 1400,700" fill="#241A33" stroke="#3A2C52" strokeWidth={3} />
      <line x1={1380} y1={300} x2={700} y2={472} stroke="#0E0A18" strokeWidth={13} strokeLinecap="round" />
      {[780, 920, 1060, 1200].map((x) => (
        <line key={x} x1={x} y1={330 + (1380 - x) * 0.25} x2={x} y2={430} stroke="#0E0A18" strokeWidth={8} />
      ))}
      {figs[1] ? <RigFigure fig={figs[1]} x={1175} y={402} s={0.85} flip frame={frame} pose={{...IDLE_POSE, lookX: 0.9, headTilt: -5}} /> : null}
      {figs[0] ? <RigFigure fig={figs[0]} x={1010} y={400} s={0.92} flip frame={frame} prop="torch" pose={{...IDLE_POSE, armR: [1.25, 0.1], lookX: 0.7, expr: 'worried'}} /> : null}
      <polygon points="931,232 255,245 255,425" fill="#FFE9A8" opacity={0.13 + 0.02 * Math.sin(frame * 0.4)} />
      {dust.map((d, i) => (
        <circle key={i} cx={d.x + Math.sin(frame * 0.02 + d.ph) * 12} cy={d.y + Math.cos(frame * 0.017 + d.ph) * 8} r={2.6} fill="#FFE9A8" opacity={0.45} />
      ))}
    </>
  );
};

const Garden: React.FC<{theme: Theme; figs: TableauFigure[]; frame: number}> = ({figs, frame}) => {
  const rnd = useMemo(() => mulberry32(71), []);
  const clouds = useMemo(() => Array.from({length: 4}, (_, i) => ({y: 56 + i * 48, off: rnd() * 1500, spd: 0.25 + rnd() * 0.3, s: 0.8 + rnd() * 0.7})), [rnd]);
  const tufts = useMemo(() => Array.from({length: 16}, (_, i) => ({x: 40 + i * 86 + (rnd() - 0.5) * 30, ph: rnd() * 6.28})), [rnd]);
  const flowers = useMemo(
    () => Array.from({length: 22}, () => ({x: rnd() * 1360 + 20, y: 545 + rnd() * 115, c: ['#FFD98A', '#F2A49B', '#FFFFFF'][Math.floor(rnd() * 3)]})),
    [rnd]
  );
  const birds = useMemo(() => Array.from({length: 3}, (_, i) => ({y: 105 + i * 42, off: rnd() * 1500, spd: 0.5 + rnd() * 0.3})), [rnd]);
  return (
    <>
      <rect width={1400} height={470} fill="#7FA8D8" />
      <ellipse cx={240} cy={520} rx={520} ry={120} fill="#6E9A72" />
      <ellipse cx={1080} cy={510} rx={560} ry={130} fill="#639068" />
      <circle cx={1220} cy={105} r={70} fill="#F5EBD0" opacity={0.25 + 0.05 * Math.sin(frame * 0.03)} />
      <circle cx={1220} cy={105} r={38} fill="#F5EBD0" />
      {clouds.map((c, i) => {
        const x = ((c.off + frame * c.spd) % 1600) - 140;
        return (
          <g key={i} transform={`translate(${x} ${c.y}) scale(${c.s})`} fill="#FFFFFF" opacity={0.85}>
            <ellipse cx={0} cy={0} rx={62} ry={22} />
            <ellipse cx={-38} cy={8} rx={42} ry={16} />
            <ellipse cx={42} cy={8} rx={46} ry={17} />
          </g>
        );
      })}
      {birds.map((b, i) => {
        const x = ((b.off + frame * b.spd) % 1500) - 60;
        return <path key={i} d="M0,0 Q10,-9 20,0 Q30,-9 40,0" transform={`translate(${x} ${b.y})`} stroke="#2E4A66" strokeWidth={3} fill="none" opacity={0.7} strokeLinecap="round" />;
      })}
      {/* cerca */}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
        <rect key={i} x={60 + i * 142} y={462} width={16} height={92} rx={6} fill="#6B4A2E" />
      ))}
      <rect x={30} y={486} width={1340} height={12} rx={6} fill="#7A5638" />
      <rect x={30} y={522} width={1340} height={12} rx={6} fill="#7A5638" />
      {/* árvore balançando */}
      <g transform={`rotate(${Math.sin(frame * 0.02) * 1.4} 1180 560)`}>
        <path d="M1164,560 Q1174,470 1180,400 Q1188,470 1198,560 Z" fill="#5A3A22" />
        <circle cx={1130} cy={350} r={78} fill="#3E6B4B" />
        <circle cx={1235} cy={345} r={84} fill="#4E7D5B" />
        <circle cx={1182} cy={285} r={72} fill="#3E6B4B" />
      </g>
      <rect y={540} width={1400} height={160} fill="#4E7D5B" />
      <rect y={630} width={1400} height={70} fill="#40634A" />
      {flowers.map((f, i) => (
        <circle key={i} cx={f.x} cy={f.y} r={5} fill={f.c} opacity={0.9} />
      ))}
      {tufts.map((t, i) => (
        <path
          key={i}
          d="M0,0 Q-5,-16 -9,-21 M0,0 Q0,-21 3,-25 M0,0 Q6,-14 11,-18"
          transform={`translate(${t.x} 662) rotate(${Math.sin(frame * 0.06 + t.ph) * 6})`}
          stroke="#33523C"
          strokeWidth={3}
          fill="none"
          strokeLinecap="round"
        />
      ))}
      {figs[0] ? <RigFigure fig={figs[0]} x={430} y={615} s={1.02} frame={frame} pose={{...IDLE_POSE, lookX: 0.8}} /> : null}
      {figs[1] ? <RigFigure fig={figs[1]} x={920} y={615} s={1.02} flip frame={frame} pose={{...IDLE_POSE, armR: [2.6, -0.45], lookX: 0.8}} /> : null}
    </>
  );
};

const CityNight: React.FC<{theme: Theme; figs: TableauFigure[]; frame: number}> = ({theme, figs, frame}) => {
  const rnd = useMemo(() => mulberry32(97), []);
  const buildings = useMemo(() => {
    const r2 = mulberry32(103);
    return [0, 1, 2, 3, 4].map((i) => ({
      x: i * 290 - 20,
      w: 240 + r2() * 60,
      h: 300 + r2() * 180,
      wins: Array.from({length: 26}, () => ({cx: r2(), cy: r2(), lit: r2() > 0.45, ph: r2() * 6.28})),
    }));
  }, []);
  const rain = useMemo(() => Array.from({length: 36}, () => ({x: rnd() * 1400, off: rnd() * 700, spd: 9 + rnd() * 5})), [rnd]);
  const stars = useMemo(
    () => Array.from({length: 40}, () => ({x: rnd() * 1400, y: rnd() * 220, r: 1 + rnd() * 2, ph: rnd() * 6.28})),
    [rnd]
  );
  return (
    <>
      <rect width={1400} height={700} fill="#0D1226" />
      {stars.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#FFFFFF" opacity={0.4 + 0.3 * Math.sin(frame * 0.05 + s.ph)} />
      ))}
      <circle cx={1230} cy={100} r={34} fill="#F5EBD0" opacity={0.92} />
      <circle cx={1216} cy={90} r={28} fill="#0D1226" opacity={0.55} />
      {buildings.map((b, bi) => (
        <g key={bi}>
          <rect x={b.x} y={560 - b.h} width={b.w} height={b.h} fill="#141B33" />
          {b.wins.map((w, wi) =>
            w.lit ? (
              <rect key={wi} x={b.x + 14 + w.cx * (b.w - 34)} y={560 - b.h + 14 + w.cy * (b.h - 44)} width={12} height={16} fill="#FFD98A" opacity={0.55 + 0.35 * Math.sin(frame * 0.07 + w.ph)} />
            ) : (
              <rect key={wi} x={b.x + 14 + w.cx * (b.w - 34)} y={560 - b.h + 14 + w.cy * (b.h - 44)} width={12} height={16} fill="#1E2A4A" />
            )
          )}
        </g>
      ))}
      <rect y={556} width={1400} height={10} fill="#232C4A" />
      <rect y={566} width={1400} height={134} fill="#0A0F24" />
      {[300, 1100].map((x, i) => (
        <g key={i}>
          <circle cx={x} cy={388} r={52} fill="#FFD98A" opacity={0.14 + 0.04 * Math.sin(frame * 0.11 + i * 2)} />
          <ellipse cx={x} cy={612} rx={90} ry={14} fill="#FFD98A" opacity={0.1 + 0.04 * Math.sin(frame * 0.09 + i)} />
          <line x1={x} y1={566} x2={x} y2={396} stroke="#2A3352" strokeWidth={7} />
          <circle cx={x} cy={388} r={10} fill="#FFD98A" opacity={0.85 + 0.15 * Math.sin(frame * 0.13 + i * 3)} />
        </g>
      ))}
      {rain.map((r, i) => (
        <line key={i} x1={r.x} y1={(frame * r.spd + r.off) % 760 - 30} x2={r.x - 7} y2={(frame * r.spd + r.off) % 760} stroke={theme.blue} strokeWidth={2} opacity={0.35} />
      ))}
      {figs[0] ? <RigFigure fig={figs[0]} x={560} y={625} s={1.05} frame={frame} prop="umbrella" pose={{...IDLE_POSE, armR: [2.95, -0.25], lookX: 0.7}} /> : null}
      {figs[1] ? <RigFigure fig={figs[1]} x={880} y={625} s={1.05} flip frame={frame} pose={{...IDLE_POSE, lookX: 0.8, expr: 'worried', mouth: 'flat'}} /> : null}
    </>
  );
};

export const TableauVisual: React.FC<{scene: TableauScene & {env?: string}; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const figs = scene.figures ?? [];
  const push = 1 + 0.035 * (scene.durFrames ? frame / scene.durFrames : 0);
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        maxHeight: 640,
        borderRadius: 36,
        overflow: 'hidden',
        border: '1px solid rgba(255,255,255,0.10)',
        boxShadow: '0 30px 70px rgba(0,0,0,0.45)',
      }}
    >
      {/* zoom/push SÓ dentro da moldura (overflow hidden): nunca invadir
          o cabeçalho nem a legenda — sobreposição de elementos é proibida. */}
      <div style={{position: 'absolute', inset: 0, transform: `scale(${push * (scene.zoom ?? 1)})`}}>
        <svg viewBox="0 0 1400 700" preserveAspectRatio="xMidYMid slice" style={{width: '100%', height: '100%', display: 'block'}}>
          {scene.env === 'harbor' ? (
            <Harbor theme={theme} figs={figs} frame={frame} />
          ) : scene.env === 'stairwell' ? (
            <Stairwell theme={theme} figs={figs} frame={frame} />
          ) : scene.env === 'garden' ? (
            <Garden theme={theme} figs={figs} frame={frame} />
          ) : scene.env === 'city-night' ? (
            <CityNight theme={theme} figs={figs} frame={frame} />
          ) : (
            <Parlor theme={theme} figs={figs} frame={frame} />
          )}
        </svg>
      </div>
    </div>
  );
};
