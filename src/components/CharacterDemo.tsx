import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {Background, fontFamily} from './Template';
import {THEMES} from '../theme';
import {Character, CharacterPose, IDLE_POSE} from './Character';

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

function marinaPose(frame: number): {pose: CharacterPose; x: number} {
  const pose: CharacterPose = {...IDLE_POSE, armL: [...IDLE_POSE.armL], armR: [...IDLE_POSE.armR]};
  let x = 430;
  if (frame > 35 && frame <= 95) {
    // acenar + "falar"
    pose.armR = [2.65 + Math.sin(frame * 0.45) * 0.3, -0.5];
    pose.mouth = 'talk';
    pose.talkAmp = 0.4 + 0.6 * Math.abs(Math.sin(frame * 0.35));
    pose.headTilt = 4;
  } else if (frame > 95 && frame <= 150) {
    // apontar surpresa p/ o outro personagem
    pose.armR = [1.35, 0.05];
    pose.fingerR = true;
    pose.mouth = 'o';
    pose.expr = 'surprised';
    pose.headTilt = 6;
  } else if (frame > 150 && frame <= 210) {
    // caminhar até ele
    const t = smooth((frame - 150) / 60);
    x = 430 + 310 * t;
    const ph = (frame - 150) * 0.5;
    pose.walkPhase = ph;
    pose.armL = [Math.sin(ph) * 0.45 + 0.15, 0.15];
    pose.armR = [-Math.sin(ph) * 0.45 + 0.15, 0.15];
    pose.mouth = 'smile';
  } else if (frame > 210) {
    // abraço
    x = 740;
    pose.armR = [1.5, 0.35];
    pose.armL = [1.5, 0.35];
    pose.lean = 0.35;
    pose.headTilt = -6;
    pose.mouth = 'smile';
  }
  return {pose, x};
}

function ernestoPose(frame: number): CharacterPose {
  const pose: CharacterPose = {...IDLE_POSE, armL: [...IDLE_POSE.armL], armR: [...IDLE_POSE.armR]};
  if (frame > 55 && frame <= 95) {
    pose.armR = [2.65 + Math.sin(frame * 0.45 + 2) * 0.3, -0.5];
  } else if (frame > 95 && frame <= 210) {
    pose.mouth = 'flat';
    pose.expr = 'worried';
    pose.headTilt = -4;
  } else if (frame > 210) {
    pose.armR = [1.5, 0.35];
    pose.armL = [1.5, 0.35];
    pose.lean = 0.3;
    pose.headTilt = 6;
    pose.mouth = 'smile';
    pose.expr = 'happy';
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
          skin="#D9A066"
          hairColor="#4A2E1F"
          hair="long"
          shirt="#2F7FB8"
          pose={m.pose}
        />
        <Character
          x={1180}
          y={880}
          s={1.15}
          flip
          frame={frame}
          skin="#C98A5B"
          hairColor="#B8B4AC"
          hair="short"
          shirt="#8A5A2B"
          pose={e}
        />
        <text x={m.x} y={952} textAnchor="middle" fontFamily="Montserrat, sans-serif" fontWeight={800} fontSize={34} fill={theme.sub}>
          Marina
        </text>
        <text x={1180} y={952} textAnchor="middle" fontFamily="Montserrat, sans-serif" fontWeight={800} fontSize={34} fill={theme.sub}>
          Ernesto
        </text>
      </svg>
    </AbsoluteFill>
  );
};
