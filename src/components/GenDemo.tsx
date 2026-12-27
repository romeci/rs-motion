import React, {useMemo} from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {fontFamily} from './Template';
import {CharMeta, SlicedCharacter} from './SlicedCharacter';
import beatrizMeta from '../../public/chars/beatriz-gen/meta.json';
import ernestoMeta from '../../public/chars/ernesto-gen/meta.json';
import liaMeta from '../../public/chars/lia-gen/meta.json';
import biduMeta from '../../public/chars/bidu/meta.json';

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 15), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Demo do pipeline de modelo local: elenco Z-Image recortado/fatiado + animado. */
export const GenDemo: React.FC = () => {
  const frame = useCurrentFrame();
  const rnd = useMemo(() => mulberry32(71), []);
  const clouds = useMemo(() => Array.from({length: 5}, (_, i) => ({y: 70 + i * 52, off: rnd() * 2100, spd: 0.35 + rnd() * 0.35, s: 0.9 + rnd() * 0.8})), [rnd]);
  const flowers = useMemo(() => Array.from({length: 26}, () => ({x: rnd() * 1860 + 30, y: 810 + rnd() * 200, c: ['#FFD98A', '#F2A49B', '#FFFFFF'][Math.floor(rnd() * 3)]})), [rnd]);

  const talkAmp = Math.max(0, Math.sin(frame * 0.7) * Math.sin(frame * 0.23)) * 0.9 + 0.1;
  const womanGesture = frame < 140 ? 'wave' : 'idle';
  const girlGesture = frame < 120 ? 'call' : frame < 280 ? 'point' : 'idle';
  const elderGesture = frame >= 120 && frame < 300 ? 'talk' : 'idle';
  const titleO = interpolate(frame, [300, 335], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  const label = (text: string, color: string) => (
    <div style={{backgroundColor: color, color: '#FFF', fontSize: 25, fontWeight: 900, letterSpacing: 1.5, padding: '5px 20px', borderRadius: 999, textTransform: 'uppercase'}}>
      {text}
    </div>
  );

  return (
    <AbsoluteFill style={{fontFamily, backgroundColor: '#7FA8D8', overflow: 'hidden'}}>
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

      <div style={{position: 'absolute', top: 44, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: titleO}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.92)', color: '#FFFFFF', fontSize: 32, fontWeight: 900, letterSpacing: 2, padding: '12px 32px', borderRadius: 999}}>
          ELENCO GERADO NO MAC · Z-IMAGE LOCAL
        </div>
      </div>

      <div style={{position: 'absolute', left: 150, bottom: 150}}>
        <SlicedCharacter name="beatriz-gen" meta={beatrizMeta as unknown as CharMeta} height={560} frame={frame} gesture={womanGesture} talkAmp={frame < 140 ? 0.3 : talkAmp * 0.4} />
      </div>
      <div style={{position: 'absolute', left: 640, bottom: 150}}>
        <SlicedCharacter name="lia-gen" meta={liaMeta as unknown as CharMeta} height={430} frame={frame} gesture={girlGesture} talkAmp={frame >= 120 && frame < 280 ? talkAmp : 0.25} />
      </div>
      <div style={{position: 'absolute', left: 1080, bottom: 150}}>
        <SlicedCharacter name="ernesto-gen" meta={ernestoMeta as unknown as CharMeta} height={560} frame={frame} gesture={elderGesture} talkAmp={elderGesture === 'talk' ? talkAmp : 0.15} />
      </div>
      <div style={{position: 'absolute', left: 1560, bottom: 135}}>
        <SlicedCharacter name="bidu" meta={biduMeta as unknown as CharMeta} height={300} frame={frame} />
      </div>

      <div style={{position: 'absolute', left: 150, bottom: 108}}>{label('Beatriz · adulta', '#2E7D5B')}</div>
      <div style={{position: 'absolute', left: 700, bottom: 108}}>{label('Lia · criança', '#DB7093')}</div>
      <div style={{position: 'absolute', left: 1120, bottom: 108}}>{label('Ernesto · idoso', '#8A5A2B')}</div>
      <div style={{position: 'absolute', left: 1620, bottom: 108}}>{label('Bidu · cão', '#C08A5A')}</div>
    </AbsoluteFill>
  );
};
