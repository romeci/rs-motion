import React from 'react';

/**
 * Personagem flat com rig em código (sem GPU/IA/cloud):
 * braços com cotovelo (FK 2 segmentos), caminhada (pernas com joelho FK +
 * balanço de braços), cabeça inclinável, olhar (pupilas), respiração,
 * blink, expressões (sobrancelha/boca/blush) e boca falante (amp = voz).
 * Adereços: tocha acesa e guarda-chuva na mão direita.
 * Poses são dados puros por frame — reusável em qualquer cena
 * (tableau, diálogos, abraços...). Biblioteca: wavePose/pointPose/
 * hugPose/talkPose/walkPose. Aparência vem do elenco fixo
 * (src/personagens.ts) p/ manter coerência entre episódios.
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
  /** true liga a caminhada (equivale a walkAmp=1) */
  walking?: boolean;
  /** 0..1 envelope da caminhada (rampas de entrada/saída) */
  walkAmp?: number;
  /** olhar: -1..1 (esquerda/direita no espaço local do personagem) */
  lookX?: number;
  /** olhar: -1..1 (cima/baixo) */
  lookY?: number;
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

/* ---- biblioteca de poses (parciais p/ compor sobre IDLE_POSE) ---- */
export const wavePose = (frame: number, phaseOff = 0): Partial<CharacterPose> => ({
  armR: [2.65 + Math.sin(frame * 0.45 + phaseOff) * 0.3, -0.5],
});
export const pointPose = (): Partial<CharacterPose> => ({
  armR: [1.35, 0.05],
  fingerR: true,
  mouth: 'o',
  expr: 'surprised',
});
export const hugPose = (): Partial<CharacterPose> => ({
  armL: [1.5, 0.35],
  armR: [1.5, 0.35],
  lean: 0.32,
  mouth: 'smile',
  expr: 'happy',
});
export const talkPose = (frame: number): Partial<CharacterPose> => ({
  mouth: 'talk',
  talkAmp: 0.4 + 0.6 * Math.abs(Math.sin(frame * 0.35)),
});
export const walkPose = (phase: number, amp = 1): Partial<CharacterPose> => ({
  walkPhase: phase,
  walkAmp: amp,
  armL: [Math.sin(phase) * 0.45 * amp + 0.15, 0.15],
  armR: [-Math.sin(phase) * 0.45 * amp + 0.15, 0.15],
  mouth: 'smile',
});

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

export const Character: React.FC<{
  x: number;
  y: number;
  s?: number;
  flip?: boolean;
  frame: number;
  /** fase da respiração/blink por personagem (0 padrão) */
  seed?: number;
  skin?: string;
  hairColor?: string;
  hair?: 'long' | 'short' | 'bun' | 'cap';
  /** barba: traço EXPLÍCITO (masculino) — nunca inferir de cabelo comprido */
  beard?: boolean;
  shirt: string;
  pants?: string;
  pose: CharacterPose;
  prop?: 'torch'|'umbrella';
}> = ({
  x,
  y,
  s = 1,
  flip = false,
  frame,
  seed = 0,
  skin = '#F2C49B',
  hairColor = '#3A2418',
  hair = 'short',
  beard = false,
  shirt,
  pants = '#232A45',
  pose,
  prop,
}) => {
  const blink = (frame + seed * 57) % 170 < 6 ? 0.12 : 1;
  const arm = (sx: number, sy: number, a1: number, a2: number) => {
    const ex = sx + Math.sin(a1) * 52;
    const ey = sy + Math.cos(a1) * 52;
    const hx = ex + Math.sin(a1 + a2) * 46;
    const hy = ey + Math.cos(a1 + a2) * 46;
    return {ex, ey, hx, hy};
  };
  const aL = arm(-40, -214, pose.armL[0], pose.armL[1]);
  const aR = arm(40, -214, pose.armR[0], pose.armR[1]);
  /* pernas com joelho (FK): coxa 58 + canela 56; amp=0 → retas */
  const amp = clamp01(pose.walkAmp ?? (pose.walking ? 1 : 0));
  const leg = (hipX: number, phase: number) => {
    const a = Math.sin(phase) * 0.55 * amp;
    const b = (Math.max(0, -Math.sin(phase + 0.7)) * 0.85 + 0.05) * amp;
    const kx = hipX + Math.sin(a) * 58;
    const ky = -118 + Math.cos(a) * 58;
    return {kx, ky, fx: kx + Math.sin(a - b) * 56, fy: ky + Math.cos(a - b) * 56};
  };
  const legL = leg(-16, pose.walkPhase);
  const legR = leg(16, pose.walkPhase + Math.PI);
  const browOff = pose.expr === 'surprised' ? -6 : pose.expr === 'worried' ? -3 : 0;
  const blushOp = pose.expr === 'worried' ? 0.35 : pose.expr === 'surprised' ? 0.22 : 0.55;
  const talkAmp = pose.talkAmp ?? 0.5;
  const gx = Math.max(-1, Math.min(1, pose.lookX ?? 0)) * 3.4;
  const gy = Math.max(-1, Math.min(1, pose.lookY ?? 0)) * 2.4;
  const dirR = {x: Math.sin(pose.armR[0] + pose.armR[1]), y: Math.cos(pose.armR[0] + pose.armR[1])};
  /* respiração + balanço vertical da caminhada */
  const breathe = Math.sin(frame * 0.05 + seed * 2.1) * 1.6;
  const walkBob = -Math.abs(Math.sin(pose.walkPhase)) * 3.5 * amp;

  const drawArm = (sx: number, sy: number, a: {ex: number; ey: number; hx: number; hy: number}, shade: boolean) => (
    <>
      <line x1={sx} y1={sy} x2={a.ex} y2={a.ey} stroke={shirt} strokeWidth={20} strokeLinecap="round" opacity={shade ? 0.82 : 1} />
      <line x1={a.ex} y1={a.ey} x2={a.hx} y2={a.hy} stroke={skin} strokeWidth={15} strokeLinecap="round" opacity={shade ? 0.88 : 1} />
      <circle cx={a.hx} cy={a.hy} r={12} fill={skin} opacity={shade ? 0.92 : 1} />
    </>
  );

  const drawLeg = (hipX: number, l: {kx: number; ky: number; fx: number; fy: number}, shade: boolean) => (
    <>
      <line x1={hipX} y1={-118} x2={l.kx} y2={l.ky} stroke={pants} strokeWidth={22} strokeLinecap="round" opacity={shade ? 0.85 : 1} />
      <line x1={l.kx} y1={l.ky} x2={l.fx} y2={l.fy} stroke={pants} strokeWidth={17} strokeLinecap="round" opacity={shade ? 0.9 : 1} />
      <ellipse cx={l.fx + 6} cy={l.fy - 1} rx={22} ry={9} fill="#14142E" />
    </>
  );

  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx={0} cy={7} rx={74} ry={12} fill="#000000" opacity={0.35} />
      {/* pernas (atrás = esquerda) */}
      {drawLeg(-16, legL, true)}
      {drawLeg(16, legR, false)}
      <g transform={`rotate(${pose.lean * 6} 0 -118) translate(0 ${breathe + walkBob})`}>
        {/* braço de trás */}
        {drawArm(-40, -214, aL, true)}
        {/* torso */}
        <rect x={-48} y={-238} width={96} height={128} rx={26} fill={shirt} />
        <polygon points="-13,-238 13,-238 0,-216" fill={skin} />
        <rect x={-9} y={-254} width={18} height={24} fill="#E0AC82" />
        {/* cabeça */}
        <g transform={`rotate(${pose.headTilt} 0 -252)`}>
          {/* cabelo longo: massa ATRÁS termina acima do queixo (nunca cobre a
              mandíbula — senão lê-se como barba); mechas laterais à frente. */}
          {hair === 'long' ? <rect x={-44} y={-308} width={88} height={64} rx={30} fill={hairColor} /> : null}
          <circle cx={0} cy={-272} r={36} fill={skin} stroke="#C98F5F" strokeWidth={2} />
          <circle cx={-35} cy={-272} r={8} fill={skin} stroke="#C98F5F" strokeWidth={2} />
          <circle cx={35} cy={-272} r={8} fill={skin} stroke="#C98F5F" strokeWidth={2} />
          {beard ? <path d="M-33,-250 A36,36 0 0 0 33,-250 L27,-231 Q0,-219 -27,-231 Z" fill={hairColor} /> : null}
          {hair === 'long' ? (
            <>
              <rect x={-61} y={-266} width={22} height={132} rx={11} fill={hairColor} />
              <rect x={39} y={-266} width={22} height={132} rx={11} fill={hairColor} />
            </>
          ) : null}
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
          {/* olhos (blink + olhar) */}
          <ellipse cx={-13} cy={-272} rx={8} ry={9 * blink} fill="#FFFFFF" />
          <ellipse cx={13} cy={-272} rx={8} ry={9 * blink} fill="#FFFFFF" />
          {blink > 0.5 ? (
            <>
              <circle cx={-13 + gx} cy={-272 + gy} r={3.8} fill="#1A1A22" />
              <circle cx={13 + gx} cy={-272 + gy} r={3.8} fill="#1A1A22" />
            </>
          ) : null}
          <path d="M2,-266 Q6,-260 0,-256" stroke="#B97F56" strokeWidth={2.5} fill="none" strokeLinecap="round" />
          <ellipse cx={-22} cy={-258} rx={7} ry={4} fill="#F2A49B" opacity={blushOp} />
          <ellipse cx={22} cy={-258} rx={7} ry={4} fill="#F2A49B" opacity={blushOp} />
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
          <line x1={aR.hx} y1={aR.hy} x2={aR.hx + dirR.x * 20} y2={aR.hy + dirR.y * 20} stroke={skin} strokeWidth={7} strokeLinecap="round" />
        ) : null}
        {/* adereço na mão direita */}
        {prop === 'torch' ? (
          <>
            <line x1={aR.hx} y1={aR.hy} x2={aR.hx + dirR.x * 36} y2={aR.hy + dirR.y * 36} stroke="#5A3A22" strokeWidth={7} strokeLinecap="round" />
            <ellipse
              cx={aR.hx + dirR.x * 48}
              cy={aR.hy + dirR.y * 48}
              rx={11 * (1 + 0.15 * Math.sin(frame * 0.6))}
              ry={16 * (1 + 0.15 * Math.sin(frame * 0.6 + 1))}
              fill="#FFB347"
            />
            <ellipse cx={aR.hx + dirR.x * 48} cy={aR.hy + dirR.y * 48} rx={6} ry={9} fill="#FFE29A" />
          </>
        ) : prop === 'umbrella' ? (
          <>
            <line x1={aR.hx} y1={aR.hy} x2={aR.hx + dirR.x * 74} y2={aR.hy + dirR.y * 74} stroke="#2A2A3A" strokeWidth={5} strokeLinecap="round" />
            <path
              d={`M${aR.hx + dirR.x * 74 - 88},${aR.hy + dirR.y * 74 + 4} Q${aR.hx + dirR.x * 74},${aR.hy + dirR.y * 74 - 76} ${aR.hx + dirR.x * 74 + 88},${aR.hy + dirR.y * 74 + 4} Q${aR.hx + dirR.x * 74},${aR.hy + dirR.y * 74 - 12} ${aR.hx + dirR.x * 74 - 88},${aR.hy + dirR.y * 74 + 4} Z`}
              fill="#37415C"
              stroke="#232A45"
              strokeWidth={3}
            />
          </>
        ) : null}
      </g>
    </g>
  );
};
