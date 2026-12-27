import React from 'react';
import {Img, staticFile} from 'remotion';

export type CharMeta = {
  whole: boolean;
  w: number;
  h: number;
  pivotL?: [number, number];
  pivotR?: [number, number];
  neck?: [number, number];
};

export type SliceGesture = 'idle' | 'wave' | 'point' | 'call' | 'talk';

/**
 * Personagem gerado por modelo local (tools/gen_character.py): fatias
 * base/braço/cabeça com pivôs reais, animadas por frame no Remotion.
 * Boca é a da imagem gerada — "falar" = bob da cabeça pela amplitude.
 */
export const SlicedCharacter: React.FC<{
  name: string;
  meta: CharMeta;
  height: number;
  frame: number;
  gesture?: SliceGesture;
  talkAmp?: number;
  flip?: boolean;
}> = ({name, meta, height, frame, gesture = 'idle', talkAmp = 0, flip = false}) => {
  const width = height * (meta.w / meta.h);
  if (meta.whole) {
    const lively = gesture !== 'idle';
    const hop = Math.abs(Math.sin(frame * (lively ? 0.3 : 0.16))) * height * (lively ? 0.045 : 0.02);
    return (
      <div style={{width, height, transform: `translateY(${-hop}px) rotate(${Math.sin(frame * (lively ? 0.3 : 0.16)) * (lively ? 3.5 : 2)}deg)`}}>
        <Img src={staticFile(`chars/${name}/whole.png`)} style={{width: '100%', height: '100%'}} />
      </div>
    );
  }
  const sway = Math.sin(frame * 0.09) * 3;
  let aL = 4 + sway;
  let aR = -4 - sway;
  if (gesture === 'wave') aR = -138 + Math.sin(frame * 0.32) * 17;
  if (gesture === 'point') aR = -82;
  if (gesture === 'call') aR = -108 + Math.sin(frame * 0.2) * 5;
  if (gesture === 'talk') aR = -14 + Math.sin(frame * 0.24) * 6;
  const bobY = talkAmp * height * 0.012;
  const tilt = Math.sin(frame * 0.07) * 2 + talkAmp * Math.sin(frame * 0.5) * 1.5;
  const origin = (p: [number, number]) => `${p[0] * 100}% ${p[1] * 100}%`;
  return (
    <div style={{width, height, position: 'relative', transform: flip ? 'scaleX(-1)' : undefined}}>
      <Img src={staticFile(`chars/${name}/base.png`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
      <Img
        src={staticFile(`chars/${name}/armL.png`)}
        style={{position: 'absolute', inset: 0, width: '100%', height: '100%', transformOrigin: origin(meta.pivotL!), transform: `rotate(${aL}deg)`}}
      />
      <Img
        src={staticFile(`chars/${name}/armR.png`)}
        style={{position: 'absolute', inset: 0, width: '100%', height: '100%', transformOrigin: origin(meta.pivotR!), transform: `rotate(${aR}deg)`}}
      />
      <Img
        src={staticFile(`chars/${name}/head.png`)}
        style={{position: 'absolute', inset: 0, width: '100%', height: '100%', transformOrigin: origin(meta.neck!), transform: `translateY(${bobY}px) rotate(${tilt}deg)`}}
      />
    </div>
  );
};
