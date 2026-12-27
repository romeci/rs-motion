import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Character, CharacterPose, IDLE_POSE, wavePose} from './Character';
import {fontFamily} from './Template';
import {getPersonagem} from '../personagens';
export type DialogoProps = {lines?: DLine[]; totalFrames?: number; audioFile?: string};
export const dialogoMetadata = ({props}: {props: DialogoProps}) => ({durationInFrames: props.totalFrames || 600});

type DWord = {t: string; startMs: number; endMs: number};
type DLine = {speaker: string; text: string; startFrame: number; durFrames: number; audSec: number; words: DWord[]; amps: number[]};


const MARINA = getPersonagem('marina')!;
const ERNESTO = getPersonagem('ernesto')!;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 15), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Jardim animado (fundo): sol, nuvens à deriva, colinas, cerca, árvore balançando, pássaros, grama. */
const GardenBackdrop: React.FC<{frame: number}> = ({frame}) => {
  const rnd = useMemo(() => mulberry32(71), []);
  const clouds = useMemo(() => Array.from({length: 5}, (_, i) => ({y: 70 + i * 52, off: rnd() * 2100, spd: 0.35 + rnd() * 0.35, s: 0.9 + rnd() * 0.8})), [rnd]);
  const tufts = useMemo(() => Array.from({length: 22}, (_, i) => ({x: 50 + i * 88 + (rnd() - 0.5) * 34, ph: rnd() * 6.28})), [rnd]);
  const flowers = useMemo(
    () => Array.from({length: 26}, () => ({x: rnd() * 1860 + 30, y: 800 + rnd() * 210, c: ['#FFD98A', '#F2A49B', '#FFFFFF'][Math.floor(rnd() * 3)]})),
    [rnd]
  );
  const birds = useMemo(() => Array.from({length: 3}, (_, i) => ({y: 120 + i * 46, off: rnd() * 2100, spd: 0.6 + rnd() * 0.3})), [rnd]);
  return (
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
      {birds.map((b, i) => {
        const x = ((b.off + frame * b.spd) % 2100) - 80;
        return <path key={i} d="M0,0 Q13,-12 26,0 Q39,-12 52,0" transform={`translate(${x} ${b.y})`} stroke="#2E4A66" strokeWidth={4} fill="none" opacity={0.7} strokeLinecap="round" />;
      })}
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
        <rect key={i} x={80 + i * 160} y={668} width={20} height={122} rx={8} fill="#6B4A2E" />
      ))}
      <rect x={40} y={700} width={1840} height={15} rx={7} fill="#7A5638" />
      <rect x={40} y={750} width={1840} height={15} rx={7} fill="#7A5638" />
      <g transform={`rotate(${Math.sin(frame * 0.02) * 1.3} 1640 800)`}>
        <path d="M1616,800 Q1632,680 1640,590 Q1650,680 1666,800 Z" fill="#5A3A22" />
        <circle cx={1560} cy={520} r={104} fill="#3E6B4B" />
        <circle cx={1720} cy={515} r={112} fill="#4E7D5B" />
        <circle cx={1642} cy={440} r={96} fill="#3E6B4B" />
      </g>
      <rect y={790} width={1920} height={290} fill="#4E7D5B" />
      <rect y={960} width={1920} height={120} fill="#40634A" />
      {flowers.map((f, i) => (
        <circle key={i} cx={f.x} cy={f.y} r={6} fill={f.c} opacity={0.9} />
      ))}
      {tufts.map((t, i) => (
        <path key={i} d="M0,0 Q-6,-20 -11,-26 M0,0 Q0,-26 4,-31 M0,0 Q8,-18 14,-22" transform={`translate(${t.x} 1030) rotate(${Math.sin(frame * 0.06 + t.ph) * 6})`} stroke="#33523C" strokeWidth={4} fill="none" strokeLinecap="round" />
      ))}
      {/* vaso de flores (a chave escondida mora aqui) */}
      <g transform="translate(1652 880)">
        <path d="M-52,0 L-40,-78 L40,-78 L52,0 Z" fill="#B84A2E" />
        <rect x={-58} y={-92} width={116} height={20} rx={7} fill="#9A3B24" />
        <path d="M0,-92 Q-26,-140 -44,-158 M0,-92 Q0,-150 2,-176 M0,-92 Q28,-138 46,-154" stroke="#3E6B4B" strokeWidth={6} fill="none" strokeLinecap="round" />
        <circle cx={-46} cy={-162} r={17} fill="#F2A49B" /><circle cx={-46} cy={-162} r={7} fill="#FFD98A" />
        <circle cx={3} cy={-182} r={19} fill="#FF8C6B" /><circle cx={3} cy={-182} r={8} fill="#FFE29A" />
        <circle cx={48} cy={-158} r={16} fill="#FFFFFF" /><circle cx={48} cy={-158} r={7} fill="#FFD98A" />
        <ellipse cx={-52} cy={2} rx={58} ry={9} fill="#000000" opacity={0.25} />
      </g>
    </svg>
  );
};

function basePose(): CharacterPose {
  return {...IDLE_POSE, armL: [...IDLE_POSE.armL], armR: [...IDLE_POSE.armR]};
}

/** Gestos por fala (índice da linha) aplicados a MEIO da fala; localT = 0..1 na fala. */
function speakerGesture(idx: number, localT: number, frame: number): Partial<CharacterPose> {
  switch (idx) {
    case 0: // Marina pergunta, gesticulando
      return {armR: [0.85 + Math.sin(frame * 0.18) * 0.12, 0.3], headTilt: 3, lookX: 0.8};
    case 1: // Ernesto: encolhe os ombros na 2ª metade ("e debaixo do tapete!")
      return localT > 0.55
        ? {armL: [-2.5, 0.35], armR: [2.5, 0.35], expr: 'worried', lookX: 0.8}
        : {armL: [0.5, 0.2], armR: [0.9, 0.3], lookX: 0.8};
    case 2: // Marina aponta incrédula
      return {armR: [1.35, 0.05], fingerR: true, expr: 'surprised', headTilt: 5, lookX: 0.8};
    case 3: // Ernesto coça a cabeça, esquecido
      return {armR: [2.75, -1.0], headTilt: -6, expr: 'worried', lookX: 0.7};
    case 4: // Marina aponta p/ o vaso (atrás dele)
      return {armR: [1.3, 0.05], fingerR: true, lookX: 1, headTilt: 3};
    case 5: // Ernesto surpreso, depois comemora
      return localT < 0.3
        ? {mouth: 'o', expr: 'surprised', lookX: -0.9, headTilt: -4}
        : {armL: [-2.9, 0.2], armR: [2.9, 0.2], lookX: -0.9, expr: 'happy'};
    default: // Marina fecha com aceno no fim
      return localT > 0.72 ? {...wavePose(frame), lookX: 0.8} : {armR: [0.8, 0.3], lookX: 0.8, headTilt: 3};
  }
}

function listenerPose(idx: number, localFrame: number, frame: number): CharacterPose {
  const p = basePose();
  p.lookX = 0.8;
  p.headTilt = 3 * Math.sin(frame * 0.055 + idx);
  if (idx === 4 && localFrame < 20) { p.mouth = 'o'; p.expr = 'surprised'; }
  else if (idx === 0 || idx === 3) { p.expr = 'worried'; p.mouth = 'flat'; }
  else { p.mouth = 'smile'; }
  if (idx === 6) Object.assign(p, wavePose(frame, 2));
  return p;
}

export const Dialogo: React.FC<DialogoProps> = ({lines: linesProp = [], totalFrames = 600, audioFile = 'dialogo-narration.wav'}) => {
  const DATA = {lines: linesProp, totalFrames};
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const lines = DATA.lines;
  const curIdx = Math.max(0, lines.findIndex((l) => frame >= l.startFrame && frame < l.startFrame + l.durFrames));
  const line = lines[curIdx];
  const localFrame = frame - line.startFrame;
  const localT = line.durFrames ? localFrame / line.durFrames : 0;
  const isMarinaLine = line.speaker === 'marina';
  const amp = line.amps[Math.min(localFrame, line.amps.length - 1)] ?? 0.4;

  const marinaPose = basePose();
  const ernestoPose = basePose();
  if (isMarinaLine) {
    Object.assign(marinaPose, speakerGesture(curIdx, localT, frame));
    marinaPose.mouth = 'talk'; marinaPose.talkAmp = amp;
    Object.assign(ernestoPose, listenerPose(curIdx, localFrame, frame));
  } else {
    Object.assign(ernestoPose, speakerGesture(curIdx, localT, frame));
    if (!(curIdx === 5 && localT < 0.3)) { ernestoPose.mouth = 'talk'; ernestoPose.talkAmp = amp; }
    Object.assign(marinaPose, listenerPose(curIdx, localFrame, frame));
  }

  // câmera: push lento + leve panejo p/ quem fala
  const pushIn = 1 + 0.05 * (frame / DATA.totalFrames);
  const panTarget = (idx: number) => (lines[idx].speaker === 'marina' ? -26 : 26);
  let pan = panTarget(0);
  for (let i = 0; i <= curIdx && i < lines.length; i++) {
    const s = lines[i].startFrame;
    pan = interpolate(frame, [s - 15, s + 15], [i === 0 ? panTarget(0) : panTarget(i - 1), panTarget(i)], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  }
  const titleO = interpolate(frame, [78, 102], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const entry = spring({frame, fps, config: {damping: 16, stiffness: 90}});
  const frameMs = (localFrame / fps) * 1000;

  const speakerChip = isMarinaLine ? MARINA.aparencia.roupa : ERNESTO.aparencia.roupa;
  const speakerName = isMarinaLine ? MARINA.nome : ERNESTO.nome;

  return (
    <AbsoluteFill style={{fontFamily, backgroundColor: '#7FA8D8', overflow: 'hidden'}}>
      {linesProp.length > 0 && audioFile ? <Audio src={staticFile(audioFile)} /> : null}
      <div style={{position: 'absolute', inset: -40, transform: `scale(${pushIn}) translateX(${pan}px)`, transformOrigin: '50% 62%'}}>
        <GardenBackdrop frame={frame} />
        <svg viewBox="0 0 1920 1080" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
          <g transform={`translate(0 ${-18 * (1 - entry)})`}>
            <Character x={640} y={880} s={1.12} frame={frame} seed={1} skin={MARINA.aparencia.pele} hairColor={MARINA.aparencia.cabelo} hair={MARINA.aparencia.estiloCabelo} beard={MARINA.barba} lashes={MARINA.sexo === 'f'} shirt={MARINA.aparencia.roupa} pants={MARINA.aparencia.calca} pose={marinaPose} />
            <Character x={1290} y={880} s={1.12} flip frame={frame} seed={2} skin={ERNESTO.aparencia.pele} hairColor={ERNESTO.aparencia.cabelo} hair={ERNESTO.aparencia.estiloCabelo} beard={ERNESTO.barba} shirt={ERNESTO.aparencia.roupa} pants={ERNESTO.aparencia.calca} pose={ernestoPose} />
          </g>
        </svg>
      </div>

      <div style={{position: 'absolute', top: 44, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: titleO}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.9)', color: '#FFFFFF', fontSize: 34, fontWeight: 900, letterSpacing: 2, padding: '12px 34px', borderRadius: 999}}>
          A CHAVE PERDIDA
        </div>
      </div>

      <div style={{position: 'absolute', bottom: 40, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
        <div style={{backgroundColor: speakerChip, color: '#FFFFFF', fontSize: 26, fontWeight: 900, letterSpacing: 1.5, padding: '5px 22px', borderRadius: 999, textTransform: 'uppercase'}}>
          {speakerName}
        </div>
        <div style={{backgroundColor: 'rgba(10,12,30,0.86)', borderRadius: 20, padding: '16px 30px', maxWidth: 1240, textAlign: 'center'}}>
          <div style={{fontSize: 41, fontWeight: 800, lineHeight: 1.25, color: '#FFFFFF'}}>
            {line.words.map((w, wi) => {
              const active = frameMs >= w.startMs && frameMs < w.endMs;
              const done = frameMs >= w.endMs;
              return (
                <span key={wi} style={{
                  display: 'inline-block', marginRight: 11,
                  color: active ? '#FFD23F' : done ? '#FFFFFF' : 'rgba(255,255,255,0.45)',
                  fontWeight: active ? 950 : 800,
                }}>
                  {w.t}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
