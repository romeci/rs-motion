import React from 'react';

/**
 * Personagem flat do rs-motion (elenco fixo) — construção ilustrada:
 * massas conectadas (cabelo atrás do tronco, ombro contínuo, manga como
 * trecho do braço), membros afunilados com juntas sobrepostas, mãos com
 * dedos, vestido/saia quando aplicável. FK 2 segmentos (ombro/cotovelo,
 * quadril/joelho), olhar, respiração, blink, expressões e boca falante.
 * Coerência obrigatória: sexo/idade/barba vêm do registro
 * (src/personagens.ts); cabelo longo NUNCA desce sobre o queixo.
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
  walking?: boolean;
  walkAmp?: number;
  lookX?: number;
  lookY?: number;
};

export const IDLE_POSE: CharacterPose = {
  armL: [-0.2, 0.1],
  armR: [0.2, 0.1],
  headTilt: 0,
  lean: 0,
  walkPhase: 0,
  mouth: 'smile',
  expr: 'happy',
};

/* ---- biblioteca de poses ---- */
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
  armL: [-1.5, 0.35],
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
  seed?: number;
  skin?: string;
  hairColor?: string;
  hair?: 'long' | 'short' | 'bun' | 'cap' | 'pigtails';
  beard?: boolean;
  dress?: boolean;
  lashes?: boolean;
  shirt: string;
  pants?: string;
  pose: CharacterPose;
  prop?: 'torch' | 'umbrella';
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
  dress = false,
  lashes = false,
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
  const aL = arm(-46, -214, pose.armL[0], pose.armL[1]);
  const aR = arm(46, -214, pose.armR[0], pose.armR[1]);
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
  const breathe = Math.sin(frame * 0.05 + seed * 2.1) * 1.6;
  const walkBob = -Math.abs(Math.sin(pose.walkPhase)) * 3.5 * amp;
  const legSkin = dress; // vestido: pernas de pele abaixo da saia

  const drawHand = (hx: number, hy: number, shade: boolean) => (
    <g opacity={shade ? 0.9 : 1}>
      <circle cx={hx} cy={hy} r={12} fill={skin} />
      <path d={`M${hx - 5},${hy + 4} L${hx - 5},${hy + 10} M${hx},${hy + 5} L${hx},${hy + 11} M${hx + 5},${hy + 4} L${hx + 5},${hy + 10}`} stroke="#D9A066" strokeWidth={1.8} strokeLinecap="round" fill="none" />
    </g>
  );

  const drawArm = (sx: number, sy: number, a: {ex: number; ey: number; hx: number; hy: number}, shade: boolean) => (
    <g opacity={shade ? 0.88 : 1}>
      {/* manga: trecho superior do braço, na cor da roupa */}
      <line x1={sx} y1={sy} x2={sx + (a.ex - sx) * 0.45} y2={sy + (a.ey - sy) * 0.45} stroke={shirt} strokeWidth={27} strokeLinecap="round" />
      <line x1={sx + (a.ex - sx) * 0.35} y1={sy + (a.ey - sy) * 0.35} x2={a.ex} y2={a.ey} stroke={skin} strokeWidth={21} strokeLinecap="round" />
      <circle cx={a.ex} cy={a.ey} r={11} fill={skin} />
      <line x1={a.ex} y1={a.ey} x2={a.hx} y2={a.hy} stroke={skin} strokeWidth={17} strokeLinecap="round" />
      {drawHand(a.hx, a.hy, shade)}
    </g>
  );

  const drawLeg = (hipX: number, l: {kx: number; ky: number; fx: number; fy: number}, shade: boolean) => (
    <g opacity={shade ? 0.85 : 1}>
      <line x1={hipX} y1={-118} x2={l.kx} y2={l.ky} stroke={pants} strokeWidth={24} strokeLinecap="round" />
      <line x1={l.kx} y1={l.ky} x2={l.fx} y2={l.fy} stroke={legSkin ? skin : pants} strokeWidth={19} strokeLinecap="round" />
      <circle cx={l.kx} cy={l.ky} r={12} fill={legSkin ? skin : pants} />
      <rect x={l.fx - 13} y={l.fy - 10} width={34} height={15} rx={7} fill="#14142E" />
      <rect x={l.fx - 13} y={l.fy + 1} width={34} height={5} rx={2.5} fill="#0C0C1E" />
    </g>
  );

  const hairCap = (
    <path d="M-37,-284 A37,35 0 0 1 37,-284 L33,-292 Q17,-306 0,-300 Q-17,-306 -33,-292 Z" fill={hairColor} />
  );

  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <ellipse cx={0} cy={7} rx={74} ry={12} fill="#000000" opacity={0.35} />
      {drawLeg(-16, legL, true)}
      {drawLeg(16, legR, false)}
      <g transform={`rotate(${pose.lean * 6} 0 -118) translate(0 ${breathe + walkBob})`}>
        {/* cabelo longo: massa ATRÁS do tronco (queixo sempre livre) */}
        {hair === 'long' ? (
          <path d="M-54,-250 C-57,-308 -29,-330 0,-330 C29,-330 57,-308 54,-250 C56,-208 52,-172 44,-144 C26,-160 -26,-160 -44,-144 C-52,-172 -56,-208 -54,-250 Z" fill={hairColor} />
        ) : null}
        {/* torso afunilado (ombros -> cintura) */}
        <path d="M-46,-234 C-34,-244 34,-244 46,-234 C49,-192 45,-152 40,-118 L-40,-118 C-45,-152 -49,-192 -46,-234 Z" fill={shirt} />
        <polygon points="-13,-238 13,-238 0,-216" fill={skin} />
        <rect x={-9} y={-254} width={18} height={24} fill="#E0AC82" />
        {/* saia do vestido sobre o quadril/coxas */}
        {dress ? (
          <path d="M-40,-130 L40,-130 L60,-26 C32,-14 -32,-14 -60,-26 Z" fill={shirt} />
        ) : (
          <rect x={-41} y={-126} width={82} height={16} rx={8} fill={pants} opacity={0.35} />
        )}
        {/* braço de trás por cima da lateral do tronco (sempre visível) */}
        {drawArm(-46, -214, aL, true)}
        {/* cabeça */}
        <g transform={`rotate(${pose.headTilt} 0 -252)`}>
          <circle cx={-36} cy={-270} r={9} fill={skin} stroke="#C98F5F" strokeWidth={2} />
          <circle cx={36} cy={-270} r={9} fill={skin} stroke="#C98F5F" strokeWidth={2} />
          <ellipse cx={0} cy={-272} rx={37} ry={35} fill={skin} stroke="#C98F5F" strokeWidth={2} />
          {beard ? <path d="M-33,-250 A36,36 0 0 0 33,-250 L27,-231 Q0,-219 -27,-231 Z" fill={hairColor} /> : null}
          {hair === 'long' ? (
            <>
              {hairCap}
              {[-42, -21, 0, 21, 42].map((fx) => (
                <circle key={fx} cx={fx} cy={-288} r={13} fill={hairColor} />
              ))}
            </>
          ) : hair === 'bun' ? (
            <>
              {hairCap}
              <circle cx={0} cy={-318} r={15} fill={hairColor} />
            </>
          ) : hair === 'pigtails' ? (
            <>
              {hairCap}
              <circle cx={-41} cy={-286} r={15} fill={hairColor} />
              <circle cx={41} cy={-286} r={15} fill={hairColor} />
              <circle cx={-33} cy={-280} r={4.5} fill="#F28BA8" />
              <circle cx={33} cy={-280} r={4.5} fill="#F28BA8" />
            </>
          ) : hair === 'cap' ? (
            <>
              <path d="M-38,-278 A38,32 0 0 1 38,-278 Z" fill={hairColor} />
              <ellipse cx={47} cy={-276} rx={25} ry={6} fill={hairColor} />
            </>
          ) : (
            hairCap
          )}
          <path d={`M-22,${-288 + browOff} Q-13,${-293 + browOff} -4,${-288 + browOff}`} stroke="#3A2A1A" strokeWidth={3.2} fill="none" strokeLinecap="round" />
          <path d={`M4,${-288 + browOff} Q13,${-293 + browOff} 22,${-288 + browOff}`} stroke="#3A2A1A" strokeWidth={3.2} fill="none" strokeLinecap="round" />
          <ellipse cx={-13} cy={-272} rx={8.5} ry={9.5 * blink} fill="#FFFFFF" />
          <ellipse cx={13} cy={-272} rx={8.5} ry={9.5 * blink} fill="#FFFFFF" />
          {blink > 0.5 ? (
            <>
              <circle cx={-13 + gx} cy={-272 + gy} r={4} fill="#1A1A22" />
              <circle cx={13 + gx} cy={-272 + gy} r={4} fill="#1A1A22" />
            </>
          ) : null}
          {lashes ? (
            <>
              <path d="M-21,-280 L-25,-284" stroke="#2A1A12" strokeWidth={2.2} strokeLinecap="round" />
              <path d="M21,-280 L25,-284" stroke="#2A1A12" strokeWidth={2.2} strokeLinecap="round" />
            </>
          ) : null}
          <path d="M2,-266 Q6,-260 0,-256" stroke="#B97F56" strokeWidth={2.5} fill="none" strokeLinecap="round" />
          <ellipse cx={-22} cy={-258} rx={7} ry={4} fill="#F2A49B" opacity={blushOp} />
          <ellipse cx={22} cy={-258} rx={7} ry={4} fill="#F2A49B" opacity={blushOp} />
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
        {drawArm(46, -214, aR, false)}
        {pose.fingerR ? (
          <line x1={aR.hx} y1={aR.hy} x2={aR.hx + dirR.x * 20} y2={aR.hy + dirR.y * 20} stroke={skin} strokeWidth={7} strokeLinecap="round" />
        ) : null}
        {prop === 'torch' ? (
          <>
            <line x1={aR.hx} y1={aR.hy} x2={aR.hx + dirR.x * 36} y2={aR.hy + dirR.y * 36} stroke="#5A3A22" strokeWidth={7} strokeLinecap="round" />
            <ellipse cx={aR.hx + dirR.x * 48} cy={aR.hy + dirR.y * 48} rx={11 * (1 + 0.15 * Math.sin(frame * 0.6))} ry={16 * (1 + 0.15 * Math.sin(frame * 0.6 + 1))} fill="#FFB347" />
            <ellipse cx={aR.hx + dirR.x * 48} cy={aR.hy + dirR.y * 48} rx={6} ry={9} fill="#FFE29A" />
          </>
        ) : prop === 'umbrella' ? (
          <>
            <line x1={aR.hx} y1={aR.hy} x2={aR.hx + dirR.x * 74} y2={aR.hy + dirR.y * 74} stroke="#2A2A3A" strokeWidth={5} strokeLinecap="round" />
            <path d={`M${aR.hx + dirR.x * 74 - 88},${aR.hy + dirR.y * 74 + 4} Q${aR.hx + dirR.x * 74},${aR.hy + dirR.y * 74 - 76} ${aR.hx + dirR.x * 74 + 88},${aR.hy + dirR.y * 74 + 4} Q${aR.hx + dirR.x * 74},${aR.hy + dirR.y * 74 - 12} ${aR.hx + dirR.x * 74 - 88},${aR.hy + dirR.y * 74 + 4} Z`} fill="#37415C" stroke="#232A45" strokeWidth={3} />
          </>
        ) : null}
      </g>
    </g>
  );
};
