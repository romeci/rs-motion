import React, {useMemo} from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {ArrowRight, Bot, Cat, Mail, PencilLine, Quote, Sparkles, Table2, User, Zap} from 'lucide-react';
import {FORMATS, FormatKey, THEMES, Theme} from '../theme';
import {Background, FitHeight, Footer, Header, StageContext, VISUAL_HEIGHTS, estimateStageH, fontFamily} from './Template';
import {PeepFigure, TableauVisual} from './Tableau';
import {LottieScene} from './LottieScene';
import {RiveScene} from './RiveScene';
import timingsStory from '../data/timings-story.json';

type Word = {t: string; startMs: number; endMs: number};
type Line = {from: string; text: string; name?: string; color?: string};
type Scene = {
  visual: string;
  title: string;
  sub: string;
  startFrame: number;
  durFrames: number;
  words: Word[];
  text?: string;
  author?: string;
  value?: number;
  suffix?: string;
  label?: string;
  button?: string;
  lines?: Line[];
  backdrop?: string;
  icon?: string;
  wishesLeft?: number;
  env?: string;
  figures?: {name: string; color: string; side?: string; hair?: string; hairColor?: string}[];
  zoom?: number;
  peep?: string;
  speaker?: string;
  asset?: string;
  animation?: string;
};

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WideShell: React.FC<{scene: Scene; idx: number; theme: Theme; total?: number; format?: FormatKey; children: React.ReactNode}> = ({
  scene,
  idx,
  theme,
  total,
  format,
  children,
}) => {
  const {height: canvasH, width: canvasW} = useVideoConfig();
  const safe = FORMATS[format ?? 'youtube'].safe;
  const stageScene = scene.visual === 'title-card' ? {...scene, title: '', sub: ''} : scene;
  const stageH = estimateStageH(stageScene, canvasH, canvasW, safe.top, safe.bottom, safe.left);
  return (
    <AbsoluteFill
      style={{
        padding: `${safe.top}px ${safe.right}px ${safe.bottom}px ${safe.left}px`,
        display: 'flex',
        flexDirection: 'column',
        gap: 36,
        fontFamily,
      }}
    >
      {scene.visual !== 'title-card' ? <Header scene={scene} theme={theme} /> : null}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        <StageContext.Provider value={stageH}>{children}</StageContext.Provider>
      </div>
      <Footer scene={scene} idx={idx} theme={theme} total={total} />
    </AbsoluteFill>
  );
};

const LighthouseBackdrop: React.FC = () => {
  const frame = useCurrentFrame();
  const stars = useMemo(() => {
    let seed = 23;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    return Array.from({length: 70}, () => ({x: rnd() * 1920, y: rnd() * 600, r: 1 + rnd() * 2.2, o: 0.35 + rnd() * 0.6}));
  }, []);
  const ang = (frame * 0.45) % 360;
  return (
    <svg style={{position: 'absolute', inset: 0}} viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMax slice">
      <defs>
        <clipPath id="towerClip">
          <polygon points="1502,952 1522,566 1588,566 1608,952" />
        </clipPath>
      </defs>
      <circle cx={1700} cy={150} r={54} fill="#F5EBD0" opacity={0.9} />
      {stars.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#FFFFFF" opacity={s.o} />
      ))}
      <rect x={0} y={900} width={1920} height={180} fill="#0A0F24" opacity={0.55} />
      <g transform={`rotate(${ang} 1555 530)`} opacity={0.16}>
        <polygon points="1555,530 420,415 420,645" fill="#FFE9A8" />
      </g>
      <polygon points="1360,1080 1495,948 1730,948 1880,1080" fill="#0C1122" />
      <polygon points="1502,952 1522,566 1588,566 1608,952" fill="#EDE8DC" />
      <g clipPath="url(#towerClip)">
        <rect x={1490} y={640} width={140} height={46} fill="#C93B2E" />
        <rect x={1490} y={788} width={140} height={46} fill="#C93B2E" />
      </g>
      <rect x={1512} y={498} width={86} height={62} fill="#FFD98A" stroke="#14142E" strokeWidth={4} />
      <polygon points="1500,498 1610,498 1555,452" fill="#171C33" />
      <rect x={1502} y={560} width={106} height={16} fill="#171C33" />
    </svg>
  );
};

const NightBackdrop: React.FC = () => {
  const stars = useMemo(() => {
    const rnd = mulberry32(31);
    return Array.from({length: 90}, () => ({x: rnd() * 1920, y: rnd() * 640, r: 1 + rnd() * 2.2, o: 0.3 + rnd() * 0.65}));
  }, []);
  return (
    <svg style={{position: 'absolute', inset: 0}} viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMax slice">
      <circle cx={1690} cy={140} r={56} fill="#F5EBD0" opacity={0.92} />
      {stars.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#FFFFFF" opacity={s.o} />
      ))}
      <polygon points="0,1080 0,900 520,820 980,905 1450,835 1920,915 1920,1080" fill="#0C1122" />
      <polygon points="0,1080 0,970 700,915 1300,975 1920,935 1920,1080" fill="#080B18" />
    </svg>
  );
};

const TitleCard: React.FC<{scene: Scene; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - 6, fps, config: {damping: 12, stiffness: 120}});
  const lineS = spring({frame: frame - 22, fps, config: {damping: 18}});
  const subS = spring({frame: frame - 30, fps, config: {damping: 16}});
  return (
    <div style={{position: 'relative', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center'}}>
      {scene.backdrop === 'lighthouse' ? <LighthouseBackdrop /> : <NightBackdrop />}
      <div
        style={{
          width: 130,
          height: 130,
          borderRadius: '50%',
          background: theme.accent,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `scale(${s})`,
          marginBottom: 44,
          boxShadow: '0 24px 60px rgba(0,0,0,0.4)',
        }}
      >
        <Zap size={68} strokeWidth={2} color="#FFFFFF" />
      </div>
      <div
        style={{
          fontSize: 104,
          fontWeight: 900,
          letterSpacing: -2,
          lineHeight: 1.02,
          color: theme.text,
          opacity: s,
          transform: `translateY(${(1 - s) * 44}px)`,
        }}
      >
        {scene.title}
      </div>
      <div
        style={{
          width: 240,
          height: 9,
          borderRadius: 5,
          background: theme.accent,
          margin: '36px 0',
          transformOrigin: 'center',
          transform: `scaleX(${lineS})`,
        }}
      />
      <div style={{fontSize: 44, fontWeight: 700, color: theme.sub, opacity: subS}}>
        {scene.sub}
      </div>
    </div>
  );
};

const Stat: React.FC<{scene: Scene; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const target = scene.value ?? 10;
  const n = interpolate(frame, [8, 62], [0, target], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const ringS = spring({frame: frame - 4, fps, config: {damping: 14}});
  const labelS = spring({frame: frame - 52, fps, config: {damping: 15}});
  const suffix = scene.suffix ?? '';
  const display = `${Math.round(n)}${suffix}`;
  const inline = suffix.length <= 2;
  const mainSize = inline ? Math.min(128, 330 / Math.max(1, display.length)) : 128;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
      <div
        style={{
          width: 260,
          height: 260,
          borderRadius: '50%',
          border: `5px solid ${theme.accent}`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          transform: `scale(${ringS})`,
          background: 'rgba(255,255,255,0.04)',
        }}
      >
        <div style={{fontSize: mainSize, fontWeight: 900, lineHeight: 1, color: theme.accent}}>
          {Math.round(n)}
          {inline ? suffix : ''}
        </div>
        {!inline && suffix ? (
          <div style={{fontSize: 40, fontWeight: 800, lineHeight: 1.1, color: theme.accent, marginTop: 2}}>
            {suffix.trim()}
          </div>
        ) : null}
      </div>
      <div
        style={{
          marginTop: 20,
          fontSize: 40,
          fontWeight: 800,
          color: theme.text,
          opacity: labelS,
          transform: `translateY(${(1 - labelS) * 24}px)`,
        }}
      >
        {scene.label ?? ''}
      </div>
    </div>
  );
};

const QuoteVisual: React.FC<{scene: Scene; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - 10, fps, config: {damping: 15}});
  const aS = spring({frame: frame - 44, fps, config: {damping: 16}});
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', maxWidth: 1350}}>
      <div style={{opacity: s, transform: `scale(${s})`, marginBottom: 36}}>
        <Quote size={84} color={theme.accent} strokeWidth={1.6} />
      </div>
      <div
        style={{
          fontSize: 78,
          fontWeight: 900,
          lineHeight: 1.22,
          color: theme.text,
          opacity: s,
          transform: `translateY(${(1 - s) * 36}px)`,
        }}
      >
        {scene.text ?? ''}
      </div>
      <div style={{marginTop: 34, fontSize: 38, fontWeight: 700, color: theme.sub, opacity: aS}}>
        {scene.author ?? ''}
      </div>
    </div>
  );
};

const CtaWide: React.FC<{scene: Scene; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - 10, fps, config: {damping: 12, stiffness: 130}});
  const pulse = frame > 60 ? 1 + 0.025 * Math.sin((frame - 60) / 6) : 1;
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div
        style={{
          background: theme.accent,
          color: '#FFFFFF',
          fontSize: 46,
          fontWeight: 900,
          padding: '30px 66px',
          borderRadius: 999,
          display: 'flex',
          alignItems: 'center',
          gap: 18,
          transform: `scale(${s * pulse})`,
          boxShadow: '0 24px 60px rgba(0,0,0,0.4)',
        }}
      >
        {scene.button ?? 'COMEÇAR'}
        <ArrowRight size={46} strokeWidth={2.6} color="#FFFFFF" />
      </div>
    </div>
  );
};

const StormDoor: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const drops = useMemo(() => {
    const rnd = mulberry32(5);
    return Array.from({length: 80}, () => ({x: rnd() * 100, off: rnd() * 1150, spd: 9 + rnd() * 7, len: 34 + rnd() * 26}));
  }, []);
  const knockP = (frame % 54) / 54;
  // Sem flash de relâmpago: overlay branco quadrado não se usa (parece bug).
  const doorS = spring({frame: frame - 8, fps, config: {damping: 16}});
  const shake = frame % 54 < 7 ? Math.sin(frame * 3) * 3 : 0;
  return (
    <div style={{position: 'relative', width: '100%', height: 520, display: 'flex', alignItems: 'flex-end', justifyContent: 'center'}}>
      {drops.map((d, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            left: `${d.x}%`,
            top: ((frame * d.spd + d.off) % 1150) - 80,
            width: 3,
            height: d.len,
            background: theme.blue,
            opacity: 0.35,
            transform: 'rotate(11deg)',
            borderRadius: 2,
          }}
        />
      ))}
      {/* chuva + batidas bastam como efeito de tempestade */}
      <div
        style={{
          position: 'relative',
          width: 360,
          height: 540,
          background: '#4A2E1F',
          border: '4px solid #241207',
          borderRadius: '14px 14px 0 0',
          transform: `scale(${doorS * 0.82}) translateX(${shake}px)`,
          boxShadow: '0 30px 60px rgba(0,0,0,0.5)',
        }}
      >
        <div style={{position: 'absolute', top: 44, left: '50%', transform: 'translateX(-50%)', width: 92, height: 112, background: '#FFD98A', opacity: 0.85, borderRadius: 8, border: '3px solid #241207'}} />
        <div style={{position: 'absolute', left: 36, right: 36, top: 190, height: 150, border: '3px solid #2E1B10', borderRadius: 10}} />
        <div style={{position: 'absolute', left: 36, right: 36, top: 370, height: 130, border: '3px solid #2E1B10', borderRadius: 10}} />
        <div style={{position: 'absolute', right: 34, top: '52%', width: 26, height: 26, borderRadius: '50%', background: '#C9A44C'}} />
        <div
          style={{
            position: 'absolute',
            left: 'calc(100% - 102px)',
            top: 'calc(52% - 42px)',
            width: 110,
            height: 110,
            border: `3px solid ${theme.accent}`,
            borderRadius: '50%',
            transform: `scale(${0.4 + knockP * 1.8})`,
            opacity: (1 - knockP) * 0.8,
          }}
        />
      </div>
    </div>
  );
};

const FireplaceVisual: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - 4, fps, config: {damping: 15}});
  const flames = useMemo(() => {
    const rnd = mulberry32(17);
    return Array.from({length: 9}, (_, i) => ({
      x: -170 + i * 42 + (rnd() - 0.5) * 16,
      h: 80 + rnd() * 90,
      ph: rnd() * 6.28,
      col: ['#FF8C28', '#FFB347', '#FF6B00'][i % 3],
    }));
  }, []);
  const embers = useMemo(() => {
    const rnd = mulberry32(29);
    return Array.from({length: 14}, () => ({x: (rnd() - 0.5) * 320, off: rnd() * 260, spd: 0.7 + rnd() * 0.9}));
  }, []);
  return (
    <div style={{position: 'relative', width: 640, height: 500, transform: `scale(${s})`}}>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: 40,
          width: 560,
          height: 380,
          transform: 'translateX(-50%)',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,140,40,0.32), transparent 65%)',
        }}
      />
      <div style={{position: 'absolute', top: 96, left: '50%', transform: 'translateX(-50%)', width: 560, height: 28, background: '#4A2E1F', borderRadius: 8}} />
      <div style={{position: 'absolute', bottom: 30, left: '50%', transform: 'translateX(-50%)', width: 520, height: 340, background: '#170D08', borderRadius: '18px 18px 0 0', border: '3px solid #3A2418'}}>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              bottom: 46 + i * 16,
              left: '50%',
              width: 300,
              height: 26,
              background: '#5A3A22',
              borderRadius: 999,
              transform: `translateX(-50%) rotate(${-8 + i * 7}deg)`,
            }}
          />
        ))}
        {flames.map((f, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              bottom: 58,
              left: `calc(50% + ${f.x}px)`,
              width: 54,
              height: f.h,
              background: f.col,
              opacity: 0.88,
              borderRadius: '50% 50% 50% 50% / 72% 72% 28% 28%',
              transformOrigin: 'bottom center',
              transform: `translateX(-50%) scaleY(${1 + 0.24 * Math.sin(frame * 0.55 + f.ph)})`,
            }}
          />
        ))}
        {embers.map((e, i) => {
          const y = (frame * e.spd + e.off) % 260;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                bottom: 70 + y,
                left: `calc(50% + ${e.x}px)`,
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: '#FFC46B',
                opacity: Math.max(0, 1 - y / 260),
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

const PawSvg: React.FC<{size: number}> = ({size}) => (
  <svg viewBox="0 0 220 220" width={size} height={size}>
    <ellipse cx={110} cy={128} rx={58} ry={66} fill="#8A5A33" stroke="#5F3D20" strokeWidth={4} transform="rotate(-14 110 130)" />
    <ellipse cx={64} cy={74} rx={20} ry={36} fill="#96683A" stroke="#5F3D20" strokeWidth={3} transform="rotate(-20 64 74)" />
    <ellipse cx={104} cy={54} rx={21} ry={40} fill="#96683A" stroke="#5F3D20" strokeWidth={3} transform="rotate(-4 104 54)" />
    <ellipse cx={142} cy={70} rx={20} ry={36} fill="#96683A" stroke="#5F3D20" strokeWidth={3} transform="rotate(14 142 70)" />
    <polygon points="48,42 70,42 58,16" fill="#2B2118" />
    <polygon points="90,28 114,28 102,4" fill="#2B2118" />
    <polygon points="132,42 154,42 144,18" fill="#2B2118" />
    <rect x={82} y={176} width={56} height={30} rx={9} fill="#7A4E2A" stroke="#5F3D20" strokeWidth={3} transform="rotate(-14 110 191)" />
  </svg>
);

const ObjectHero: React.FC<{scene: Scene; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - 8, fps, config: {damping: 12, stiffness: 120}});
  const pulse = 1 + 0.05 * Math.sin(frame / 14);
  const iconMap: Record<string, React.ReactNode> = {
    mail: <Mail size={238} strokeWidth={1.2} color={theme.text} />,
    'pencil-line': <PencilLine size={238} strokeWidth={1.2} color={theme.text} />,
    'table-2': <Table2 size={238} strokeWidth={1.2} color={theme.text} />,
    sparkles: <Sparkles size={238} strokeWidth={1.2} color={theme.text} />,
    zap: <Zap size={238} strokeWidth={1.2} color={theme.text} />,
    cat: <Cat size={238} strokeWidth={1.2} color={theme.text} />,
  };
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 28}}>
      <div style={{position: 'relative', width: 360, height: 360, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${s})`}}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: `3px solid ${theme.accent}`,
            opacity: 0.5 + 0.2 * Math.sin(frame / 12),
            transform: `scale(${pulse})`,
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 36,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255,140,40,0.20), transparent 70%)',
          }}
        />
        {scene.icon === 'paw' ? <PawSvg size={262} /> : iconMap[scene.icon ?? 'sparkles'] ?? iconMap.sparkles}
      </div>
      {/* Sem bolinhas de contagem/dots por padrão — nunca usar, salvo pedido explícito. */}
    </div>
  );
};

const GraveyardVisual: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const stones = useMemo(() => {
    const rnd = mulberry32(41);
    return Array.from({length: 7}, () => ({
      w: 64 + rnd() * 36,
      h: 100 + rnd() * 72,
      r: (rnd() - 0.5) * 7,
    }));
  }, []);
  return (
    <div style={{position: 'relative', width: '100%', height: 500}}>
      <div style={{position: 'absolute', top: 6, right: 110, width: 92, height: 92, borderRadius: '50%', background: '#F5EBD0', opacity: 0.92}} />
      <svg style={{position: 'absolute', left: 30, bottom: 105}} width={300} height={360} viewBox="0 0 200 260">
        <polygon points="88,260 96,120 104,120 112,260" fill="#070A14" />
        <path d="M100,140 L40,90 M100,120 L150,70 M96,170 L30,140 M104,165 L170,120" stroke="#070A14" strokeWidth={11} strokeLinecap="round" fill="none" />
      </svg>
      <div style={{position: 'absolute', bottom: 0, left: '-6%', width: '112%', height: 210, background: '#0E1428', clipPath: 'polygon(0 42%, 28% 22%, 62% 38%, 100% 18%, 100% 100%, 0 100%)'}} />
      <div style={{position: 'absolute', bottom: 118, left: 0, right: 0, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 30}}>
        {stones.map((st, i) => (
          <div
            key={i}
            style={{
              width: st.w,
              height: st.h,
              background: '#232A45',
              borderRadius: '36px 36px 10px 10px',
              transform: `rotate(${st.r}deg)`,
              boxShadow: 'inset 0 -14px 24px rgba(0,0,0,0.45)',
            }}
          />
        ))}
      </div>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            top: 250 + i * 85,
            left: `calc(50% - 430px + ${Math.sin(frame * 0.015 + i * 2.1) * 95}px)`,
            width: 860,
            height: 56,
            background: '#FFFFFF',
            opacity: 0.07,
            filter: 'blur(16px)',
            borderRadius: 999,
          }}
        />
      ))}
    </div>
  );
};

const DoorHorror: React.FC<{scene: Scene; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = clamp01(frame / Math.max(1, scene.durFrames));
  const doorS = spring({frame: frame - 6, fps, config: {damping: 16}});
  const shake = frame % 48 < 7 ? Math.sin(frame * 3.2) * (2 + p * 5) : 0;
  const knobRot = Math.sin(frame * 2.1) * (2 + p * 11);
  return (
    <div style={{position: 'relative', width: '100%', height: 470, display: 'flex', alignItems: 'flex-end', justifyContent: 'center'}}>
      <div style={{position: 'absolute', top: -620, bottom: -620, left: -620, right: -620, background: 'radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,0.6) 100%)'}} />
      <div
        style={{
          position: 'relative',
          width: 430,
          height: 610,
          background: '#2A1A12',
          border: '4px solid #120806',
          borderRadius: '16px 16px 0 0',
          transform: `scale(${doorS * 0.55}) translateX(${shake}px)`,
          boxShadow: '0 30px 70px rgba(0,0,0,0.65)',
        }}
      >
        <div style={{position: 'absolute', left: 44, right: 44, top: 52, height: 210, border: '3px solid #170C06', borderRadius: 12}} />
        <div style={{position: 'absolute', left: 44, right: 44, top: 300, height: 240, border: '3px solid #170C06', borderRadius: 12}} />
        {[120, 185, 250].map((x, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: 340,
              width: 7,
              height: 150,
              background: '#C9B18A',
              opacity: p * 0.65,
              transform: 'rotate(10deg)',
              borderRadius: 4,
            }}
          />
        ))}
        <div
          style={{
            position: 'absolute',
            right: 40,
            top: '50%',
            width: 34,
            height: 34,
            borderRadius: '50%',
            background: '#C9A44C',
            transform: `rotate(${knobRot}deg)`,
            transformOrigin: 'left center',
          }}
        />
        {[0, 1].map((k) => {
          const rp = (((frame + k * 24) % 48) / 48);
          return (
            <div
              key={k}
              style={{
                position: 'absolute',
                right: 6,
                top: 'calc(50% - 38px)',
                width: 110,
                height: 110,
                border: `3px solid ${theme.accent}`,
                borderRadius: '50%',
                transform: `scale(${0.35 + rp * 2})`,
                opacity: (1 - rp) * 0.75,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

const CatSilhouette: React.FC<{x: number; y: number; s?: number; flip?: boolean; frame: number}> = ({
  x,
  y,
  s = 1,
  flip = false,
  frame,
}) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    <path
      d="M-52,4 Q-92,-4 -80,-46"
      stroke="#141020"
      strokeWidth={17}
      fill="none"
      strokeLinecap="round"
      transform={`rotate(${Math.sin(frame * 0.07) * 10} -52 4)`}
    />
    <ellipse cx={0} cy={-44} rx={58} ry={52} fill="#141020" />
    <rect x={32} y={-66} width={17} height={62} rx={8} fill="#141020" />
    <polygon points="26,-128 34,-162 54,-134" fill="#141020" />
    <polygon points="58,-138 76,-164 80,-132" fill="#141020" />
    <circle cx={50} cy={-108} r={34} fill="#141020" />
    <ellipse cx={64} cy={-110} rx={6} ry={3.2} fill="#FFD98A" />
    <path d="M74,-98 L102,-104 M74,-92 L104,-90" stroke="#8A84A8" strokeWidth={2.4} strokeLinecap="round" />
  </g>
);

const WindowBird: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const drops = useMemo(() => {
    const rnd = mulberry32(7);
    return Array.from({length: 26}, () => ({x: rnd() * 100, off: rnd() * 440, spd: 5 + rnd() * 4}));
  }, []);
  const birdX = 145 + Math.sin(frame * 0.02) * 105;
  const hop = Math.abs(Math.sin(frame * 0.12)) * 16;
  return (
    <div style={{position: 'relative', width: 780, height: 400, display: 'flex', alignItems: 'flex-end', justifyContent: 'center'}}>
      <div
        style={{
          position: 'relative',
          width: 560,
          height: 320,
          background: '#0B1026',
          border: '5px solid #453A66',
          borderRadius: 14,
          overflow: 'hidden',
          marginBottom: 22,
        }}
      >
        <div style={{position: 'absolute', top: 34, right: 52, width: 64, height: 64, borderRadius: '50%', background: '#F5EBD0', opacity: 0.92}} />
        {drops.map((d, i) => (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: `${d.x}%`,
              top: ((frame * d.spd + d.off) % 460) - 30,
              width: 3,
              height: 38,
              background: theme.blue,
              opacity: 0.4,
              transform: 'rotate(11deg)',
              borderRadius: 2,
            }}
          />
        ))}
        <div style={{position: 'absolute', left: '50%', top: 0, width: 8, height: '100%', background: '#453A66', transform: 'translateX(-50%)'}} />
        <div style={{position: 'absolute', top: '50%', left: 0, width: '100%', height: 8, background: '#453A66', transform: 'translateY(-50%)'}} />
        <svg viewBox="0 0 120 84" width={120} height={84} style={{position: 'absolute', left: birdX, top: 150 - hop}}>
          <polygon points="24,44 2,30 10,54 28,56" fill="#49628C" />
          <ellipse cx={55} cy={48} rx={34} ry={22} fill="#49628C" />
          <circle cx={86} cy={32} r={17} fill="#49628C" />
          <polygon points="100,28 120,36 100,42" fill="#FF8C28" />
          <line x1={50} y1={68} x2={48} y2={84} stroke="#49628C" strokeWidth={4} />
          <line x1={62} y1={68} x2={64} y2={84} stroke="#49628C" strokeWidth={4} />
        </svg>
      </div>
      <div style={{position: 'absolute', bottom: 0, width: 660, height: 26, background: '#3A2418', borderRadius: 8}} />
      <svg viewBox="0 0 220 190" width={300} height={259} style={{position: 'absolute', right: 36, bottom: 20}}>
        <CatSilhouette x={118} y={182} flip frame={frame} />
      </svg>
    </div>
  );
};

const YarnChase: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const prog = (frame % 170) / 170;
  const ballX = 90 + prog * 1150;
  const ballBounce = Math.abs(Math.sin(prog * Math.PI * 5)) * 24;
  const catX = 60 + prog * 760;
  const catJump = Math.sin(prog * Math.PI) * 120;
  return (
    <div style={{position: 'relative', width: '100%', height: 410, overflow: 'hidden'}}>
      <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 120, background: '#1A1428'}} />
      <div style={{position: 'absolute', bottom: 148, left: 0, right: 0, height: 10, background: '#2A1E3E'}} />
      <svg viewBox="0 0 1400 120" preserveAspectRatio="none" style={{position: 'absolute', bottom: 84, left: 0, width: '100%', height: 120}}>
        <path d="M0,90 Q200,58 420,84 T840,78 T1400,88" stroke="#E85D75" strokeWidth={4} fill="none" opacity={0.55} />
      </svg>
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            bottom: 34 + (i % 2) * 26,
            left: `${6 + i * 9.5}%`,
            width: 26,
            height: 16,
            borderRadius: '50%',
            background: '#0B0F20',
            opacity: frame > i * 18 ? 0.65 : 0,
            transform: 'rotate(-18deg)',
          }}
        />
      ))}
      <svg viewBox="0 0 220 190" width={330} height={285} style={{position: 'absolute', left: catX, top: 410 - 120 - 190 - catJump + 40, transform: 'rotate(-10deg)'}}>
        <CatSilhouette x={112} y={178} frame={frame} />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: ballX,
          top: 410 - 120 - 62 - ballBounce,
          width: 62,
          height: 62,
          borderRadius: '50%',
          background: 'repeating-linear-gradient(45deg, #E85D75 0 8px, #C7435C 8px 16px)',
          transform: `rotate(${prog * 540}deg)`,
          boxShadow: '0 10px 24px rgba(0,0,0,0.45)',
        }}
      />
    </div>
  );
};

const SceneVisual: React.FC<{scene: Scene; theme: Theme}> = ({scene, theme}) => {
  let content: React.ReactNode;
  switch (scene.visual) {
    case 'tableau':
      return <TableauVisual scene={scene} theme={theme} />;
    case 'stat':
      content = <Stat scene={scene} theme={theme} />;
      break;
    case 'quote':
      content = <QuoteVisual scene={scene} theme={theme} />;
      break;
    case 'cta-wide':
      content = <CtaWide scene={scene} theme={theme} />;
      break;
    case 'storm-door':
      content = <StormDoor theme={theme} />;
      break;
    case 'fireplace':
      content = <FireplaceVisual theme={theme} />;
      break;
    case 'object-hero':
      content = <ObjectHero scene={scene} theme={theme} />;
      break;
    case 'graveyard':
      content = <GraveyardVisual theme={theme} />;
      break;
    case 'door-horror':
      content = <DoorHorror scene={scene} theme={theme} />;
      break;
    case 'window-bird':
      content = <WindowBird theme={theme} />;
      break;
    case 'yarn-chase':
      content = <YarnChase theme={theme} />;
      break;
    case 'peep-hero':
      content = <PeepFigure preset={scene.peep ?? 'marina'} height={430} />;
      break;
    case 'lottie':
      content = <LottieScene name={scene.asset ?? 'salto'} height={430} />;
      break;
    case 'rive':
      content = <RiveScene file={scene.asset ?? 'kiko'} animation={scene.animation} height={430} />;
      break;
    default:
      return <TitleCard scene={scene} theme={theme} />;
  }
  return <FitHeight natural={VISUAL_HEIGHTS[scene.visual] ?? 500}>{content}</FitHeight>;
};

export const StoryWideVideo: React.FC<{
  themeName?: string;
  data?: Scene[];
  narrationFile?: string;
  sfxFile?: string;
  format?: FormatKey;
}> = ({themeName = 'dark', data, narrationFile = 'story-narration.wav', sfxFile = 'story-sfx.wav', format}) => {
  const theme = THEMES[themeName] ?? THEMES.dark;
  const scenes = data ?? (timingsStory as unknown as {scenes: Scene[]}).scenes;
  return (
    <AbsoluteFill style={{fontFamily}}>
      <Background theme={theme} />
      <Audio src={staticFile(narrationFile)} />
      <Audio src={staticFile('music.wav')} loop volume={0.16} />
      <Audio src={staticFile(sfxFile)} volume={0.8} />
      {scenes.map((scene, i) => (
        <Sequence key={i} from={scene.startFrame} durationInFrames={scene.durFrames}>
          <WideShell scene={scene} idx={i} theme={theme} total={scenes.length} format={format}>
            <SceneVisual scene={scene} theme={theme} />
          </WideShell>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
