import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Background, fontFamily} from './Template';
import {THEMES} from '../theme';
import {Character, CharacterPose, IDLE_POSE, hugPose, pointPose, talkPose, walkPose, wavePose} from './Character';
import {getPersonagem} from '../personagens';

const MARINA = getPersonagem('marina')!;
const ERNESTO = getPersonagem('ernesto')!;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

function marinaPose(frame: number): {pose: CharacterPose; x: number} {
  const pose: CharacterPose = {...IDLE_POSE, armL: [...IDLE_POSE.armL], armR: [...IDLE_POSE.armR], lookX: 0.6};
  let x = 430;
  if (frame > 35 && frame <= 95) {
    // acenar + "falar" olhando p/ ele
    Object.assign(pose, wavePose(frame), talkPose(frame));
    pose.lookX = 0.9;
    pose.headTilt = 4;
  } else if (frame > 95 && frame <= 150) {
    // apontar surpresa p/ o outro personagem
    Object.assign(pose, pointPose());
    pose.lookX = 1;
    pose.headTilt = 6;
  } else if (frame > 150 && frame <= 210) {
    // caminhar até ele (joelhos FK; amp sobe/desce nas pontas)
    const t = smooth((frame - 150) / 60);
    x = 430 + 310 * t;
    const amp = smooth((frame - 150) / 12) * (1 - smooth((frame - 196) / 14));
    Object.assign(pose, walkPose((frame - 150) * 0.5, amp));
    pose.lookX = 0.5;
  } else if (frame > 210) {
    // abraço
    x = 740;
    Object.assign(pose, hugPose());
    pose.headTilt = -6;
    pose.lookX = 0.8;
  }
  return {pose, x};
}

function ernestoPose(frame: number): CharacterPose {
  const pose: CharacterPose = {...IDLE_POSE, armL: [...IDLE_POSE.armL], armR: [...IDLE_POSE.armR], lookX: 0.9};
  if (frame > 55 && frame <= 95) {
    Object.assign(pose, wavePose(frame, 2));
  } else if (frame > 95 && frame <= 210) {
    pose.mouth = 'flat';
    pose.expr = 'worried';
    pose.headTilt = -4;
  } else if (frame > 210) {
    Object.assign(pose, hugPose());
    pose.lean = 0.3;
    pose.headTilt = 6;
  }
  return pose;
}

/** Demo do rig (composição CharacterDemo, 8s): acenar, apontar, caminhar, abraçar. */
export const CharacterDemo: React.FC<{themeName?: string}> = ({themeName = 'dark'}) => {
  const theme = THEMES[themeName] ?? THEMES.dark;
  const frame = useCurrentFrame();
  const m = marinaPose(frame);
  const e = ernestoPose(frame);
  return (
    <AbsoluteFill style={{fontFamily}}>
      <Background theme={theme} />
      <div style={{position: 'absolute', top: 64, left: 0, right: 0, textAlign: 'center'}}>
        <div style={{fontSize: 54, fontWeight: 900, color: theme.text, letterSpacing: -0.5}}>
          RIG DE PERSONAGEM
        </div>
        <div style={{fontSize: 32, fontWeight: 700, color: theme.sub, marginTop: 10}}>
          acenar · apontar · caminhar · abraçar — tudo em código, sem GPU
        </div>
      </div>
      <svg viewBox="0 0 1920 1080" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
        <rect x={0} y={876} width={1920} height={204} fill="#0D1226" opacity={0.65} />
        <line x1={60} y1={880} x2={1860} y2={880} stroke="#3A2C52" strokeWidth={4} />
        <Character
          x={m.x}
          y={880}
          s={1.15}
          frame={frame}
          seed={1}
          skin={MARINA.aparencia.pele}
          hairColor={MARINA.aparencia.cabelo}
          hair={MARINA.aparencia.estiloCabelo}
          shirt={MARINA.aparencia.roupa}
          pants={MARINA.aparencia.calca}
          pose={m.pose}
        />
        <Character
          x={1180}
          y={880}
          s={1.15}
          flip
          frame={frame}
          seed={2}
          skin={ERNESTO.aparencia.pele}
          hairColor={ERNESTO.aparencia.cabelo}
          hair={ERNESTO.aparencia.estiloCabelo}
          shirt={ERNESTO.aparencia.roupa}
          pants={ERNESTO.aparencia.calca}
          pose={e}
        />
        <text x={m.x} y={952} textAnchor="middle" fontFamily="Montserrat, sans-serif" fontWeight={800} fontSize={34} fill={theme.sub}>
          {MARINA.nome}
        </text>
        <text x={1180} y={952} textAnchor="middle" fontFamily="Montserrat, sans-serif" fontWeight={800} fontSize={34} fill={theme.sub}>
          {ERNESTO.nome}
        </text>
      </svg>
    </AbsoluteFill>
  );
};
