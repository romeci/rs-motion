import React from 'react';

/**
 * Personagem flat com rig em código (sem GPU/IA):
 * braços com cotovelo (FK 2 segmentos), caminhada (pernas oscilando),
 * cabeça inclinável, blink, expressões (sobrancelha/boca) e boca falante
 * (amp = amplitude da voz). Poses são dados puros por frame — reusável
 * em qualquer cena (tableau, diálogos, abraços...).
 */
export type CharacterPose = {
  armL: [number, number];
  armR: [number, number];
  headTilt: number;
  lean: number;
  walkPhase: number;
  mouth: 'smile' | 'talk' | 'sad' | 'o' | 'flat';
  talkAmp?: number;
  expr?: 'happy' | 'worried' | 'surprised';
  fingerR?: boolean;
};

export const IDLE_POSE: CharacterPose = {
  armL: [0.18, 0.12],
  armR: [0.18, 0.12],
  headTilt: 0,
  lean: 0,
  walkPhase: 0,
  mouth: 'smile',
  expr: 'happy',
};

export const Character: React.FC<{
  x: number;
  y: number;
  s?: number;
  flip?: boolean;
  frame: number;
  skin?: string;
  hairColor?: string;
  hair?: 'long' | 'short' | 'bun' | 'cap';
  shirt: string;
  pants?: string;
  pose: CharacterPose;
}> = ({
  x,
  y,
  s = 1,
  flip = false,
  frame,
  skin = '#F2C49B',
  hairColor = '#3A2418',
  hair = 'short',
  shirt,
  pants = '#232A45',
  pose,
}) => {
  const blink = frame % 170 < 6 ? 0.12 : 1;
  const arm = (sx: number, sy: number, a1: number, a2: number) => {
    const ex = sx + Math.sin(a1) * 52;
    const ey = sy + Math.cos(a1) * 52;
    const hx = ex + Math.sin(a1 + a2) * 46;
    const hy = ey + Math.cos(a1 + a2) * 46;
    return {ex, ey, hx, hy};
  };
  const aL = arm(-40, -214, pose.armL[0], pose.armL[1]);
  const aR = arm(40, -214, pose.armR[0], pose.armR[1]);
  const stride = Math.sin(pose.walkPhase) * 24;
  const liftL = Math.max(0, Math.sin(pose.walkPhase)) * 16;
  const liftR = Math.max(0, Math.sin(pose.walkPhase + Math.PI)) * 16;
  const footL = {x: -20 + stride, y: -liftL};
  const footR = {x: 20 - stride, y: -liftR};
  const browOff = pose.expr === 'surprised' ? -6 : pose.expr === 'worried' ? -3 : 0;
  const talkAmp = pose.talkAmp ?? 0.5;
  const fingerDir = {x: Math.sin(pose.armR[0] + pose.armR[1]), y: Math.cos(pose.armR[0] + pose.armR[1])};

  const drawArm = (sx: number, sy: number, a: {ex: number; ey: number; hx: number; hy: number}, shade: boolean) => (
    <>
      <line x1={sx} y1={sy} x2={a.ex} y2={a.ey} stroke={shade ? shirt : shirt} strokeWidth={20} strokeLinecap="round" opacity={shade ? 0.82 : 1} />
      <line x1={a.ex} y1={a.ey} x2={a.hx} y2={a.hy} stroke={skin} strokeWidth={15} strokeLinecap="round" opacity={shade ? 0.88 : 1} />
      <circle cx={a.hx} cy={a.hy} r={12} fill={skin} opacity={shade ? 0.92 : 1} />
    </>
  );

  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx={0} cy={7} rx={74} ry={12} fill="#000000" opacity={0.35} />
      {/* pernas */}
      <line x1={-16} y1={-118} x2={footL.x} y2={footL.y - 6} stroke={pants} strokeWidth={21} strokeLinecap="round" />
      <line x1={16} y1={-118} x2={footR.x} y2={footR.y - 6} stroke={pants} strokeWidth={21} strokeLinecap="round" />
      <ellipse cx={footL.x + 4} cy={footL.y - 2} rx={22} ry={9} fill="#14142E" />
      <ellipse cx={footR.x + 4} cy={footR.y - 2} rx={22} ry={9} fill="#14142E" />
      <g transform={`rotate(${pose.lean * 6} 0 -118)`}>
        {/* braço de trás */}
        {drawArm(-40, -214, aL, true)}
        {/* torso */}
        <rect x={-48} y={-238} width={96} height={128} rx={26} fill={shirt} />
        <polygon points="-13,-238 13,-238 0,-216" fill={skin} />
        <rect x={-9} y={-254} width={18} height={24} fill="#E0AC82" />
        {/* cabeça */}
        <g transform={`rotate(${pose.headTilt} 0 -252)`}>
          {hair === 'long' ? <rect x={-41} y={-312} width={82} height={106} rx={36} fill={hairColor} /> : null}
          <circle cx={0} cy={-272} r={36} fill={skin} stroke="#C98F5F" strokeWidth={2} />
          <circle cx={-35} cy={-272} r={8} fill={skin} stroke="#C98F5F" strokeWidth={2} />
          <circle cx={35} cy={-272} r={8} fill={skin} stroke="#C98F5F" strokeWidth={2} />
          {hair === 'long' || hair === 'short' ? (
            <path d="M-36,-280 A36,36 0 0 1 36,-280 L31,-290 Q0,-308 -31,-290 Z" fill={hairColor} />
          ) : hair === 'bun' ? (
            <>
              <path d="M-36,-280 A36,36 0 0 1 36,-280 L31,-290 Q0,-308 -31,-290 Z" fill={hairColor} />
              <circle cx={0} cy={-316} r={15} fill={hairColor} />
            </>
          ) : (
            <>
              <path d="M-38,-274 A38,30 0 0 1 38,-274 Z" fill={hairColor} />
              <ellipse cx={46} cy={-272} rx={24} ry={6} fill={hairColor} />
            </>
          )}
          {/* sobrancelhas por expressão */}
          <path d={`M-22,${-286 + browOff} Q-13,${-291 + browOff} -4,${-286 + browOff}`} stroke="#3A2A1A" strokeWidth={3.5} fill="none" strokeLinecap="round" />
          <path d={`M4,${-286 + browOff} Q13,${-291 + browOff} 22,${-286 + browOff}`} stroke="#3A2A1A" strokeWidth={3.5} fill="none" strokeLinecap="round" />
          {/* olhos (blink) */}
          <ellipse cx={-13} cy={-272} rx={8} ry={9 * blink} fill="#FFFFFF" />
          <ellipse cx={13} cy={-272} rx={8} ry={9 * blink} fill="#FFFFFF" />
          {blink > 0.5 ? (
            <>
              <circle cx={-13} cy={-272} r={3.8} fill="#1A1A22" />
              <circle cx={13} cy={-272} r={3.8} fill="#1A1A22" />
            </>
          ) : null}
          <path d="M2,-266 Q6,-260 0,-256" stroke="#B97F56" strokeWidth={2.5} fill="none" strokeLinecap="round" />
          <ellipse cx={-22} cy={-258} rx={7} ry={4} fill="#F2A49B" opacity={0.55} />
          <ellipse cx={22} cy={-258} rx={7} ry={4} fill="#F2A49B" opacity={0.55} />
          {/* boca */}
          {pose.mouth === 'talk' ? (
            <>
              <ellipse cx={0} cy={-254} rx={8} ry={2 + talkAmp * 7} fill="#7A2420" />
              {talkAmp > 0.35 ? <ellipse cx={0} cy={-250 + talkAmp * 3} rx={5} ry={3} fill="#E5736B" /> : null}
            </>
          ) : pose.mouth === 'o' ? (
            <circle cx={0} cy={-254} r={6.5} fill="#7A2420" />
          ) : pose.mouth === 'sad' ? (
            <path d="M-10,-250 Q0,-258 10,-250" stroke="#7A3B2E" strokeWidth={3.5} fill="none" strokeLinecap="round" />
          ) : pose.mouth === 'flat' ? (
            <line x1={-8} y1={-254} x2={8} y2={-254} stroke="#7A3B2E" strokeWidth={3.5} strokeLinecap="round" />
          ) : (
            <path d="M-11,-256 Q0,-246 11,-256" stroke="#7A3B2E" strokeWidth={3.5} fill="none" strokeLinecap="round" />
          )}
        </g>
        {/* braço da frente */}
        {drawArm(40, -214, aR, false)}
        {pose.fingerR ? (
          <line x1={aR.hx} y1={aR.hy} x2={aR.hx + fingerDir.x * 20} y2={aR.hy + fingerDir.y * 20} stroke={skin} strokeWidth={7} strokeLinecap="round" />
        ) : null}
      </g>
    </g>
  );
};
