import React, {createContext, useContext, useMemo} from 'react';
import {
  AbsoluteFill,
  Audio,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import {loadFont} from '@remotion/google-fonts/Montserrat';
import {Check, Mail, MailOpen, PencilLine, Sparkles, Table2} from 'lucide-react';
import {DEFAULT_FORMAT, FORMATS, FormatKey, SAFE, THEMES, TYPE, Theme} from '../theme';
import timingsData from '../data/timings.json';

export const {fontFamily} = loadFont('normal', {weights: ['400', '700', '900'], subsets: ['latin']});

type Word = {t: string; startMs: number; endMs: number};
type SpringCfg = {damping?: number; stiffness?: number; mass?: number};
type SceneData = {
  visual: string;
  title: string;
  sub: string;
  /** Texto-fonte dos visuais kinetic (word-mask/type-path/letter-wave); fallback: sub/title. */
  text?: string;
  /** Spring física desta cena (absorvido do Cinetic): sobrescreve os defaults do visual. */
  spring?: SpringCfg;
  startFrame: number;
  durFrames: number;
  words: Word[];
};

const springCfg = (scene: SceneData, def: Required<SpringCfg>): Required<SpringCfg> => ({
  damping: scene.spring?.damping ?? def.damping,
  stiffness: scene.spring?.stiffness ?? def.stiffness,
  mass: scene.spring?.mass ?? def.mass,
});

function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

function mixColor(a: string, b: string, p: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * p)).join(',')})`;
}

/* ---------------- fundo ---------------- */
export const Background: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const blobs = [
    {c: theme.blobA, x: -180, y: 120, r: 620, sp: 0.011, ph: 0},
    {c: theme.blobB, x: 520, y: 780, r: 720, sp: 0.008, ph: 2},
    {c: theme.blobA, x: 120, y: 1450, r: 560, sp: 0.013, ph: 4},
  ];
  return (
    <AbsoluteFill
      style={{background: `linear-gradient(180deg, ${theme.bg0} 0%, ${theme.bg1} 100%)`}}
    >
      {blobs.map((b, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            width: b.r,
            height: b.r,
            borderRadius: '50%',
            background: b.c,
            filter: 'blur(90px)',
            left: b.x + Math.sin(frame * b.sp + b.ph) * 50,
            top: b.y + Math.cos(frame * b.sp * 0.8 + b.ph) * 50,
          }}
        />
      ))}
    </AbsoluteFill>
  );
};

/* ---------------- cabeçalho / rodapé ---------------- */
export const Header: React.FC<{scene: SceneData; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame, fps, config: springCfg(scene, {damping: 16, stiffness: 90, mass: 1})});
  return (
    <div
      style={{
        opacity: s,
        transform: `translateY(${(1 - s) * 40}px)`,
        textAlign: 'center',
      }}
    >
      <div
        style={{
          fontSize: TYPE.title,
          fontWeight: 900,
          lineHeight: 1.04,
          letterSpacing: -1,
          textTransform: 'uppercase',
          color: theme.text,
        }}
      >
        {scene.title}
      </div>
      <div style={{fontSize: TYPE.sub, fontWeight: 700, color: theme.sub, marginTop: 14}}>
        {scene.sub}
      </div>
    </div>
  );
};

const CaptionWord: React.FC<{w: Word; theme: Theme; cfg?: Required<SpringCfg>}> = ({w, theme, cfg}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const startF = Math.round((w.startMs / 1000) * fps);
  const age = frame - startF;
  const ms = (frame / fps) * 1000;
  const active = w.startMs <= ms && ms < w.endMs;
  const s = age < 0 ? 0 : spring({frame: age, fps, config: cfg ?? {damping: 16, stiffness: 180, mass: 1}});
  return (
    <span
      style={{
        fontSize: TYPE.caption,
        fontWeight: 800,
        lineHeight: 1.45,
        color: active ? theme.accent : theme.text,
        borderBottom: active ? `5px solid ${theme.accent}` : '5px solid transparent',
        paddingBottom: 2,
        opacity: age < 0 ? 0 : s,
        transform: `scale(${0.75 + 0.25 * s})`,
        display: 'inline-block',
      }}
    >
      {w.t}
    </span>
  );
};

export const Footer: React.FC<{scene: SceneData; idx: number; theme: Theme; total?: number}> = ({
  scene,
  idx,
  theme,
  total,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const count = total ?? (timingsData as unknown as {scenes: SceneData[]}).scenes.length;
  // Legenda por sintaxe: linhas balanceadas por frase, respiro entre frases.
  const captionLines: {words: Word[]; newSentence: boolean}[] = [];
  {
    const sents: Word[][] = [];
    let cur: Word[] = [];
    for (const w of scene.words) {
      cur.push(w);
      if (/[.!?]+$/.test(w.t)) {
        sents.push(cur);
        cur = [];
      }
    }
    if (cur.length) sents.push(cur);
    for (const sent of sents) {
      const totalChars = sent.reduce((a, w) => a + w.t.length + 1, 0);
      const n = Math.max(1, Math.ceil(totalChars / 28));
      const cum: number[] = [0];
      sent.forEach((w) => cum.push(cum[cum.length - 1] + w.t.length + 1));
      let start = 0;
      for (let li = 0; li < n; li++) {
        let end = sent.length;
        if (li < n - 1) {
          const target = (totalChars * (li + 1)) / n;
          let best = start + 1;
          let bestScore = Infinity;
          const STOP = new Set(['quando', 'e', 'mas', 'que', 'de', 'do', 'da', 'em', 'com', 'por', 'para', 'se', 'o', 'a', 'os', 'as', 'um', 'uma']);
          for (let k = start + 1; k <= sent.length - (n - li - 1); k++) {
            const bonus = /[,;:]$/.test(sent[k - 1].t) ? 4 : 0;
            const penalty = STOP.has(sent[k - 1].t.toLowerCase().replace(/[^a-zà-ÿ]/gi, '')) ? 10 : 0;
            const score = Math.abs(cum[k] - target) - bonus + penalty;
            if (score < bestScore) {
              bestScore = score;
              best = k;
            }
          }
          end = best;
        }
        captionLines.push({words: sent.slice(start, end), newSentence: li === 0});
        start = end;
      }
    }
  }
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      {/* Sem dots de progresso por design: nada de "bolinhas de slide". */}
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, maxWidth: 720}}>
        {captionLines.map((line, li) => (
          <div
            key={li}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'center',
              gap: '2px 13px',
              marginTop: line.newSentence && li > 0 ? 12 : 0,
            }}
          >
            {line.words.map((w, i) => (
              <CaptionWord key={i} w={w} theme={theme} cfg={springCfg(scene, {damping: 16, stiffness: 180, mass: 1})} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

/** Altura disponível do palco por cena (canvas − safe areas − cabeçalho − legenda − gaps).
 *  Todo visual informativo escala p/ caber nela via FitHeight — nunca estoura nem sobrepõe. */
export const StageContext = createContext(900);
export const VISUAL_HEIGHTS: Record<string, number> = {
  hook: 560, checklist: 460, 'morph-doc': 493, table: 650, cta: 560, stat: 330,
  'word-mask': 380, 'type-path': 340, 'letter-wave': 360,
  'storm-door': 520, fireplace: 500, 'object-hero': 430, graveyard: 500,
  'door-horror': 470, 'window-bird': 400, 'yarn-chase': 410, quote: 380, 'cta-wide': 320, 'peep-hero': 430, lottie: 430, rive: 430,
};
export const FitHeight: React.FC<{natural: number; children: React.ReactNode}> = ({natural, children}) => {
  const stageH = useContext(StageContext);
  const s = Math.min(1, stageH / natural);
  return (
    <div style={{transform: `scale(${s})`, display: 'flex', justifyContent: 'center', width: '100%'}}>
      {children}
    </div>
  );
};
function wrapCount(text: string, cpl: number) {
  const words = (text || '').split(/\s+/).filter(Boolean);
  if (!words.length) return 1;
  let lines = 1;
  let cur = 0;
  for (const w of words) {
    const add = w.length + (cur ? 1 : 0);
    if (cur && cur + add > cpl) {
      lines += 1;
      cur = w.length;
    } else {
      cur += add;
    }
  }
  return lines;
}
export function estimateStageH(
  scene: SceneData,
  canvasH: number,
  canvasW: number,
  padTop: number,
  padBottom: number,
  padSide: number
) {
  const availW = canvasW - padSide * 2;
  const headerH =
    wrapCount(scene.title, Math.floor(availW / 38)) * 66 + 14 + wrapCount(scene.sub, Math.floor(availW / 22)) * 44;
  let capLines = 0;
  let capSents = 0;
  let curChars = 0;
  let curLen = 0;
  for (const w of scene.words) {
    curChars += w.t.length + 1;
    curLen += 1;
    if (/[.!?]+$/.test(w.t)) {
      capSents += 1;
      capLines += Math.max(1, Math.ceil(curChars / 28));
      curChars = 0;
      curLen = 0;
    }
  }
  if (curLen) {
    capSents += 1;
    capLines += Math.max(1, Math.ceil(curChars / 28));
  }
  const footerH = capLines * 45 + Math.max(0, capLines - 1) * 6 + Math.max(0, capSents - 1) * 12;
  return Math.max(220, canvasH - padTop - padBottom - headerH - footerH - 72);
}

const Shell: React.FC<{scene: SceneData; idx: number; theme: Theme; format?: FormatKey; children: React.ReactNode}> = ({
  scene,
  idx,
  theme,
  format,
  children,
}) => {
  const {height: canvasH, width: canvasW} = useVideoConfig();
  const safe = FORMATS[format ?? DEFAULT_FORMAT].safe;
  const stageH = estimateStageH(scene, canvasH, canvasW, safe.top, safe.bottom, safe.left);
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
      <Header scene={scene} theme={theme} />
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
      <Footer scene={scene} idx={idx} theme={theme} />
    </AbsoluteFill>
  );
};

/* ---------------- visuais por tipo de cena ---------------- */
const HookVisual: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const envS = spring({frame: frame - 14, fps, config: {damping: 12, stiffness: 110}});
  const badges = [
    {Icon: PencilLine, color: theme.accent, ph: 0.5},
    {Icon: Table2, color: theme.blue, ph: 0.5 + (2 * Math.PI) / 3},
    {Icon: Mail, color: theme.blue, ph: 0.5 + (4 * Math.PI) / 3},
  ];
  return (
    <div style={{position: 'relative', width: 560, height: 560}}>
      {[0, 1].map((k) => {
        const p = ((frame + k * 45) % 90) / 90;
        return (
          <div
            key={k}
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 340,
              height: 340,
              border: `3px solid ${theme.blue}`,
              borderRadius: '50%',
              opacity: (1 - p) * 0.65,
              transform: `translate(-50%,-50%) scale(${1 + p * 0.8})`,
            }}
          />
        );
      })}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: `translate(-50%,-50%) scale(${envS})`,
        }}
      >
        <Mail size={TYPE.heroIcon} strokeWidth={1.3} color={theme.text} />
      </div>
      {badges.map(({Icon, color, ph}, i) => {
        const a = ph + frame * 0.008;
        const s = spring({frame: frame - (34 + i * 8), fps, config: {damping: 12}});
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              width: 98,
              height: 98,
              borderRadius: '50%',
              background: theme.surface,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 18px 40px rgba(0,0,0,0.35)',
              left: `calc(50% + ${Math.cos(a) * 205 - 49}px)`,
              top: `calc(50% + ${Math.sin(a) * 205 - 49}px)`,
              transform: `scale(${s})`,
            }}
          >
            <Icon size={50} strokeWidth={1.8} color={color} />
          </div>
        );
      })}
    </div>
  );
};

const ChecklistVisual: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const envS = spring({frame, fps, config: {damping: 14, stiffness: 100}});
  const bob = Math.sin(frame / 16) * 8;
  return (
    <div style={{width: '100%', maxWidth: 700, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{transform: `scale(${envS}) translateY(${bob}px)`, marginBottom: 44}}>
        <MailOpen size={150} strokeWidth={1.3} color={theme.text} />
      </div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 22, width: '100%'}}>
        {[0, 1, 2].map((i) => {
          const s = spring({frame: frame - (16 + i * 16), fps, config: {damping: 15, stiffness: 110}});
          const barS = spring({frame: frame - (26 + i * 16), fps, config: {damping: 20}});
          return (
            <div key={i} style={{position: 'relative'}}>
              <div
                style={{
                  background: theme.surface,
                  borderRadius: 26,
                  padding: '24px 28px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 20,
                  opacity: s,
                  transform: `translateX(${(1 - s) * -70}px)`,
                }}
              >
                <div
                  style={{
                    width: 54,
                    height: 54,
                    borderRadius: '50%',
                    background: theme.green,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Check size={30} strokeWidth={3.2} color="#FFFFFF" />
                </div>
                <div
                  style={{
                    flex: 1,
                    height: 16,
                    borderRadius: 8,
                    background: theme.blue,
                    opacity: 0.85,
                    transformOrigin: 'left center',
                    transform: `scaleX(${barS})`,
                  }}
                />
              </div>
              {i === 0 ? (
                <div
                  style={{
                    position: 'absolute',
                    top: -18,
                    right: 30,
                    background: theme.accent,
                    color: '#FFFFFF',
                    fontWeight: 900,
                    fontSize: 24,
                    padding: '8px 22px',
                    borderRadius: 999,
                    transform: `scale(${spring({frame: frame - 62, fps, config: {damping: 11}})})`,
                  }}
                >
                  TOP
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
};

const MorphDocVisual: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const lines = useMemo(() => {
    const rnd = mulberry32(4);
    return Array.from({length: 7}, (_, i) => {
      const y = 52 + i * 41;
      const messy = Array.from({length: 9}, (_, k) => [30 + k * 26, y + (rnd() - 0.5) * 15]);
      const clean = messy.map(([x]) => [x, y]);
      return {messy, clean};
    });
  }, []);
  const docS = spring({frame: frame - 6, fps, config: {damping: 15}});
  const sparkS = spring({frame: frame - 92, fps, config: {damping: 11}});
  const pencilFrame = interpolate(frame, [58, 92], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const lp = lines[3];
  const pi = Math.floor(pencilFrame * (lp.clean.length - 1));
  const px = lp.clean[pi][0] * (380 / 270);
  const py = lp.clean[pi][1] * (493 / 350);
  return (
    <div style={{position: 'relative', width: 380, transform: `scale(${docS})`}}>
      <svg viewBox="0 0 270 350" width={380} height={493}>
        <rect x={4} y={4} width={262} height={342} rx={18} fill={theme.surface} stroke={theme.muted} strokeWidth={2} />
        {lines.map((ln, i) => {
          const p = clamp01(spring({frame: frame - (12 + i * 5), fps, config: {damping: 20}}));
          const pts = ln.messy.map(([x, y], k) => {
            const cx = ln.clean[k][0];
            const cy = ln.clean[k][1];
            return `${x + (cx - x) * p},${y + (cy - y) * p}`;
          });
          return (
            <polyline
              key={i}
              points={pts.join(' ')}
              fill="none"
              stroke={mixColor('#A84E62', '#465FA8', p)}
              strokeWidth={6}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}
      </svg>
      <div style={{position: 'absolute', left: px - 14, top: py - 52, opacity: frame > 54 ? 1 : 0, transform: 'rotate(-24deg)'}}>
        <PencilLine size={56} color={theme.accent} strokeWidth={1.8} />
      </div>
      <div style={{position: 'absolute', right: -34, top: -28, transform: `scale(${sparkS})`}}>
        <Sparkles size={72} color={theme.accent} strokeWidth={1.6} />
      </div>
    </div>
  );
};

const TableVisual: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const text = 'resumo semanal » tabela';
  const nChars = Math.floor(
    interpolate(frame, [10, 50], [0, text.length], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'})
  );
  const bubbleS = spring({frame: frame - 6, fps, config: {damping: 13, stiffness: 120}});
  return (
    <div style={{width: '100%', maxWidth: 660, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{position: 'relative', transform: `scale(${bubbleS})`}}>
        <div
          style={{
            background: theme.surface,
            borderRadius: 32,
            padding: '24px 34px',
            color: theme.onSurface,
            fontSize: 38,
            fontWeight: 800,
            whiteSpace: 'nowrap',
          }}
        >
          {text.slice(0, nChars)}
          <span style={{opacity: frame % 30 < 15 ? 0.9 : 0.25}}>|</span>
        </div>
        <div
          style={{
            position: 'absolute',
            bottom: -12,
            left: 70,
            width: 26,
            height: 26,
            background: theme.surface,
            transform: 'rotate(45deg)',
          }}
        />
      </div>
      <div
        style={{
          marginTop: 54,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 12,
          width: '100%',
          maxWidth: 600,
        }}
      >
        {Array.from({length: 12}, (_, i) => {
          const s = spring({frame: frame - (44 + i * 4), fps, config: {damping: 11, stiffness: 160}});
          return (
            <div
              key={i}
              style={{
                height: 72,
                borderRadius: 18,
                background: i < 3 ? theme.accent : theme.surface,
                opacity: 0.97,
                transform: `scale(${s})`,
              }}
            />
          );
        })}
      </div>
      <div style={{marginTop: 44, display: 'flex', alignItems: 'flex-end', gap: 18, height: 150}}>
        {[54, 84, 104, 132].map((h, i) => {
          const s = spring({frame: frame - (80 + i * 7), fps, config: {damping: 16}});
          return (
            <div
              key={i}
              style={{
                width: 46,
                height: h,
                borderRadius: 12,
                background: i === 3 ? theme.accent : theme.blue,
                transformOrigin: 'bottom center',
                transform: `scaleY(${s})`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

const CtaVisual: React.FC<{theme: Theme}> = ({theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const confetti = useMemo(() => {
    const rnd = mulberry32(9);
    const cols = [theme.accent, '#FFD24D', theme.blue, '#FF6E96', theme.green];
    return Array.from({length: 70}, () => ({
      x: rnd() * 100,
      off: rnd() * 640,
      spd: 5 + rnd() * 6,
      spin: 0.1 + rnd() * 0.25,
      rot: rnd() * Math.PI,
      col: cols[Math.floor(rnd() * cols.length)],
      w: 10 + rnd() * 8,
    }));
  }, [theme]);
  const cards = [
    {Icon: Mail, color: theme.accent},
    {Icon: PencilLine, color: theme.blue},
    {Icon: Table2, color: theme.green},
  ];
  const btnS = spring({frame: frame - 38, fps, config: {damping: 12, stiffness: 140}});
  const pulse = frame > 56 ? 1 + 0.03 * Math.sin((frame - 56) / 6) : 1;
  return (
    <div style={{width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{display: 'flex', gap: 22}}>
        {cards.map(({Icon, color}, i) => {
          const s = spring({frame: frame - (8 + i * 9), fps, config: {damping: 12, stiffness: 130}});
          return (
            <div
              key={i}
              style={{
                width: 205,
                height: 275,
                borderRadius: 30,
                background: theme.surface,
                border: `6px solid ${color}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transform: `translateY(${(1 - s) * 60 + (i === 1 ? -14 : 0)}px) scale(${s})`,
                boxShadow: '0 24px 50px rgba(0,0,0,0.35)',
              }}
            >
              <Icon size={92} strokeWidth={1.5} color={theme.onSurface} />
            </div>
          );
        })}
      </div>
      <div
        style={{
          marginTop: 62,
          background: theme.accent,
          color: '#FFFFFF',
          fontSize: 44,
          fontWeight: 900,
          padding: '26px 58px',
          borderRadius: 999,
          transform: `scale(${btnS * pulse})`,
          boxShadow: '0 20px 44px rgba(0,0,0,0.35)',
        }}
      >
        COMENTA AÍ!
      </div>
      <div style={{position: 'relative', width: '100%', height: 0}}>
        {confetti.map((c, i) => {
          const y = ((frame * c.spd + c.off) % 470) - 60;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: `${c.x}%`,
                top: y - 220,
                width: c.w,
                height: c.w * 1.6,
                background: c.col,
                opacity: frame > 64 ? 0.95 : 0,
                transform: `rotate(${c.rot + frame * c.spin}rad)`,
                borderRadius: 3,
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

/* kinetic type (absorvido do Cinetic): palavra como palco, texto em trajetória, onda de letras */
const WordMaskVisual: React.FC<{scene: SceneData; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const cfg = springCfg(scene, {damping: 15, stiffness: 110, mass: 1});
  const words = (scene.text || scene.sub || scene.title || '').split(/\s+/).filter(Boolean);
  const keywords = words.filter((w) => w.replace(/[^\p{L}]/gu, '').length >= 3);
  const list = keywords.length ? keywords : words.length ? words : ['PALAVRA'];
  const idx = Math.floor(frame / 30) % list.length;
  const word = list[idx].toUpperCase();
  const local = frame % 30;
  const s = spring({frame: local, fps, config: cfg});
  const fs = word.length <= 4 ? 168 : word.length <= 7 ? 128 : 98;
  const blobs = useMemo(() => {
    const rnd = mulberry32(11);
    const cols = [theme.accent, theme.blue, theme.green, '#FFD24D'];
    return Array.from({length: 9}, (_, i) => ({
      x: rnd() * 680, y: rnd() * 340, r: 55 + rnd() * 95,
      sp: 0.012 + rnd() * 0.02, ph: rnd() * Math.PI * 2, col: cols[i % cols.length],
    }));
  }, [theme]);
  return (
    <svg viewBox="0 0 680 340" width={680} height={340}>
      <defs>
        <clipPath id="wm-clip">
          <text x={340} y={215} textAnchor="middle" fontSize={fs} fontWeight={900} fontFamily={fontFamily}>{word}</text>
        </clipPath>
      </defs>
      <rect x={10} y={60} width={660} height={220} rx={34} fill={theme.surface} opacity={0.55} />
      <g clipPath="url(#wm-clip)" transform={`translate(340 170) scale(${0.7 + 0.3 * s}) translate(-340 -170)`}>
        <rect x={0} y={0} width={680} height={340} fill={theme.surface} />
        {blobs.map((b, i) => (
          <circle key={i} cx={b.x + Math.sin(frame * b.sp + b.ph) * 55} cy={b.y + Math.cos(frame * b.sp * 0.8 + b.ph) * 40} r={b.r} fill={b.col} opacity={0.9} />
        ))}
      </g>
      <text x={340} y={215} textAnchor="middle" fontSize={fs} fontWeight={900} fontFamily={fontFamily} fill="none" stroke={theme.text} strokeWidth={2.5} opacity={0.85}>{word}</text>
    </svg>
  );
};

const TypePathVisual: React.FC<{scene: SceneData; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const cfg = springCfg(scene, {damping: 14, stiffness: 80, mass: 1});
  const text = (scene.text || scene.sub || scene.title || '').toUpperCase();
  const prog = clamp01(spring({frame: frame - 8, fps, config: cfg}));
  const P0 = [30, 250], C = [340, 60], P2 = [650, 250];
  const bx = (1 - prog) ** 2 * P0[0] + 2 * (1 - prog) * prog * C[0] + prog ** 2 * P2[0];
  const by = (1 - prog) ** 2 * P0[1] + 2 * (1 - prog) * prog * C[1] + prog ** 2 * P2[1];
  const ease = prog * prog * (3 - 2 * prog);
  const fs = text.length > 22 ? 34 : text.length > 14 ? 46 : 52;
  const estLen = text.length * fs * 0.64;
  const finalOff = Math.max(-18, Math.min(18, 50 - (estLen / 690) * 50));
  const startOff = -45 + ease * (finalOff + 45);
  return (
    <svg viewBox="0 0 680 340" width={680} height={340}>
      <defs>
        <path id="tp-arc" d="M30 250 Q340 60 650 250" fill="none" />
      </defs>
      <use href="#tp-arc" fill="none" stroke={theme.muted} strokeWidth={3} strokeDasharray="2 10" opacity={0.6} />
      <path d="M30 250 Q340 60 650 250" fill="none" stroke={theme.accent} strokeWidth={6} strokeLinecap="round"
        strokeDasharray={690} strokeDashoffset={690 * (1 - ease)} />
      <text fontSize={fs} fontWeight={900} fontFamily={fontFamily} fill={theme.text} letterSpacing={2}>
        <textPath href="#tp-arc" startOffset={`${startOff}%`}>{text}</textPath>
      </text>
      <circle cx={bx} cy={by} r={13} fill={theme.accent} stroke={theme.text} strokeWidth={4} opacity={prog > 0.02 && prog < 0.98 ? 1 : 0} />
    </svg>
  );
};

const LetterWaveVisual: React.FC<{scene: SceneData; theme: Theme}> = ({scene, theme}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const cfg = springCfg(scene, {damping: 13, stiffness: 120, mass: 1});
  const text = scene.text || scene.title || '';
  const size = text.length > 18 ? 52 : 72;
  const vowels = new Set('AEIOUÁÉÍÓÚÂÊÔÃÕ'.split(''));
  return (
    <div style={{width: '100%', maxWidth: 700, textAlign: 'center', lineHeight: 1.12, padding: '20px 10px'}}>
      {text.split('').map((ch, i) => {
        if (ch === ' ') return <span key={i} style={{display: 'inline-block', width: '0.35em'}} />;
        const s = spring({frame: frame - i * 3, fps, config: cfg});
        const wave = Math.sin(frame / 7 - i * 0.55) * 10 * clamp01(s);
        return (
          <span
            key={i}
            style={{
              display: 'inline-block',
              fontSize: size,
              fontWeight: 900,
              color: vowels.has(ch.toUpperCase()) ? theme.accent : theme.text,
              opacity: clamp01(s),
              transform: `translateY(${(1 - clamp01(s)) * 46 + wave}px) rotate(${(1 - clamp01(s)) * -8}deg) scale(${0.6 + 0.4 * clamp01(s)})`,
            }}
          >
            {ch}
          </span>
        );
      })}
    </div>
  );
};

const SceneVisual: React.FC<{scene: SceneData; theme: Theme}> = ({scene, theme}) => {
  let content: React.ReactNode;
  switch (scene.visual) {
    case 'checklist':
      content = <ChecklistVisual theme={theme} />;
      break;
    case 'morph-doc':
      content = <MorphDocVisual theme={theme} />;
      break;
    case 'table':
      content = <TableVisual theme={theme} />;
      break;
    case 'cta':
      content = <CtaVisual theme={theme} />;
      break;
    case 'word-mask':
      content = <WordMaskVisual scene={scene} theme={theme} />;
      break;
    case 'type-path':
      content = <TypePathVisual scene={scene} theme={theme} />;
      break;
    case 'letter-wave':
      content = <LetterWaveVisual scene={scene} theme={theme} />;
      break;
    default:
      content = <HookVisual theme={theme} />;
  }
  return <FitHeight natural={VISUAL_HEIGHTS[scene.visual] ?? 560}>{content}</FitHeight>;
};

/* ---------------- composição ---------------- */
export const TutorialVideo: React.FC<{themeName?: string; format?: FormatKey; data?: SceneData[]}> = ({themeName = 'dark', format, data}) => {
  const theme = THEMES[themeName] ?? THEMES.dark;
  const scenes = data ?? (timingsData as unknown as {scenes: SceneData[]}).scenes;
  return (
    <AbsoluteFill style={{fontFamily}}>
      <Background theme={theme} />
      <Audio src={staticFile('narration.wav')} />
      <Audio src={staticFile('music.wav')} loop volume={0.16} />
      <Audio src={staticFile('sfx.wav')} volume={0.8} />
      {scenes.map((scene, i) => (
        <Sequence key={i} from={scene.startFrame} durationInFrames={scene.durFrames}>
          <Shell scene={scene} idx={i} theme={theme} format={format}>
            <SceneVisual scene={scene} theme={theme} />
          </Shell>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
