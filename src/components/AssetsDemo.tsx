import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {Background, fontFamily} from './Template';
import {THEMES} from '../theme';
import {TableauVisual} from './Tableau';
import {LottieScene} from './LottieScene';

/** Mostra as camadas locais novas (15s): jardim → cidade à noite → Lottie. */
export const AssetsDemo: React.FC<{themeName?: string}> = ({themeName = 'dark'}) => {
  const theme = THEMES[themeName] ?? THEMES.dark;
  return (
    <AbsoluteFill style={{fontFamily}}>
      <Background theme={theme} />
      <div style={{position: 'absolute', top: 56, left: 0, right: 0, textAlign: 'center'}}>
        <div style={{fontSize: 50, fontWeight: 900, color: theme.text, letterSpacing: -0.5}}>ASSETS LOCAIS</div>
        <div style={{fontSize: 30, fontWeight: 700, color: theme.sub, marginTop: 8}}>
          jardim · cidade à noite · Lottie — personagens fixos do elenco
        </div>
      </div>
      <div style={{position: 'absolute', top: 205, left: 210, width: 1500, height: 640}}>
        <Sequence durationInFrames={150}>
          <TableauVisual
            scene={{env: 'garden', figures: [{name: 'Marina', color: '#2F7FB8'}, {name: 'Tomé', color: '#2E7D5B'}], durFrames: 150}}
            theme={theme}
          />
        </Sequence>
        <Sequence from={150} durationInFrames={150}>
          <TableauVisual
            scene={{env: 'city-night', figures: [{name: 'Marina', color: '#2F7FB8'}, {name: 'Ernesto', color: '#8A5A2B'}], durFrames: 150}}
            theme={theme}
          />
        </Sequence>
        <Sequence from={300} durationInFrames={150}>
          <div style={{display: 'flex', justifyContent: 'center'}}>
            <div style={{width: 640}}>
              <LottieScene name="salto" height={430} />
            </div>
          </div>
        </Sequence>
      </div>
    </AbsoluteFill>
  );
};
