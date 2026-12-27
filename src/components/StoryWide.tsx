import React from 'react';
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
import {ArrowRight, Bot, Quote, User, Zap} from 'lucide-react';
import {THEMES, Theme} from '../theme';
import {Background, Footer, Header, fontFamily} from './Template';
import timingsStory from '../data/timings-story.json';

type Word = {t: string; startMs: number; endMs: number};
type Line = {from: string; text: string};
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
};

const WideShell: React.FC<{scene: Scene; idx: number; theme: Theme; children: React.ReactNode}> = ({
  scene,
  idx,
  theme,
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
    <Footer scene={scene} idx={idx} theme={theme} />
  </AbsoluteFill>
);

const TitleCard: React.FC<{scene: Scene; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: frame - 6, fps, config: {damping: 12, stiffness: 120}});
  const lineS = spring({frame: frame - 22, fps, config: {damping: 18}});
  const subS = spring({frame: frame - 30, fps, config: {damping: 16}});
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center'}}>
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
                background: isUser ? theme.surface : theme.accent,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {isUser ? (
                <User size={36} color={theme.onSurface} strokeWidth={2} />
              ) : (
                <Bot size={38} color="#FFFFFF" strokeWidth={2} />
              )}
            </div>
            <div
              style={{
                background: isUser ? theme.surface : theme.accent,
                color: isUser ? theme.onSurface : '#FFFFFF',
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
    default:
      return <TitleCard scene={scene} theme={theme} />;
  }
};

export const StoryWideVideo: React.FC<{themeName?: string}> = ({themeName = 'dark'}) => {
  const theme = THEMES[themeName] ?? THEMES.dark;
  const scenes = (timingsStory as unknown as {scenes: Scene[]}).scenes;
  return (
    <AbsoluteFill style={{fontFamily}}>
      <Background theme={theme} />
      <Audio src={staticFile('story-narration.wav')} />
      <Audio src={staticFile('music.wav')} loop volume={0.16} />
      <Audio src={staticFile('story-sfx.wav')} volume={0.8} />
      {scenes.map((scene, i) => (
        <Sequence key={i} from={scene.startFrame} durationInFrames={scene.durFrames}>
          <WideShell scene={scene} idx={i} theme={theme}>
            <SceneVisual scene={scene} theme={theme} />
          </WideShell>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
