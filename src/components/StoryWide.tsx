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
import {ArrowRight, Bot, Mail, PencilLine, Quote, Sparkles, Table2, User, Zap} from 'lucide-react';
import {THEMES, Theme} from '../theme';
import {Background, Footer, Header, fontFamily} from './Template';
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

const WideShell: React.FC<{scene: Scene; idx: number; theme: Theme; total?: number; children: React.ReactNode}> = ({
  scene,
  idx,
  theme,
  total,
  children,
}) => (
  <AbsoluteFill
    style={{
      padding: '72px 110px 120px',
      display: 'flex',
      flexDirection: 'column',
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
      }}
    >
      {children}
    </div>
    <Footer scene={scene} idx={idx} theme={theme} total={total} />
  </AbsoluteFill>
);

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

const Dialogue: React.FC<{scene: Scene; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const lines = scene.lines ?? [];
  return (
    <div style={{width: '100%', maxWidth: 1280, display: 'flex', flexDirection: 'column', gap: 34}}>
      {lines.map((ln, i) => {
        const s = spring({frame: frame - (10 + i * 26), fps, config: {damping: 15, stiffness: 120}});
        const isUser = ln.from === 'user';
        return (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              gap: 20,
              alignSelf: isUser ? 'flex-start' : 'flex-end',
              flexDirection: isUser ? 'row' : 'row-reverse',
              opacity: s,
              transform: `translateY(${(1 - s) * 44}px) scale(${0.92 + 0.08 * s})`,
              maxWidth: '78%',
            }}
          >
            <div
              style={{
                width: 68,
                height: 68,
                borderRadius: '50%',
                background: ln.color ?? (isUser ? theme.surface : theme.accent),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {ln.name ? (
                <span style={{fontSize: 30, fontWeight: 900, color: '#FFFFFF'}}>
                  {ln.name.charAt(0)}
                </span>
              ) : isUser ? (
                <User size={36} color={theme.onSurface} strokeWidth={2} />
              ) : (
                <Bot size={38} color="#FFFFFF" strokeWidth={2} />
              )}
            </div>
            <div style={{display: 'flex', flexDirection: 'column', alignItems: isUser ? 'flex-start' : 'flex-end'}}>
              {ln.name ? (
                <div style={{fontSize: 25, fontWeight: 800, color: theme.sub, marginBottom: 10, letterSpacing: 0.4}}>
                  {ln.name}
                </div>
              ) : null}
            <div
              style={{
                background: ln.color ?? (isUser ? theme.surface : theme.accent),
                color: ln.color ? '#FFFFFF' : isUser ? theme.onSurface : '#FFFFFF',
                fontSize: 42,
                fontWeight: 700,
                lineHeight: 1.3,
                padding: '24px 34px',
                borderRadius: 32,
                borderBottomLeftRadius: isUser ? 8 : 32,
                borderBottomRightRadius: isUser ? 32 : 8,
              }}
            >
              {ln.text}
            </div>
            </div>
          </div>
        );
      })}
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
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
      <div
        style={{
          width: 420,
          height: 420,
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
        <div style={{fontSize: 200, fontWeight: 900, lineHeight: 1, color: theme.accent}}>
          {Math.round(n)}
          {scene.suffix ?? ''}
        </div>
      </div>
      <div
        style={{
          marginTop: 40,
          fontSize: 48,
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
  const flash = frame % 131 < 4 ? 0.22 : frame % 211 === 50 ? 0.14 : 0;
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
      <div style={{position: 'absolute', inset: 0, background: '#EAF2FF', opacity: flash}} />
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
      {scene.wishesLeft !== undefined ? (
        <div style={{display: 'flex', gap: 18, alignItems: 'center'}}>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                width: i < (scene.wishesLeft ?? 0) ? 34 : 24,
                height: i < (scene.wishesLeft ?? 0) ? 34 : 24,
                borderRadius: '50%',
                background: i < (scene.wishesLeft ?? 0) ? theme.accent : theme.muted,
                opacity: i < (scene.wishesLeft ?? 0) ? 1 : 0.4,
              }}
            />
          ))}
        </div>
      ) : null}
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
    <div style={{position: 'relative', width: '100%', height: 530, display: 'flex', alignItems: 'flex-end', justifyContent: 'center'}}>
      <div style={{position: 'absolute', top: -140, bottom: -140, left: -260, right: -260, background: 'radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,0.6) 100%)'}} />
      <div
        style={{
          position: 'relative',
          width: 430,
          height: 610,
          background: '#2A1A12',
          border: '4px solid #120806',
          borderRadius: '16px 16px 0 0',
          transform: `scale(${doorS * 0.82}) translateX(${shake}px)`,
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

const SceneVisual: React.FC<{scene: Scene; theme: Theme}> = ({scene, theme}) => {
  switch (scene.visual) {
    case 'dialogue':
      return <Dialogue scene={scene} theme={theme} />;
    case 'stat':
      return <Stat scene={scene} theme={theme} />;
    case 'quote':
      return <QuoteVisual scene={scene} theme={theme} />;
    case 'cta-wide':
      return <CtaWide scene={scene} theme={theme} />;
    case 'storm-door':
      return <StormDoor theme={theme} />;
    case 'fireplace':
      return <FireplaceVisual theme={theme} />;
    case 'object-hero':
      return <ObjectHero scene={scene} theme={theme} />;
    case 'graveyard':
      return <GraveyardVisual theme={theme} />;
    case 'door-horror':
      return <DoorHorror scene={scene} theme={theme} />;
    default:
      return <TitleCard scene={scene} theme={theme} />;
  }
};

export const StoryWideVideo: React.FC<{
  themeName?: string;
  data?: Scene[];
  narrationFile?: string;
  sfxFile?: string;
}> = ({themeName = 'dark', data, narrationFile = 'story-narration.wav', sfxFile = 'story-sfx.wav'}) => {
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
          <WideShell scene={scene} idx={i} theme={theme} total={scenes.length}>
            <SceneVisual scene={scene} theme={theme} />
          </WideShell>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
