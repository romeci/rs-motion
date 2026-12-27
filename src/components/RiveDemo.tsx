import React from 'react';
import {AbsoluteFill, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {RemotionRiveCanvas} from '@remotion/rive';
import {Background, fontFamily} from './Template';
import {THEMES} from '../theme';
import {RiveScene} from './RiveScene';

const SEGMENTS: {animation: string; label: string}[] = [
  {animation: 'idle', label: 'Bibo · idle — respirando, piscando, balançando'},
  {animation: 'wave', label: 'Bibo · wave — braço com cotovelo articulado'},
  {animation: 'talk', label: 'Bibo · talk — boca por amplitude da fala'},
];

/** Showcase do personagem PRÓPRIO em Rive (assets/rive-src/bibo; liberado p/ uso comercial).
 *  Requer public/rive/bibo.riv (gerado via `rive login` + `--publish=local` — ver docs/ASSETS.md).
 *  Props testFile/testAnim: still de inspeção de qualquer .riv por nome de animação. */
export const RiveDemo: React.FC<{themeName?: string; testFile?: string; testAnim?: string}> = ({themeName = 'dark', testFile, testAnim}) => {
  const theme = THEMES[themeName] ?? THEMES.dark;
  const frame = useCurrentFrame();
  if (testFile) {
    return (
      <AbsoluteFill style={{backgroundColor: '#14142E', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <RemotionRiveCanvas src={staticFile(testFile)} animation={testAnim} fit="contain" alignment="center" style={{width: 1200, height: 900}} />
      </AbsoluteFill>
    );
  }
  const seg = SEGMENTS[Math.min(SEGMENTS.length - 1, Math.floor(frame / 90))];
  return (
    <AbsoluteFill style={{fontFamily}}>
      <Background theme={theme} />
      <div style={{position: 'absolute', top: 52, left: 0, right: 0, textAlign: 'center'}}>
        <div style={{fontSize: 50, fontWeight: 900, color: theme.text, letterSpacing: -0.5}}>BIBO · PERSONAGEM RIVE PRÓPRIO</div>
        <div style={{fontSize: 30, fontWeight: 700, color: theme.sub, marginTop: 8}}>
          rig esquelético autorado em código (RML) — 100% nosso, uso liberado
        </div>
      </div>
      {SEGMENTS.map((s, i) => (
        <Sequence key={s.animation} from={i * 90} durationInFrames={90}>
          <div style={{position: 'absolute', top: 175, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
            <RiveScene file="bibo" animation={s.animation} height={560} />
            <div style={{fontSize: 32, fontWeight: 800, color: theme.sub, marginTop: 10}}>{s.label}</div>
          </div>
        </Sequence>
      ))}
      <div style={{position: 'absolute', bottom: 64, left: 0, right: 0, textAlign: 'center'}}>
        <div style={{fontSize: 26, fontWeight: 600, color: theme.sub, opacity: 0.8}}>{seg.label}</div>
      </div>
    </AbsoluteFill>
  );
};
