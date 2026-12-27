import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Character, CharacterPose, IDLE_POSE, hugPose, wavePose} from './Character';
import {fontFamily} from './Template';
import {getPersonagem} from '../personagens';
export type Dialogo2Props = {lines?: DLine[]; totalFrames?: number; audioFile?: string};
export const dialogo2Metadata = ({props}: {props: Dialogo2Props}) => ({durationInFrames: props.totalFrames || 600});

type DWord = {t: string; startMs: number; endMs: number};
type DLine = {speaker: string; text: string; startFrame: number; durFrames: number; audSec: number; words: DWord[]; amps: number[]};


const BEATRIZ = getPersonagem('beatriz')!;
const ERNESTO = getPersonagem('ernesto')!;
const LIA = getPersonagem('lia')!;
const CHARS = {beatriz: BEATRIZ, ernesto: ERNESTO, lia: LIA};
const POS_X: Record<string, number> = {beatriz: 405, lia: 825, ernesto: 1245};
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 15), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* Cachorro do curta: construção coerente (corpo, 4 patas, rabo articulado na
   base, cabeça com focinho/orelha/m coleira). Virado p/ a esquerda (grupo). */
const Bidu: React.FC<{x: number; y: number; frame: number; excited: boolean; tongue: boolean; headTilt: number; earKick: number}> = ({x, y, frame, excited, tongue, headTilt, earKick}) => {
  const wag = Math.sin(frame * (excited ? 0.85 : 0.32)) * (excited ? 26 : 15);
  const CREAM = '#F5E6CC', LIGHT = '#FBF3E2', BROWN = '#C08A5A', DARK = '#A8763E', FAR = '#DEC9A2';
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={0} cy={6} rx={118} ry={13} fill="#000000" opacity={0.28} />
      {/* rabo (base no quadril traseiro) */}
      <g transform={`rotate(${-16 + wag} 86 -84)`}>
        <rect x={79} y={-152} width={15} height={72} rx={7} fill={CREAM} />
        <circle cx={86} cy={-150} r={10} fill={BROWN} />
      </g>
      {/* patas distantes (tom mais escuro) */}
      <rect x={-72} y={-56} width={16} height={54} rx={8} fill={FAR} />
      <rect x={46} y={-56} width={16} height={54} rx={8} fill={FAR} />
      <ellipse cx={-64} cy={-2} rx={16} ry={8} fill={FAR} />
      <ellipse cx={54} cy={-2} rx={16} ry={8} fill={FAR} />
      {/* corpo + mancha + barriga */}
      <ellipse cx={0} cy={-78} rx={100} ry={57} fill={CREAM} />
      <ellipse cx={36} cy={-92} rx={38} ry={25} fill={BROWN} />
      <ellipse cx={-8} cy={-58} rx={68} ry={30} fill={LIGHT} />
      {/* patas próximas */}
      <rect x={-84} y={-58} width={18} height={56} rx={9} fill={CREAM} />
      <rect x={36} y={-58} width={18} height={56} rx={9} fill={CREAM} />
      <ellipse cx={-76} cy={-2} rx={17} ry={8} fill={CREAM} />
      <ellipse cx={44} cy={-2} rx={17} ry={8} fill={CREAM} />
      {/* coleira + medalha */}
      <rect x={-80} y={-140} width={17} height={54} rx={8} fill="#C0392B" transform="rotate(16 -72 -113)" />
      <circle cx={-76} cy={-82} r={8} fill="#E8B44A" stroke="#B98A2E" strokeWidth={2} />
      {/* cabeça */}
      <g transform={`rotate(${headTilt} -96 -118)`}>
        <g transform={`rotate(${14 + earKick + Math.sin(frame * 0.5) * 3} 14 -24)`}>
          <ellipse cx={14} cy={-4} rx={16} ry={31} fill={DARK} />
        </g>
        <circle cx={-96} cy={-118} r={45} fill={CREAM} />
        <ellipse cx={-58} cy={-140} rx={15} ry={11} fill={BROWN} opacity={0.85} />
        <ellipse cx={-132} cy={-106} rx={30} ry={20} fill={LIGHT} />
        <ellipse cx={-158} cy={-112} rx={10} ry={8} fill="#2A2320" />
        {tongue ? <rect x={-148} y={-96} width={12} height={24} rx={6} fill="#EF8FA3" transform="rotate(10 -142 -96)" /> : null}
        <circle cx={-112} cy={-126} r={6.5} fill="#241E1A" />
        <circle cx={-115} cy={-129} r={2.2} fill="#FFFFFF" />
        <path d="M-152,-96 Q-140,-88 -126,-94" stroke="#8A6A48" strokeWidth={3} fill="none" strokeLinecap="round" />
      </g>
    </g>
  );
};

export const RoseBush: React.FC = () => (
  <g>
    <circle cx={1642} cy={818} r={78} fill="#3E6B4B" />
    <circle cx={1762} cy={792} r={94} fill="#4E7D5B" />
    <circle cx={1852} cy={822} r={68} fill="#3E6B4B" />
    <circle cx={1700} cy={762} r={52} fill="#639068" />
    {[[1620, 782], [1686, 748], [1760, 772], [1826, 752], [1882, 806], [1668, 828], [1796, 824], [1728, 806]].map(([cx, cy], i) => (
      <g key={i}>
        <circle cx={cx} cy={cy} r={12} fill="#F28BA8" />
        <circle cx={cx} cy={cy} r={5} fill="#FFD98A" />
      </g>
    ))}
  </g>
);

const Backdrop: React.FC<{frame: number}> = ({frame}) => {
  const rnd = useMemo(() => mulberry32(71), []);
  const clouds = useMemo(() => Array.from({length: 5}, (_, i) => ({y: 70 + i * 52, off: rnd() * 2100, spd: 0.35 + rnd() * 0.35, s: 0.9 + rnd() * 0.8})), [rnd]);
  const tufts = useMemo(() => Array.from({length: 22}, (_, i) => ({x: 50 + i * 88 + (rnd() - 0.5) * 34, ph: rnd() * 6.28})), [rnd]);
  const flowers = useMemo(
    () => Array.from({length: 26}, () => ({x: rnd() * 1500 + 30, y: 800 + rnd() * 210, c: ['#FFD98A', '#F2A49B', '#FFFFFF'][Math.floor(rnd() * 3)]})),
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
      <g transform={`rotate(${Math.sin(frame * 0.02) * 1.3} 130 800)`}>
        <path d="M114,800 Q126,690 132,600 Q140,690 152,800 Z" fill="#5A3A22" />
        <circle cx={92} cy={535} r={92} fill="#3E6B4B" />
        <circle cx={182} cy={528} r={98} fill="#4E7D5B" />
        <circle cx={136} cy={462} r={84} fill="#3E6B4B" />
      </g>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
        <rect key={i} x={80 + i * 160} y={668} width={20} height={122} rx={8} fill="#6B4A2E" />
      ))}
      <rect x={40} y={700} width={1840} height={15} rx={7} fill="#7A5638" />
      <rect x={40} y={750} width={1840} height={15} rx={7} fill="#7A5638" />
      <rect y={790} width={1920} height={290} fill="#4E7D5B" />
      <rect y={960} width={1920} height={120} fill="#40634A" />
      {flowers.map((f, i) => (
        <circle key={i} cx={f.x} cy={f.y} r={6} fill={f.c} opacity={0.9} />
      ))}
      {tufts.map((t, i) => (
        <path key={i} d="M0,0 Q-6,-20 -11,-26 M0,0 Q0,-26 4,-31 M0,0 Q8,-18 14,-22" transform={`translate(${t.x} 1030) rotate(${Math.sin(frame * 0.06 + t.ph) * 6})`} stroke="#33523C" strokeWidth={4} fill="none" strokeLinecap="round" />
      ))}
    </svg>
  );
};

function basePose(): CharacterPose {
  return {...IDLE_POSE, armL: [...IDLE_POSE.armL], armR: [...IDLE_POSE.armR]};
}

function lookToward(charId: string, speakerId: string): number {
  const flip = charId === 'ernesto';
  const dir = POS_X[speakerId] >= POS_X[charId] ? 1 : -1;
  return (flip ? -dir : dir) * 0.8;
}

function speakerGesture(id: string, idx: number, localT: number, frame: number): Partial<CharacterPose> {
  if (id === 'ernesto' && idx === 0) return {armL: [-2.2, 0.3], armR: [2.2, 0.3], expr: 'worried', lookX: -0.8, headTilt: -3};
  if (id === 'beatriz' && idx === 1) return {armR: [0.9, 0.3], lookX: 0.8, headTilt: 2};
  if (id === 'lia' && idx === 2) return {armR: [2.3, -0.7], lookX: 1, expr: 'happy', headTilt: 4};
  if (id === 'beatriz' && idx === 3) return {armR: [1.35, 0.05], fingerR: true, lookX: 1, expr: 'surprised', headTilt: 4};
  if (id === 'lia' && idx === 4) return {...hugPose(), lean: 0.18, lookX: 1, expr: 'happy'};
  if (id === 'ernesto' && idx === 5) return {armR: [0.95, 0.55], headTilt: -6, expr: 'happy', lookX: -0.7};
  if (id === 'beatriz' && idx === 6) return localT > 0.6 ? {...wavePose(frame), lookX: 0.8} : {armR: [0.85, 0.3], lookX: 0.8};
  return {};
}

export const Dialogo2: React.FC<Dialogo2Props> = ({lines: linesProp = [], totalFrames = 600, audioFile = 'dialogo2-narration.wav'}) => {
  const DATA = {lines: linesProp, totalFrames};
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const lines = DATA.lines;
  const curIdx = Math.max(0, lines.findIndex((l) => frame >= l.startFrame && frame < l.startFrame + l.durFrames));
  const line = lines[curIdx];
  const localFrame = frame - line.startFrame;
  const localT = line.durFrames ? localFrame / line.durFrames : 0;
  const amp = line.amps[Math.min(localFrame, line.amps.length - 1)] ?? 0.4;
  const speakerId = line.speaker;

  const poses: Record<string, CharacterPose> = {beatriz: basePose(), lia: basePose(), ernesto: basePose()};
  (Object.keys(poses) as (keyof typeof poses)[]).forEach((id) => {
    poses[id].lookX = lookToward(id, speakerId);
    poses[id].headTilt = 2.5 * Math.sin(frame * 0.055 + id.length);
    poses[id].mouth = 'smile';
  });
  Object.assign(poses[speakerId], speakerGesture(speakerId, curIdx, localT, frame));
  poses[speakerId].mouth = 'talk';
  poses[speakerId].talkAmp = amp;
  if (curIdx === 0 && speakerId !== 'lia') poses.lia.expr = localFrame < 20 ? 'surprised' : 'worried';
  if (curIdx === 0 && speakerId !== 'lia' && localFrame < 20) poses.lia.mouth = 'o';
  if (curIdx === 3 && speakerId !== 'ernesto' && localFrame < 16) { poses.ernesto.mouth = 'o'; poses.ernesto.expr = 'surprised'; }
  if (curIdx === 6) { Object.assign(poses.lia, wavePose(frame, 2)); poses.lia.mouth = 'smile'; }

  // revelação do Bidu na fala da Lia ("Achei!")
  const revealStart = lines[4].startFrame;
  const revealT = smooth((frame - revealStart) / 22);
  const dogX = lerp(1745, 1545, revealT);
  const dogHop = revealT > 0 && revealT < 1 ? -Math.sin(revealT * Math.PI) * 30 : 0;
  const dogExcited = revealT > 0.3;
  const dogHeadTilt = curIdx === 2 || curIdx === 3 ? -7 + Math.sin(frame * 0.08) * 2 : Math.sin(frame * 0.05) * 2;

  const pushIn = 1 + 0.04 * (frame / DATA.totalFrames);
  const panFor = (id: string) => (id === 'beatriz' ? -28 : id === 'ernesto' ? 30 : 4);
  let pan = panFor(lines[0].speaker);
  for (let i = 0; i <= curIdx && i < lines.length; i++) {
    const s = lines[i].startFrame;
    pan = interpolate(frame, [s - 15, s + 15], [i === 0 ? panFor(lines[0].speaker) : panFor(lines[i - 1].speaker), panFor(lines[i].speaker)], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  }
  const titleO = interpolate(frame, [78, 102], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const entry = spring({frame, fps, config: {damping: 16, stiffness: 90}});
  const frameMs = (localFrame / fps) * 1000;
  const sp = CHARS[speakerId as keyof typeof CHARS];
  const chipColor = speakerId === 'lia' ? '#DB7093' : sp.aparencia.roupa;

  const cast = (id: keyof typeof CHARS, flip: boolean, s: number) => {
    const c = CHARS[id];
    return (
      <Character x={POS_X[id]} y={880} s={s} flip={flip} frame={frame} seed={id.length} skin={c.aparencia.pele}
        hairColor={c.aparencia.cabelo} hair={c.aparencia.estiloCabelo} beard={c.barba} dress={c.visual?.vestido ?? false}
        lashes={c.sexo === 'f'} shirt={c.aparencia.roupa} pants={c.aparencia.calca} pose={poses[id]} />
    );
  };

  return (
    <AbsoluteFill style={{fontFamily, backgroundColor: '#7FA8D8', overflow: 'hidden'}}>
      {linesProp.length > 0 && audioFile ? <Audio src={staticFile(audioFile)} /> : null}
      <div style={{position: 'absolute', inset: -40, transform: `scale(${pushIn}) translateX(${pan}px)`, transformOrigin: '50% 62%'}}>
        <Backdrop frame={frame} />
        <svg viewBox="0 0 1920 1080" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
          <Bidu x={dogX} y={880 + dogHop} frame={frame} excited={dogExcited} tongue={revealT > 0.55} headTilt={dogHeadTilt} earKick={curIdx === 3 ? 7 : 0} />
          <RoseBush />
          <g transform={`translate(0 ${-18 * (1 - entry)})`}>
            {cast('beatriz', false, 1.12)}
            {cast('lia', false, 0.74)}
            {cast('ernesto', true, 1.12)}
          </g>
        </svg>
      </div>

      <div style={{position: 'absolute', top: 44, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: titleO}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.9)', color: '#FFFFFF', fontSize: 34, fontWeight: 900, letterSpacing: 2, padding: '12px 34px', borderRadius: 999}}>
          O BIDU SUMIU
        </div>
      </div>

      <div style={{position: 'absolute', bottom: 40, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
        <div style={{backgroundColor: chipColor, color: '#FFFFFF', fontSize: 26, fontWeight: 900, letterSpacing: 1.5, padding: '5px 22px', borderRadius: 999, textTransform: 'uppercase'}}>
          {sp.nome}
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
