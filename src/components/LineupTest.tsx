import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import beatrizRig from '../../assets/chibi/beatriz-rig.json';
import ernestoRig from '../../assets/chibi/ernesto-rig.json';
import claraRig from '../../assets/chibi/clara-rig.json';
import liaRig from '../../assets/chibi/lia-rig.json';
import biduRig from '../../assets/chibi/bidu-rig.json';
export type LineupProps = {lines?: Line[]; totalFrames?: number; audioFile?: string};
export const lineupMetadata = ({props}: {props: LineupProps}) => ({durationInFrames: props.totalFrames || 259});
import {CatFigure, ChibiFigure, type ChibiRig, type Gesture} from './ChibiFigure';

const FONT = "'Baloo 2', 'Arial Rounded MT Bold', Arial, sans-serif";
const smooth01 = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

type Line = {speaker: string; text: string; gesture: string; startFrame: number; durFrames: number;
  words: {t: string; startMs: number; endMs: number}[]; amps: number[]};

// Alturas medidas nos rigs (unidades do canvas 900; Beatriz = 100%):
// Clara 877 (coque) 103% · Beatriz 855 100% · Ernesto 851 100% · Lia 616 72% · Bidu 410 48%
const CAST = [
  {name: 'Beatriz', pct: '100%', topY: 26},
  {name: 'Ernesto', pct: '100%', topY: 30},
  {name: 'Clara', pct: '103%', topY: 4},
  {name: 'Lia (criança)', pct: '72%', topY: 265},
  {name: 'Bidu (gato)', pct: '48%', topY: 470},
];

/** Os 5 alinhados pela base dos pés (mesma escala de canvas): 3 adultos,
 * 1 criança (72%) e o gato sentado (48%). Cada um acena na sua vez. */
export const LineupTest: React.FC<LineupProps> = ({lines = [], audioFile = 'lineup-test.wav'}) => {
  const frame = useCurrentFrame();
  const {width: W, height: H, fps} = useVideoConfig();

  const t = frame / fps;

  const line: Line = lines[0] || {speaker: 'clara', text: '', gesture: 'idle', startFrame: 0, durFrames: 1, words: [], amps: [0]};
  const local = frame - line.startFrame;
  const inLine = local >= 0 && local < line.durFrames;
  const amp = inLine ? line.amps[Math.min(local, line.amps.length - 1)] ?? 0 : 0;
  const localMs = inLine ? (local / fps) * 1000 : 0;

  const win = (a: number, b: number) => smooth01((t - a) / 0.25) * smooth01((b - t) / 0.25);
  const envs = [win(0.8, 2.0), win(2.0, 3.2), win(3.2, 4.4), win(4.4, 5.6), win(5.6, 7.2)];
  const active = envs.findIndex((e) => e > 0.5);

  const unit = (W * 0.30) / 700; // px por unidade do rig (svg 30%W, viewBox 700)
  const feetFromBottom = H * 0.14 + 39 * unit; // sola do sapato (rig y=881; viewBox vai a 920)
  const headTopPct = (topY: number) => 100 - ((feetFromBottom + (881 - topY) * unit) / H) * 100;
  const centers = [11, 29, 50, 71, 90]; // centros aproximados de cada figura (% da largura)

  const figs: React.ReactNode[] = [
    <ChibiFigure key="b" rig={beatrizRig as unknown as ChibiRig} gesture={'wave' as Gesture} env={envs[0]} amp={0} t={t} tLine={Math.max(0, t - 0.8)} />,
    <ChibiFigure key="e" rig={ernestoRig as unknown as ChibiRig} gesture={'wave' as Gesture} env={envs[1]} amp={0} t={t} tLine={Math.max(0, t - 2.0)} />,
    <ChibiFigure key="c" rig={claraRig as unknown as ChibiRig} gesture={'wave' as Gesture} env={envs[2]} amp={amp} t={t} tLine={Math.max(0, t - 3.2)} />,
    <ChibiFigure key="l" rig={liaRig as unknown as ChibiRig} gesture={'wave' as Gesture} env={envs[3]} amp={0} t={t} tLine={Math.max(0, t - 4.4)} />,
    <CatFigure key="g" rig={biduRig as unknown as ChibiRig} env={envs[4]} amp={0} t={t} />,
  ];

  return (
    <AbsoluteFill style={{fontFamily: FONT, background: 'linear-gradient(#6FA3DC 0%, #A8C8EE 62%, #DCEBF9 100%)', overflow: 'hidden'}}>
      {lines.length > 0 && audioFile ? <Audio src={staticFile(audioFile)} /> : null}
      <div style={{position: 'absolute', top: '4%', left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.88)', color: '#fff', fontSize: W * 0.03, fontWeight: 900, letterSpacing: 2, padding: `${H * 0.008}px ${W * 0.03}px`, borderRadius: 999}}>
          ELENCO — COMPARATIVO DE TAMANHO
        </div>
      </div>
      {/* linha do chão (base dos pés de todos) */}
      <div style={{position: 'absolute', left: '3%', right: '3%', bottom: `${(feetFromBottom / H) * 100}%`, height: 3, background: 'rgba(20,26,48,0.55)'}} />
      <div style={{position: 'absolute', left: '4%', right: '4%', bottom: '10.5%', height: '6%', background: 'rgba(84,140,90,0.45)', borderRadius: '50%'}} />
      {/* etiquetas de altura sobre cada cabeça */}
      {CAST.map((c, i) => (
        <div key={c.name} style={{position: 'absolute', top: `${headTopPct(c.topY) - 4.2}%`, left: `${centers[i]}%`, transform: 'translateX(-50%)', zIndex: 5}}>
          <div style={{backgroundColor: active === i ? '#FFD94D' : 'rgba(12,14,34,0.85)', color: active === i ? '#14182E' : '#FFD94D', fontSize: W * 0.021, fontWeight: 900, padding: `${H * 0.004}px ${W * 0.012}px`, borderRadius: 999, whiteSpace: 'nowrap'}}>
            {c.name} · {c.pct}
          </div>
        </div>
      ))}
      <div style={{position: 'absolute', left: 0, right: 0, bottom: '14%', display: 'flex', justifyContent: 'center', alignItems: 'flex-end'}}>
        {figs.map((f, i) => (
          <div key={i} style={{width: '30%', marginLeft: i === 0 ? 0 : '-9%', zIndex: active === i ? 4 : i}}>
            {f}
          </div>
        ))}
      </div>
      <div style={{position: 'absolute', left: '6%', right: '6%', bottom: '3.5%', display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(10,12,30,0.82)', borderRadius: 18, padding: `${H * 0.012}px ${W * 0.035}px`, maxWidth: '92%', textAlign: 'center'}}>
          <span style={{color: '#fff', fontSize: W * 0.04, fontWeight: 800, lineHeight: 1.25}}>
            {line.words.length
              ? line.words.map((w, i) => (
                  <span key={i} style={{color: localMs >= w.startMs && localMs < w.endMs ? '#FFD94D' : '#fff'}}>{w.t} </span>
                ))
              : line.text}
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
