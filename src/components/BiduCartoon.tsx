import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {fontFamily} from './Template';
import {CharMeta, SlicedCharacter, SlicedDog, SliceGesture} from './SlicedCharacter';
import {RoseBush} from './Dialogo2';
import {getPersonagem} from '../personagens';
import beatrizMeta from '../../public/chars/beatriz-cn/meta.json';
import ernestoMeta from '../../public/chars/ernesto-cn/meta.json';
import liaMeta from '../../public/chars/lia-cn/meta.json';
import biduMeta from '../../public/chars/bidu-cn/meta.json';
import dialogo2Data from '../data/dialogo2.json';

type DWord = {t: string; startMs: number; endMs: number};
type DLine = {speaker: string; text: string; startFrame: number; durFrames: number; audSec: number; words: DWord[]; amps: number[]};
const DATA = dialogo2Data as unknown as {totalSec: number; totalFrames: number; lines: DLine[]};

const CHARS = {beatriz: getPersonagem('beatriz')!, lia: getPersonagem('lia')!, ernesto: getPersonagem('ernesto')!};
const METAS = {beatriz: beatrizMeta as unknown as CharMeta, lia: liaMeta as unknown as CharMeta, ernesto: ernestoMeta as unknown as CharMeta};
const POS_X: Record<string, number> = {beatriz: 420, lia: 795, ernesto: 1185};
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 15), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mesma história de "O Bidu Sumiu" com elenco cartoon GERADO localmente (fatias + gestures). */
export const BiduCartoon: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rnd = useMemo(() => mulberry32(71), []);
  const clouds = useMemo(() => Array.from({length: 5}, (_, i) => ({y: 70 + i * 52, off: rnd() * 2100, spd: 0.35 + rnd() * 0.35, s: 0.9 + rnd() * 0.8})), [rnd]);
  const flowers = useMemo(() => Array.from({length: 26}, () => ({x: rnd() * 1500 + 30, y: 810 + rnd() * 200, c: ['#FFD98A', '#F2A49B', '#FFFFFF'][Math.floor(rnd() * 3)]})), [rnd]);

  const lines = DATA.lines;
  const curIdx = Math.max(0, lines.findIndex((l) => frame >= l.startFrame && frame < l.startFrame + l.durFrames));
  const line = lines[curIdx];
  const localFrame = frame - line.startFrame;
  const frameMs = (localFrame / fps) * 1000;
  const amp = line.amps[Math.min(localFrame, line.amps.length - 1)] ?? 0.3;

  const gestureFor = (who: string): SliceGesture => {
    if (line.speaker === who) {
      if (curIdx === 2 && who === 'lia') return 'call';
      if (curIdx === 3 && who === 'beatriz') return 'point';
      if (curIdx === 4 && who === 'lia') return 'point';
      if (curIdx === 6) return 'wave';
      return 'talk';
    }
    if (curIdx === 6 && (who === 'lia' || who === 'beatriz')) return 'wave';
    return 'idle';
  };
  const talkFor = (who: string) => (line.speaker === who ? amp : 0.12);

  const revealStart = lines[4].startFrame;
  const revealT = smooth((frame - revealStart) / 22);
  const dogX = 1745 + (1500 - 1745) * revealT;
  const dogHopY = revealT > 0 && revealT < 1 ? -Math.sin(revealT * Math.PI) * 34 : 0;

  const entrance = (delay: number, fromX: number) => {
    const s = spring({frame: frame - delay, fps, config: {damping: 13, stiffness: 75}});
    return s;
  };
  const breathe = (ph: number) => 1 + Math.sin(frame * 0.045 + ph) * 0.007;
  const sway = (ph: number) => Math.sin(frame * 0.04 + ph) * 1.1;

  const panFor = (id: string) => (id === 'beatriz' ? -18 : id === 'ernesto' ? 20 : 2);
  let pan = panFor(lines[0].speaker);
  for (let i = 0; i <= curIdx && i < lines.length; i++) {
    const s = lines[i].startFrame;
    pan = interpolate(frame, [s - 15, s + 15], [i === 0 ? panFor(lines[0].speaker) : panFor(lines[i - 1].speaker), panFor(lines[i].speaker)], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  }
  const pushIn = 1.08 + 0.06 * (frame / DATA.totalFrames);
  const titleO = interpolate(frame, [80, 108], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  const sp = CHARS[line.speaker as keyof typeof CHARS];
  const chipColor = line.speaker === 'lia' ? '#DB7093' : sp.aparencia.roupa;

  const castAt = (id: keyof typeof CHARS, height: number, delay: number, fromX: number, ph: number) => {
    const s = entrance(delay, fromX);
    const hop = -Math.sin(Math.min(1, Math.max(0, s)) * Math.PI) * 34;
    const amt = line.speaker === id
      ? smooth(localFrame / 8) * (1 - smooth((localFrame - (line.durFrames - 10)) / 10))
      : 1;
    return (
      <div style={{position: 'absolute', left: POS_X[id], bottom: 176, transform: `translateX(calc(-50% + ${(1 - s) * fromX}px)) translateY(${hop}px) rotate(${(1 - s) * -4}deg) scale(${0.92 + 0.08 * s})`, transformOrigin: '50% 100%'}}>
        <div style={{transform: `rotate(${sway(ph)}deg) scaleY(${breathe(ph)})`, transformOrigin: '50% 100%'}}>
          <SlicedCharacter name={`${id}-cn`} meta={METAS[id]} height={height} frame={frame} gesture={gestureFor(id)} gestureAmt={amt} talkAmp={talkFor(id)} />
        </div>
      </div>
    );
  };

  return (
    <AbsoluteFill style={{fontFamily, backgroundColor: '#7FA8D8', overflow: 'hidden'}}>
      <Audio src={staticFile('dialogo2-narration.wav')} />
      <div style={{position: 'absolute', inset: -40, transform: `scale(${pushIn}) translateX(${pan}px)`, transformOrigin: '50% 62%'}}>
        <svg viewBox="0 0 1920 1080" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
          <rect width={1920} height={1080} fill="#7FA8D8" />
          <ellipse cx={330} cy={800} rx={760} ry={170} fill="#6E9A72" />
          <ellipse cx={1500} cy={790} rx={820} ry={180} fill="#639068" />
          <circle cx={1700} cy={130} r={96} fill="#F5EBD0" opacity={0.25 + 0.05 * Math.sin(frame * 0.03)} />
          <circle cx={1700} cy={130} r={52} fill="#F5EBD0" />
          {clouds.map((c, i) => {
            const x = ((c.off + frame * c.spd) % 2300) - 200;
            return (
              <g key={i} transform={`translate(${x} ${c.y}) scale(${c.s})`} fill="#FFFFFF" opacity={0.88}>
                <ellipse cx={0} cy={0} rx={86} ry={30} /><ellipse cx={-54} cy={11} rx={58} ry={22} /><ellipse cx={58} cy={11} rx={64} ry={23} />
              </g>
            );
          })}
          <g transform={`rotate(${Math.sin(frame * 0.02) * 1.3} 130 800)`}>
            <path d="M114,800 Q126,690 132,600 Q140,690 152,800 Z" fill="#5A3A22" />
            <circle cx={92} cy={535} r={92} fill="#3E6B4B" />
            <circle cx={182} cy={528} r={98} fill="#4E7D5B" />
            <circle cx={136} cy={462} r={84} fill="#3E6B4B" />
          </g>
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
            <rect key={i} x={80 + i * 160} y={668} width={20} height={122} rx={8} fill="#6B4A2E" />
          ))}
          <rect x={40} y={700} width={1840} height={15} rx={7} fill="#7A5638" />
          <rect x={40} y={750} width={1840} height={15} rx={7} fill="#7A5638" />
          <rect y={790} width={1920} height={290} fill="#4E7D5B" />
          <rect y={960} width={1920} height={120} fill="#40634A" />
          {flowers.map((f, i) => (
            <circle key={i} cx={f.x} cy={f.y} r={6} fill={f.c} opacity={0.9} />
          ))}
        </svg>

        <div style={{position: 'absolute', left: dogX, bottom: 176 + dogHopY, transform: 'translateX(-50%)'}}>
          <SlicedDog name="bidu-cn" meta={biduMeta as unknown as CharMeta} height={285} frame={frame} excited={revealT > 0.25 || curIdx >= 3} headTilt={curIdx === 2 ? -7 : curIdx >= 4 ? 3 : 0} />
        </div>
        <svg viewBox="0 0 1920 1080" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
          <RoseBush />
        </svg>

        {castAt('beatriz', 640, 2, -150, 0)}
        {castAt('lia', 400, 12, 0, 2)}
        {castAt('ernesto', 610, 22, 150, 4)}
      </div>

      <div style={{position: 'absolute', top: 44, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: titleO}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.92)', color: '#FFFFFF', fontSize: 34, fontWeight: 900, letterSpacing: 2, padding: '12px 34px', borderRadius: 999}}>
          O BIDU SUMIU
        </div>
      </div>

      <div style={{position: 'absolute', bottom: 40, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
        <div style={{backgroundColor: chipColor, color: '#FFFFFF', fontSize: 26, fontWeight: 900, letterSpacing: 1.5, padding: '5px 22px', borderRadius: 999, textTransform: 'uppercase'}}>
          {sp.nome}
        </div>
        <div style={{backgroundColor: 'rgba(10,12,30,0.86)', borderRadius: 20, padding: '16px 30px', maxWidth: 1240, textAlign: 'center'}}>
          <div style={{fontSize: 41, fontWeight: 800, lineHeight: 1.25, color: '#FFFFFF'}}>
            {line.words.map((w, wi) => {
              const active = frameMs >= w.startMs && frameMs < w.endMs;
              const done = frameMs >= w.endMs;
              return (
                <span key={wi} style={{
                  display: 'inline-block', marginRight: 11,
                  color: active ? '#FFD23F' : done ? '#FFFFFF' : 'rgba(255,255,255,0.45)',
                  fontWeight: active ? 950 : 800,
                }}>
                  {w.t}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
