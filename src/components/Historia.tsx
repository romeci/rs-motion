import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {CatFigure, ChibiFigure, type ChibiRig, type Gesture} from './ChibiFigure';

const FONT = "'Baloo 2', 'Arial Rounded MT Bold', Arial, sans-serif";
const smooth01 = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

export type StoryLine = {speaker: string; text: string; gesture: string; startFrame: number; durFrames: number;
  words: {t: string; startMs: number; endMs: number}[]; amps: number[]; volume?: number; muted?: boolean; cenario?: string; fx?: string; titulo?: string; objetos?: string[]};
export type HistoriaProps = {lines?: StoryLine[]; totalFrames?: number; audioFile?: string; title?: string; names?: Record<string, string>; hideCaptions?: boolean};

export const historiaMetadata = ({props}: {props: HistoriaProps}) => ({
  durationInFrames: props.totalFrames || 600,
  fps: 30,
  width: 1080,
  height: 1920,
});

const BG: Record<string, string> = {
  dia: 'linear-gradient(#6FA3DC 0%, #A8C8EE 62%, #DCEBF9 100%)',
  noite: 'linear-gradient(#141a33 0%, #232a4d 60%, #3d4468 100%)',
  jardim: 'linear-gradient(#7db3e8 0%, #bcd9f5 60%, #dcefd9 100%)',
  casa: 'linear-gradient(#7a5a44 0%, #96765c 60%, #b08d6d 100%)',
  floresta: 'linear-gradient(#33523e 0%, #4a6b50 60%, #6b8a66 100%)',
};

/** Cenário animado por cena: céu, sol/nuvens à deriva, colina, cerca, roseira,
 * árvores; casa com telhado/janelas/porta; noite com lua+estrelas; floresta
 * em camadas. As nuvens andam com o frame (parallax leve). */
const ScenarioBg: React.FC<{name: string; frame: number}> = ({name, frame}) => {
  const cloudX = (frame * 0.35) % 1300 - 120;
  const base = {position: 'absolute', inset: 0, width: '100%', height: '100%'} as React.CSSProperties;
  if (name === 'noite') return (
    <svg style={base} viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice">
      <circle cx="830" cy="300" r="90" fill="#f5f3ce" /><circle cx="788" cy="268" r="80" fill="#232a4d" />
      <g fill="#cfd6ff">{[...Array(28)].map((_, i) => (<circle key={i} cx={60 + ((i * 173) % 960)} cy={60 + ((i * 289) % 750)} r={(i % 3) + 2} opacity={0.5 + ((i * 7) % 5) / 10} />))}</g>
      <path d="M0 1420 Q540 1280 1080 1420 L1080 1920 L0 1920 Z" fill="#1d2440" />
      <g fill="#141a2e"><rect x="150" y="1230" width="220" height="180" /><path d="M120 1240 L260 1150 L400 1240 Z" /></g>
      <rect x="240" y="1330" width="46" height="80" fill="#ffd98a" opacity=".8" />
    </svg>
  );
  if (name === 'jardim') return (
    <svg style={base} viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice">
      <circle cx="180" cy="260" r="110" fill="#ffe9a3" />
      <g fill="#ffffff" opacity=".85">
        <ellipse cx={140 + cloudX * 0.12} cy="330" rx="150" ry="46" /><ellipse cx={700 + cloudX * 0.2} cy="230" rx="180" ry="54" />
      </g>
      <path d="M0 1500 Q540 1340 1080 1500 L1080 1920 L0 1920 Z" fill="#5da75a" />
      <g fill="#2e6b34"><circle cx="150" cy="1400" r="150" /><circle cx="930" cy="1360" r="180" /></g>
      <g fill="#7a4a2b"><rect x="120" y="1470" width="26" height="180" /><rect x="300" y="1490" width="26" height="170" /><rect x="760" y="1500" width="26" height="170" /><rect x="940" y="1480" width="26" height="180" /><rect x="80" y="1520" width="920" height="18" /></g>
      <g>
        <circle cx="420" cy="1620" r="86" fill="#2e6b34" /><circle cx="500" cy="1580" r="70" fill="#35793d" />
        {[[400, 1590], [450, 1560], [495, 1600], [430, 1640], [480, 1520]].map(([x, y], i) => (<circle key={i} cx={x} cy={y} r="15" fill="#d94f70" />))}
      </g>
      <g fill="#f2d16b"><circle cx="240" cy="1720" r="12" /><circle cx="660" cy="1760" r="12" /><circle cx="840" cy="1700" r="12" /><circle cx="560" cy="1740" r="12" /></g>
    </svg>
  );
  if (name === 'casa') return (
    <svg style={base} viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice">
      <rect x="0" y="1180" width="1080" height="740" fill="#00000028" />
      <rect x="120" y="700" width="840" height="560" fill="#00000030" />
      <path d="M60 720 L540 470 L1020 720 Z" fill="#00000040" />
      <rect x="250" y="820" width="240" height="300" fill="#ffd98a" opacity=".85" />
      <rect x="590" y="820" width="240" height="300" fill="#ffd98a" opacity=".65" />
      <rect x="480" y="950" width="130" height="310" fill="#5d3a22" />
      <circle cx="580" cy="1110" r="12" fill="#ffd98a" />
      <rect x="370" y="780" width="340" height="90" rx="10" fill="#00000030" />
    </svg>
  );
  if (name === 'floresta') return (
    <svg style={base} viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice">
      <g opacity=".55" fill="#24402f">{[60, 260, 470, 680, 890].map((x, i) => (<g key={i}><path d={`M${x} 620 L${x + 130} 1180 L${x - 130} 1180 Z`} /><rect x={x - 24} y="1180" width="48" height="280" fill="#4a3320" /></g>))}</g>
      <g>{[150, 380, 620, 850].map((x, i) => (<g key={i}><path d={`M${x} 780 L${x + 110} 1280 L${x - 110} 1280 Z`} fill={i % 2 ? '#24402f' : '#1d3a2a'} /><rect x={x - 22} y="1280" width="44" height="260" fill="#4a3320" /></g>))}</g>
      <path d="M0 1500 Q540 1400 1080 1500 L1080 1920 L0 1920 Z" fill="#2c4a34" />
    </svg>
  );
  return (
    <svg style={base} viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice">
      <circle cx="180" cy="260" r="110" fill="#ffe9a3" />
      <g fill="#ffffff" opacity=".85"><ellipse cx={140 + cloudX * 0.12} cy="330" rx="150" ry="46" /><ellipse cx={700 + cloudX * 0.2} cy="230" rx="180" ry="54" /></g>
      <path d="M0 1500 Q540 1340 1080 1500 L1080 1920 L0 1920 Z" fill="#7ab87a" />
    </svg>
  );
};

// Métrica do mundo (unidades do viewBox; adulto = 855 ≈ 1,6 m; rosto chibi ~340 larg.):
// chapéu de sol Ø350 (1,0× o rosto; aba passa um pouco das bochechas) · porta de jardim
// 430×650 · Bidu sentado ~250 alt. · chave ~45 · carta ~120 larg. · lamparina ~135 alt.
// Objeto fora disso = miniatura ou gigante errado.
const hatSVG = (x: number, y: number, rot: number, s = 1) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s})`}>
    <ellipse cx="0" cy="0" rx="175" ry="80" fill="#e8c33c" stroke="#33231B" strokeWidth="6" />
    <path d="M-95 0 C-82 -128 82 -128 95 0 Z" fill="#e8c33c" stroke="#33231B" strokeWidth="6" />
    <rect x="-95" y="-34" width="190" height="30" fill="#b45a32" />
  </g>
);

/** Objetos da história em cena (o que a fala menciona, aparece): chapéu voando
 * e pousando na roseira, porta do jardim, Bidu espiando, lamparina, vento… */
const ObjLayer: React.FC<{names: string[]; frame: number; sceneLocal: number; durFrames: number}> = ({names, frame, sceneLocal, durFrames}) => {
  if (!names.length) return null;
  const has = (n: string) => names.includes(n);
  const prog = Math.min(1, sceneLocal / Math.max(1, durFrames * 0.97));
  const hx = 150 + prog * (880 - 150);
  const hy = 560 - Math.sin(prog * Math.PI) * 300 + prog * (1330 - 560);
  return (
    <svg style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice">
      {has('roseira') ? (
        <g transform="translate(880 1770) scale(1.45) translate(-880 -1770)">
          <rect x="838" y="1620" width="26" height="150" fill="#5d3a22" />
          <circle cx="830" cy="1560" r="120" fill="#2e6b34" /><circle cx="930" cy="1520" r="95" fill="#35793d" /><circle cx="880" cy="1640" r="105" fill="#2e6b34" />
          {[[800, 1500], [870, 1460], [930, 1560], [840, 1600], [900, 1660], [790, 1580]].map(([x, y], i) => (<circle key={i} cx={x} cy={y} r="17" fill={i % 2 ? '#d94f70' : '#e87a9a'} stroke="#33231B" strokeWidth="3" />))}
        </g>
      ) : null}
      {has('sombra') ? <path d="M800 1420 C860 1380 940 1400 955 1480 C965 1540 930 1600 860 1610 C790 1620 740 1550 760 1480 C765 1455 780 1435 800 1420 Z" fill="#141824" opacity=".88" transform="translate(855 1560) scale(1.6) translate(-855 -1560)" /> : null}
      {has('porta') ? (
        <g>
          <rect x="104" y="950" width="34" height="800" fill="#7a4a2b" />
          <rect x="540" y="950" width="34" height="800" fill="#7a4a2b" />
          <g transform="rotate(-24 140 1750)">
            <rect x="140" y="1060" width="400" height="690" fill="#8a5a35" stroke="#33231B" strokeWidth="6" />
            <rect x="140" y="1180" width="400" height="34" fill="#6e4525" /><rect x="140" y="1420" width="400" height="34" fill="#6e4525" /><rect x="140" y="1640" width="400" height="34" fill="#6e4525" />
          </g>
        </g>
      ) : null}
      {has('vento') ? (
        <g fill="none" stroke="#ffffff" strokeWidth="9" strokeLinecap="round" opacity=".75" strokeDasharray="46 30" strokeDashoffset={-frame * 3}>
          <path d="M40 420 C340 340 620 500 1040 400" /><path d="M-60 640 C300 560 640 720 1120 620" /><path d="M80 860 C380 790 700 930 1140 840" />
        </g>
      ) : null}
      {has('chapeu-voando') ? hatSVG(hx, hy, -18 + prog * 30, 1) : null}
      {has('chapeu-roseira') ? hatSVG(880, 1330, -14, 1) : null}
      {has('chapeu-mao') ? hatSVG(735, 1530, 16, 0.95) : null}
      {has('chapeu') && !has('chapeu-roseira') && !has('chapeu-mao') && !has('chapeu-voando') ? hatSVG(845, 1745, -8, 1) : null}
      {has('bidu') ? (
        <g transform="translate(839 1700) scale(0.72) translate(-839 -1700)">
          <ellipse cx="838" cy="1620" rx="95" ry="105" fill="#C98A5B" stroke="#33231B" strokeWidth="5" />
          <path d="M736 1600 L752 1492 L810 1564 Z" fill="#8a5a3b" stroke="#33231B" strokeWidth="4" strokeLinejoin="round" />
          <path d="M868 1564 L926 1492 L942 1600 Z" fill="#8a5a3b" stroke="#33231B" strokeWidth="4" strokeLinejoin="round" />
          <path d="M758 1578 L765 1522 L790 1558 Z" fill="#e87a9a" />
          <path d="M888 1558 L913 1522 L920 1578 Z" fill="#e87a9a" />
          <ellipse cx="839" cy="1662" rx="52" ry="36" fill="#FBE8C8" />
          <ellipse cx="806" cy="1602" rx="11" ry="15" fill="#14100E" /><ellipse cx="872" cy="1602" rx="11" ry="15" fill="#14100E" />
          <ellipse cx="839" cy="1646" rx="17" ry="12" fill="#14100E" />
          <path d="M839 1658 L839 1672 M839 1672 Q822 1688 806 1678 M839 1672 Q856 1688 872 1678" stroke="#7A3B12" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      ) : null}
      {has('lamparina') ? (
        <g>
          <circle cx="300" cy="1450" r="120" fill="#ffd98a" opacity=".35" />
          <rect x="268" y="1400" width="64" height="105" rx="10" fill="#33231B" />
          <rect x="282" y="1422" width="36" height="60" rx="8" fill="#ffd98a" />
          <path d="M300 1400 C284 1372 316 1372 300 1400" fill="none" stroke="#33231B" strokeWidth="7" />
        </g>
      ) : null}
      {has('carta') ? (
        <g transform="translate(255 1575) rotate(-12) scale(0.72) translate(-255 -1575)">
          <rect x="170" y="1520" width="170" height="115" rx="8" fill="#fffaf0" stroke="#33231B" strokeWidth="5" />
          <path d="M170 1528 L255 1595 L340 1528" fill="none" stroke="#33231B" strokeWidth="4" />
        </g>
      ) : null}
      {has('chave') ? (
        <g transform="translate(325 1545) rotate(24) scale(0.55) translate(-325 -1545)" stroke="#b45a32" strokeWidth="13" fill="none" strokeLinecap="round">
          <circle cx="265" cy="1495" r="30" /><path d="M292 1518 L372 1598" /><path d="M348 1574 L378 1566 M362 1588 L392 1580" />
        </g>
      ) : null}
    </svg>
  );
};

/** História cênica: cada fala é uma CENA — cenário próprio animado, câmera
 * com zoom suave, falante entra em quadro (slide+fade), age (gesto/boca) e
 * a legenda karaokê acompanha. Título de parte quando a fala traz titulo. */
export const Historia: React.FC<HistoriaProps> = ({lines = [], audioFile = '', title = 'HISTÓRIA', names = {}, hideCaptions = false}) => {
  const frame = useCurrentFrame();
  const {width: W, height: H, fps} = useVideoConfig();
  const t = frame / fps;
  const [rigs, setRigs] = useState<Record<string, ChibiRig | null>>({});
  const [handle] = useState(() => delayRender('carregando rigs dos personagens'));

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const speakers = [...new Set(lines.map((l) => l.speaker))];
      const out: Record<string, ChibiRig | null> = {};
      await Promise.all(speakers.map(async (sp) => {
        try {
          const r = await fetch(staticFile(`rigs/${sp}.json`));
          out[sp] = r.ok ? (await r.json()) as ChibiRig : null;
        } catch {
          out[sp] = null;
        }
      }));
      if (!cancelled) {
        setRigs(out);
        continueRender(handle);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  let curIdx = -1;
  let curLine: StoryLine | null = null;
  let curLocal = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const local = frame - l.startFrame;
    if (local >= 0 && local < l.durFrames) { curIdx = i; curLine = l; curLocal = local; break; }
  }
  const localMs = curLine ? (curLocal / fps) * 1000 : 0;
  const cenario = curLine?.cenario || 'dia';
  const sceneLocal = curLine ? curLocal : 0;
  const enter = spring({frame: sceneLocal, fps, config: {damping: 22, stiffness: 90, mass: 0.7}});
  const camScale = 1.05 + 0.05 * Math.min(1, sceneLocal / 240);
  const env = curLine ? smooth01(sceneLocal / fps / 0.28) * smooth01(((curLine.durFrames / fps) - sceneLocal / fps) / 0.3) : 0;
  const amp = curLine ? curLine.amps[Math.min(curLocal, curLine.amps.length - 1)] ?? 0 : 0;
  const speakerRig = curLine ? rigs[curLine.speaker] : null;
  const isCat = !!(speakerRig && speakerRig.bones && speakerRig.bones.paw_R);

  return (
    <AbsoluteFill style={{fontFamily: FONT, background: BG[cenario] || BG.dia, overflow: 'hidden'}}>
      <ScenarioBg name={cenario} frame={frame} />
      <ObjLayer names={curLine?.objetos || []} frame={frame} sceneLocal={sceneLocal} durFrames={curLine ? curLine.durFrames : 90} />
      {audioFile && lines.length > 0 ? <Audio src={staticFile(audioFile)} /> : null}
      <div style={{position: 'absolute', top: '4%', left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.88)', color: '#fff', fontSize: W * 0.032, fontWeight: 900, letterSpacing: 2, padding: `${H * 0.008}px ${W * 0.03}px`, borderRadius: 999}}>
          {title}
        </div>
      </div>
      {curLine && speakerRig ? (
        <div style={{
          position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', justifyContent: 'center',
          paddingBottom: '12%', opacity: enter,
          transform: `translateX(${(1 - enter) * -90}px) translateY(${Math.sin(frame / 9) * 4}px) scale(${camScale})`,
        }}>
          <div style={{width: isCat ? '52%' : '58%'}}>
            {isCat ? (
              <CatFigure rig={speakerRig} env={env} amp={amp} t={t} />
            ) : (
              <ChibiFigure rig={speakerRig} gesture={(curLine.gesture as Gesture) || 'idle'} env={env} amp={amp} t={t} tLine={curLocal / fps} />
            )}
          </div>
          {(curLine.objetos || []).includes('chapeu-cabeca') ? (
            <svg style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} viewBox="0 0 1080 1920" preserveAspectRatio="xMidYMid slice">
              {hatSVG(540, 1028, -6, 1.08)}
            </svg>
          ) : null}
        </div>
      ) : null}
      {curLine && speakerRig ? (
        <div style={{position: 'absolute', top: '10.5%', left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: enter}}>
          <div style={{backgroundColor: '#FFD94D', color: '#14182E', fontSize: W * 0.03, fontWeight: 900, padding: `${H * 0.006}px ${W * 0.03}px`, borderRadius: 999}}>
            {names[curLine.speaker] || curLine.speaker}
          </div>
        </div>
      ) : null}
      {hideCaptions ? null : (
      <div style={{position: 'absolute', left: '6%', right: '6%', bottom: '3.5%', display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(10,12,30,0.82)', borderRadius: 18, padding: `${H * 0.012}px ${W * 0.035}px`, maxWidth: '92%', textAlign: 'center'}}>
          {curLine ? (
            <span style={{color: '#fff', fontSize: W * 0.042, fontWeight: 800, lineHeight: 1.25}}>
              {curLine.words && curLine.words.length
                ? curLine.words.map((w, i) => (
                    <span key={i} style={{color: localMs >= w.startMs && localMs < w.endMs ? '#FFD94D' : '#fff'}}>{w.t} </span>
                  ))
                : curLine.text}
            </span>
          ) : (
            <span style={{color: '#fff', fontSize: W * 0.042, fontWeight: 800}}>…</span>
          )}
        </div>
      </div>
      )}
    </AbsoluteFill>
  );
};
