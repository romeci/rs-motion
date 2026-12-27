import React, {useMemo} from 'react';
import {spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Effigy} from '@opeepsfun/open-peeps';
import {Theme} from '../theme';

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

/* Personagens profissionais via Open Peeps (CC0, @opeepsfun/open-peeps):
   peças montáveis (corpo/cabeça/rosto) com cores por personagem. */
type PeepPreset = {body: string; head: string; face: string; skin: string; top: string; hair: string};
const PEEP_PRESETS: Record<string, PeepPreset> = {
  marina: {body: 'Explaining', head: 'Bun', face: 'Smile', skin: '#D9A066', top: '#2F7FB8', hair: '#4A2E1F'},
  almeida: {body: 'ShirtCoat', head: 'GrayShort', face: 'Serious', skin: '#E8B48C', top: '#2F7FB8', hair: '#8C8578'},
  morris: {body: 'BlazerBlackTee', head: 'GrayShort', face: 'Calm', skin: '#C98A5B', top: '#8A5A2B', hair: '#8C8578'},
  clara: {body: 'Dress', head: 'BunTwo', face: 'Concerned', skin: '#F2C49B', top: '#B84A6B', hair: '#1E1A16'},
  rafael: {body: 'Hoodie', head: 'FlatTop', face: 'Smile', skin: '#D9A066', top: '#2F7FB8', hair: '#241A12'},
  beatriz: {body: 'PolkadotJacket', head: 'ColorMedium', face: 'Cheeky', skin: '#F2C49B', top: '#2E7D5B', hair: '#4A2E1F'},
  tome: {body: 'Tee', head: 'Beanie', face: 'BigSmile', skin: '#B97A4A', top: '#2E7D5B', hair: '#2E7D5B'},
  rui: {body: 'ButtonPocketShirt', head: 'FlatTop', face: 'Serious', skin: '#E8B48C', top: '#3B6EA5', hair: '#241A12'},
  marta: {body: 'Dress', head: 'Bun', face: 'Smile', skin: '#F2C49B', top: '#B84A6B', hair: '#8C8578'},
};
function presetFor(fig: TableauFigure): PeepPreset {
  const n = fig.name.toLowerCase();
  for (const [k, v] of Object.entries(PEEP_PRESETS)) {
    if (n.includes(k)) return v;
  }
  return {body: 'Explaining', head: 'Bun', face: 'Smile', skin: '#D9A066', top: fig.color, hair: '#3A2418'};
}

export const PeepFigure: React.FC<{preset: string; height?: number}> = ({preset, height = 380}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p0 = PEEP_PRESETS[preset.toLowerCase()] ?? PEEP_PRESETS.marina;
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

/** Personagem flat desenhado em SVG (origem = chão/pés, virado p/ +x; flip espelha). */
const Figure: React.FC<{
  x: number;
  y: number;
  s?: number;
  flip?: boolean;
  color: string;
  hair: string;
  hairColor: string;
  pose: 'seated' | 'standing';
  torch?: boolean;
}> = ({x, y, s = 1, flip = false, color, hair, hairColor, pose, torch = false}) => {
  const head = (
    <>
      {hair === 'long' ? (
        <rect x={-41} y={-202} width={82} height={106} rx={36} fill={hairColor} transform={pose === 'seated' ? undefined : 'translate(0,-114)'} />
      ) : null}
      <circle cx={0} cy={pose === 'seated' ? -158 : -272} r={36} fill={SKIN} stroke="#C98F5F" strokeWidth={2} />
      {hair === 'long' ? (
        <path
          d="M-36,-160 A36,36 0 0 1 36,-160 L32,-166 Q0,-184 -32,-166 Z"
          fill={hairColor}
          transform={pose === 'seated' ? undefined : 'translate(0,-114)'}
        />
      ) : hair === 'cap' ? (
        <>
          <path d="M-38,-162 A38,30 0 0 1 38,-162 Z" fill={hairColor} transform={pose === 'seated' ? undefined : 'translate(0,-114)'} />
          <ellipse cx={46} cy={-160} rx={26} ry={7} fill={hairColor} transform={pose === 'seated' ? undefined : 'translate(0,-114)'} />
        </>
      ) : (
        <path
          d="M-36,-160 A36,36 0 0 1 36,-160 L34,-148 Q0,-168 -34,-148 Z"
          fill={hairColor}
          transform={pose === 'seated' ? undefined : 'translate(0,-114)'}
        />
      )}
      <circle cx={16} cy={pose === 'seated' ? -158 : -272} r={3.6} fill="#1A1A22" />
      <path d="M10,-140 Q20,-132 30,-140" stroke="#8A5A44" strokeWidth={3} fill="none" strokeLinecap="round" transform={pose === 'seated' ? undefined : 'translate(0,-114)'} />
    </>
  );
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      {pose === 'standing' ? (
        <>
          <rect x={-38} y={-118} width={30} height={116} rx={10} fill="#232A45" />
          <rect x={10} y={-118} width={30} height={116} rx={10} fill="#1B2138" />
          <ellipse cx={-22} cy={0} rx={20} ry={8} fill="#14142E" />
          <ellipse cx={26} cy={0} rx={20} ry={8} fill="#14142E" />
          <rect x={-46} y={-236} width={92} height={126} rx={24} fill={color} />
          <path d="M-30,-206 Q-52,-160 -44,-116" stroke={color} strokeWidth={19} fill="none" strokeLinecap="round" />
          {torch ? (
            <>
              <path d="M30,-206 Q62,-196 86,-188" stroke={SKIN} strokeWidth={15} fill="none" strokeLinecap="round" />
              <rect x={82} y={-200} width={22} height={12} rx={4} fill="#14142E" transform="rotate(8 93 -194)" />
            </>
          ) : (
            <path d="M30,-206 Q52,-160 44,-116" stroke={SKIN} strokeWidth={15} fill="none" strokeLinecap="round" />
          )}
          <rect x={-10} y={-252} width={20} height={22} fill={SKIN} />
          {head}
        </>
      ) : (
        <>
          <rect x={-54} y={-118} width={108} height={126} rx={26} fill={color} />
          <path d="M30,-92 Q62,-70 86,-46" stroke={SKIN} strokeWidth={16} fill="none" strokeLinecap="round" />
          <path d="M-30,-92 Q-54,-70 -76,-48" stroke={color} strokeWidth={19} fill="none" strokeLinecap="round" />
          <rect x={-10} y={-138} width={20} height={24} fill={SKIN} />
          {head}
        </>
      )}
    </g>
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
      {figs[0] ? <Figure x={520} y={522} color={figs[0].color} hair={figs[0].hair ?? 'short'} hairColor={figs[0].hairColor ?? '#3A2418'} pose="standing" /> : null}
      {figs[1] ? <Figure x={880} y={522} flip color={figs[1].color} hair={figs[1].hair ?? 'short'} hairColor={figs[1].hairColor ?? '#3A2418'} pose="standing" /> : null}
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
      {figs[1] ? <Figure x={1175} y={402} s={0.85} flip color={figs[1].color} hair={figs[1].hair ?? 'short'} hairColor={figs[1].hairColor ?? '#3A2418'} pose="standing" /> : null}
      {figs[0] ? <Figure x={1010} y={400} s={0.92} flip torch color={figs[0].color} hair={figs[0].hair ?? 'short'} hairColor={figs[0].hairColor ?? '#3A2418'} pose="standing" /> : null}
      <polygon points="931,232 255,245 255,425" fill="#FFE9A8" opacity={0.13 + 0.02 * Math.sin(frame * 0.4)} />
      {dust.map((d, i) => (
        <circle key={i} cx={d.x + Math.sin(frame * 0.02 + d.ph) * 12} cy={d.y + Math.cos(frame * 0.017 + d.ph) * 8} r={2.6} fill="#FFE9A8" opacity={0.45} />
      ))}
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
          ) : (
            <Parlor theme={theme} figs={figs} frame={frame} />
          )}
        </svg>
      </div>
    </div>
  );
};
