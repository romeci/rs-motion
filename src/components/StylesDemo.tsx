import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {fontFamily} from './Template';
import {CharMeta, SlicedCharacter, SliceGesture} from './SlicedCharacter';
import cnMeta from '../../public/chars/cn-gen/meta.json';
import animeMeta from '../../public/chars/anime-gen/meta.json';
import comicMeta from '../../public/chars/comic-gen/meta.json';
import stylesData from '../data/styles.json';

type DWord = {t: string; startMs: number; endMs: number};
type DLine = {focus: string; text: string; startFrame: number; durFrames: number; audSec: number; words: DWord[]; amps: number[]};
const DATA = stylesData as unknown as {totalSec: number; totalFrames: number; lines: DLine[]};

/** Mesma heroína em 3 estilos (prompt local) COM narração, gestos por fala e entradas fluidas. */
export const StylesDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rnd = useMemo(() => {
    let seed = 7;
    return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 15), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }, []);
  const petals = useMemo(() => Array.from({length: 26}, () => ({x: 660 + rnd() * 580, y: rnd() * 700, r: 5 + rnd() * 6, ph: rnd() * 6.28})), [rnd]);
  const dots = useMemo(() => Array.from({length: 90}, () => ({x: 1300 + rnd() * 600, y: rnd() * 780, r: 4 + rnd() * 5})), [rnd]);

  const lines = DATA.lines;
  const curIdx = Math.max(0, lines.findIndex((l) => frame >= l.startFrame && frame < l.startFrame + l.durFrames));
  const line = lines[curIdx];
  const localFrame = frame - line.startFrame;
  const frameMs = (localFrame / fps) * 1000;
  const ampOf = (l: DLine) => l.amps[Math.min(Math.max(0, frame - l.startFrame), l.amps.length - 1)] ?? 0;

  const gestureFor = (who: string): SliceGesture => {
    if (line.focus === who) return who === 'anime' ? 'call' : who === 'comic' ? 'point' : 'wave';
    if (line.focus === 'all') return 'wave';
    return 'idle';
  };
  const talkFor = (who: string) => (line.focus === who || line.focus === 'all' ? ampOf(line) * 0.8 : 0.12);

  const entrance = (delay: number, fromX: number) => {
    const s = spring({frame: frame - delay, fps, config: {damping: 13, stiffness: 75}});
    return `translateX(calc(-50% + ${(1 - s) * fromX}px)) rotate(${(1 - s) * -5}deg) scale(${0.92 + 0.08 * s})`;
  };
  const titleO = interpolate(frame, [80, 108], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  const label = (text: string, color: string, x: number) => (
    <div style={{position: 'absolute', left: x, bottom: 210, transform: 'translateX(-50%)'}}>
      <div style={{backgroundColor: color, color: '#FFF', fontSize: 27, fontWeight: 900, letterSpacing: 2, padding: '6px 22px', borderRadius: 999}}>{text}</div>
    </div>
  );

  const breathe = (ph: number) => 1 + Math.sin(frame * 0.045 + ph) * 0.007;
  const sway = (ph: number) => Math.sin(frame * 0.04 + ph) * 1.1;

  return (
    <AbsoluteFill style={{fontFamily, overflow: 'hidden'}}>
      <Audio src={staticFile('styles-narration.wav')} />
      <div style={{position: 'absolute', inset: 0, display: 'flex'}}>
        <div style={{flex: 1, backgroundColor: '#7EC8E3', position: 'relative', overflow: 'hidden'}}>
          <svg viewBox="0 0 640 1080" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
            <circle cx={520} cy={140} r={70} fill="#F5EBD0" opacity={0.3 + 0.05 * Math.sin(frame * 0.03)} />
            <circle cx={520} cy={140} r={38} fill="#F5EBD0" />
            <g transform={`translate(${((frame * 0.5) % 760) - 120} 180)`} fill="#FFFFFF" opacity={0.9}><ellipse rx={80} ry={26} /><ellipse cx={-46} cy={10} rx={52} ry={18} /><ellipse cx={52} cy={10} rx={56} ry={19} /></g>
          </svg>
        </div>
        <div style={{flex: 1, backgroundColor: '#F8BBD0', position: 'relative', overflow: 'hidden'}}>
          <svg viewBox="0 0 640 1080" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
            {petals.map((p, i) => (
              <ellipse key={i} cx={p.x - 660 + Math.sin(frame * 0.03 + p.ph) * 14} cy={(p.y + frame * 0.7 + p.ph * 40) % 820} rx={p.r * 1.6} ry={p.r} fill="#FFFFFF" opacity={0.75} transform={`rotate(${frame * 0.4 + p.ph * 40} ${p.x - 660} ${p.y})`} />
            ))}
          </svg>
        </div>
        <div style={{flex: 1, backgroundColor: '#FFD23F', position: 'relative', overflow: 'hidden'}}>
          <svg viewBox="0 0 640 1080" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
            {dots.map((d, i) => (
              <circle key={i} cx={d.x - 1280} cy={d.y} r={d.r} fill="#E8A317" opacity={0.55} />
            ))}
          </svg>
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, height: 180, backgroundColor: '#4E7D5B'}} />
      <div style={{position: 'absolute', left: 0, right: 0, bottom: 168, height: 12, backgroundColor: '#3E6B4A'}} />

      <div style={{position: 'absolute', left: 330, bottom: 176, transform: entrance(4, -170), transformOrigin: '50% 100%'}}>
        <div style={{transform: `rotate(${sway(0)}deg) scaleY(${breathe(0)})`, transformOrigin: '50% 100%'}}>
          <SlicedCharacter name="cn-gen" meta={cnMeta as unknown as CharMeta} height={540} frame={frame} gesture={gestureFor('cn')} talkAmp={talkFor('cn')} />
        </div>
      </div>
      <div style={{position: 'absolute', left: 960, bottom: 176, transform: entrance(16, 0), transformOrigin: '50% 100%'}}>
        <div style={{transform: `rotate(${sway(2)}deg) scaleY(${breathe(2)})`, transformOrigin: '50% 100%'}}>
          <SlicedCharacter name="anime-gen" meta={animeMeta as unknown as CharMeta} height={580} frame={frame} gesture={gestureFor('anime')} talkAmp={talkFor('anime')} />
        </div>
      </div>
      <div style={{position: 'absolute', left: 1590, bottom: 176, transform: entrance(28, 170), transformOrigin: '50% 100%'}}>
        <div style={{transform: `rotate(${sway(4)}deg) scaleY(${breathe(4)})`, transformOrigin: '50% 100%'}}>
          <SlicedCharacter name="comic-gen" meta={comicMeta as unknown as CharMeta} height={580} frame={frame} gesture={gestureFor('comic')} talkAmp={talkFor('comic')} />
        </div>
      </div>

      {label('CARTOON', '#1F6FB2', 330)}
      {label('ANIME', '#DB7093', 960)}
      {label('QUADRINHOS', '#C0392B', 1590)}

      <div style={{position: 'absolute', top: 44, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: titleO}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.92)', color: '#FFFFFF', fontSize: 32, fontWeight: 900, letterSpacing: 2, padding: '12px 32px', borderRadius: 999}}>
          UMA HEROÍNA · TRÊS ESTILOS · MESMO PROMPT-BASE LOCAL
        </div>
      </div>

      <div style={{position: 'absolute', bottom: 36, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
        <div style={{backgroundColor: '#6C4AB0', color: '#FFFFFF', fontSize: 24, fontWeight: 900, letterSpacing: 1.5, padding: '5px 22px', borderRadius: 999, textTransform: 'uppercase'}}>
          Narração
        </div>
        <div style={{backgroundColor: 'rgba(10,12,30,0.86)', borderRadius: 20, padding: '15px 30px', maxWidth: 1240, textAlign: 'center'}}>
          <div style={{fontSize: 40, fontWeight: 800, lineHeight: 1.25, color: '#FFFFFF'}}>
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
