import React from 'react';
import {Img, staticFile} from 'remotion';

export type CharMeta = {
  whole?: boolean;
  dog?: boolean;
  v?: number;
  w: number;
  h: number;
  pivotL?: [number, number];
  pivotR?: [number, number];
  elbowL?: [number, number];
  elbowR?: [number, number];
  neck?: [number, number];
  tailPivot?: [number, number];
};

export type SliceGesture = 'idle' | 'wave' | 'point' | 'call' | 'talk';

const origin = (p: [number, number]) => `${p[0] * 100}% ${p[1] * 100}%`;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Braço em dois segmentos (FK aninhado): ombro gira o conjunto, cotovelo gira o antebraço. */
const Arm2Seg: React.FC<{name: string; side: 'L' | 'R'; pivot: [number, number]; elbow: [number, number]; upper: number; fore: number}> = ({name, side, pivot, elbow, upper, fore}) => (
  <div style={{position: 'absolute', inset: 0, transformOrigin: origin(pivot), transform: `rotate(${upper}deg)`}}>
    <Img src={staticFile(`chars/${name}/arm${side}.png`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
    <Img
      src={staticFile(`chars/${name}/fore${side}.png`)}
      style={{position: 'absolute', inset: 0, width: '100%', height: '100%', transformOrigin: origin(elbow), transform: `rotate(${fore}deg)`}}
    />
  </div>
);

/**
 * Personagem de modelo local fatiado (tools/gen_character.py):
 * v2 = braços em 2 segmentos (ombro + cotovelo), cabeça com bob de fala;
 * v1 = peça única por braço (fallback). gestureAmt = envelope do gesto
 * (0..1 sobe/desce nas bordas da fala p/ não ligar/desligar seco).
 */
export const SlicedCharacter: React.FC<{
  name: string;
  meta: CharMeta;
  height: number;
  frame: number;
  gesture?: SliceGesture;
  gestureAmt?: number;
  talkAmp?: number;
  flip?: boolean;
}> = ({name, meta, height, frame, gesture = 'idle', gestureAmt = 1, talkAmp = 0, flip = false}) => {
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
  const amt = Math.max(0, Math.min(1, gestureAmt));
  const swayU = Math.sin(frame * 0.09) * 3;
  // pose base (idle): braços levemente abertos
  let uL = 5 + swayU, fL = 6;
  let uR = -5 - swayU, fR = -6;
  if (gesture === 'wave') { uR = lerp(uR, -122, amt); fR = lerp(fR, -16 + Math.sin(frame * 0.42) * 24, amt); }
  if (gesture === 'point') { uR = lerp(uR, -82, amt); fR = lerp(fR, -6, amt); }
  if (gesture === 'call') { uR = lerp(uR, -64, amt); fR = lerp(fR, -112 + Math.sin(frame * 0.2) * 5, amt); }
  if (gesture === 'talk') { uR = lerp(uR, -16, amt); fR = lerp(fR, -12 - talkAmp * 24 + Math.sin(frame * 0.5) * 7 * talkAmp, amt); }
  const bobY = talkAmp * height * 0.012;
  const tilt = Math.sin(frame * 0.06) * 1.6 + talkAmp * Math.sin(frame * 0.5) * 1.8;
  const twoSeg = Boolean(meta.elbowL && meta.elbowR);
  return (
    <div style={{width, height, position: 'relative', transform: flip ? 'scaleX(-1)' : undefined}}>
      <Img src={staticFile(`chars/${name}/base.png`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
      {twoSeg ? (
        <>
          <Arm2Seg name={name} side="L" pivot={meta.pivotL!} elbow={meta.elbowL!} upper={uL} fore={fL} />
          <Arm2Seg name={name} side="R" pivot={meta.pivotR!} elbow={meta.elbowR!} upper={uR} fore={fR} />
        </>
      ) : (
        <>
          <Img src={staticFile(`chars/${name}/armL.png`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', transformOrigin: origin(meta.pivotL!), transform: `rotate(${uL + fL}deg)`}} />
          <Img src={staticFile(`chars/${name}/armR.png`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', transformOrigin: origin(meta.pivotR!), transform: `rotate(${uR + fR}deg)`}} />
        </>
      )}
      <Img
        src={staticFile(`chars/${name}/head.png`)}
        style={{position: 'absolute', inset: 0, width: '100%', height: '100%', transformOrigin: origin(meta.neck!), transform: `translateY(${bobY}px) rotate(${tilt}deg)`}}
      />
    </div>
  );
};

/** Cachorro fatiado: corpo base + rabo articulado (abanar) + cabeça (inclinar/bob). */
export const SlicedDog: React.FC<{
  name: string;
  meta: CharMeta;
  height: number;
  frame: number;
  excited?: boolean;
  headTilt?: number;
}> = ({name, meta, height, frame, excited = false, headTilt = 0}) => {
  const width = height * (meta.w / meta.h);
  const wag = Math.sin(frame * (excited ? 0.75 : 0.3)) * (excited ? 26 : 12);
  const bob = Math.sin(frame * 0.06) * height * 0.008;
  return (
    <div style={{width, height, position: 'relative'}}>
      <Img
        src={staticFile(`chars/${name}/tail.png`)}
        style={{position: 'absolute', inset: 0, width: '100%', height: '100%', transformOrigin: origin(meta.tailPivot ?? [0.74, 0.72]), transform: `rotate(${wag}deg)`}}
      />
      <Img src={staticFile(`chars/${name}/base.png`)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
      <Img
        src={staticFile(`chars/${name}/head.png`)}
        style={{position: 'absolute', inset: 0, width: '100%', height: '100%', transformOrigin: origin(meta.neck!), transform: `translateY(${bob}px) rotate(${headTilt + Math.sin(frame * 0.07) * 1.6}deg)`}}
      />
    </div>
  );
};
