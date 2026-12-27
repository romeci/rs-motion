import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import beatrizRig from '../../assets/chibi/beatriz-rig.json';
import ernestoRig from '../../assets/chibi/ernesto-rig.json';
import claraRig from '../../assets/chibi/clara-rig.json';
import liaRig from '../../assets/chibi/lia-rig.json';
import biduRig from '../../assets/chibi/bidu-rig.json';
export type ElencoVideoProps = {lines?: Line[]; totalFrames?: number; audioFile?: string};
export const elencoVideoMetadata = ({props}: {props: ElencoVideoProps}) => ({durationInFrames: props.totalFrames || 613});
import {CatFigure, ChibiFigure, type ChibiRig, type Gesture} from './ChibiFigure';

const FONT = "'Baloo 2', 'Arial Rounded MT Bold', Arial, sans-serif";
const smooth01 = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

type Line = {speaker: string; text: string; gesture: string; startFrame: number; durFrames: number;
  words: {t: string; startMs: number; endMs: number}[]; amps: number[]};

const NAMES = ['Beatriz', 'Ernesto', 'Clara', 'Lia', 'Bidu'];
const IDX: Record<string, number> = {beatriz: 0, ernesto: 1, clara: 2, lia: 3, bidu: 4};
const TOPY = [26, 30, 4, 265, 470];

/** Vídeo do elenco: os 5 no palco em tamanho proporcional (base alinhada),
 * cada um fala e gestualiza na sua vez; o Bidu acena a patinha. Sem zoom —
 * o destaque de quem fala é a etiqueta acesa. */
export const ElencoVideo: React.FC<ElencoVideoProps> = ({lines = [], audioFile = 'elenco-final.wav'}) => {
  const frame = useCurrentFrame();
  const {width: W, height: H, fps} = useVideoConfig();

  const t = frame / fps;

  let curIdx = -1;
  let curLine: Line | null = null;
  let curLocal = 0;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    const local = frame - l.startFrame;
    if (local >= 0 && local < l.durFrames) { curIdx = i; curLine = l; curLocal = local; break; }
  }
  const envAt = (i: number) => {
    if (curIdx !== i || !curLine) return 0;
    const lt = t - curLine.startFrame / fps;
    const dur = curLine.durFrames / fps;
    return smooth01(lt / 0.28) * smooth01((dur - lt) / 0.3);
  };
  const ampAt = (i: number) => (curIdx === i && curLine ? curLine.amps[Math.min(curLocal, curLine.amps.length - 1)] ?? 0 : 0);
  const tLine = curLine ? curLocal / fps : 0;
  const localMs = curLine ? (curLocal / fps) * 1000 : 0;

  const speakerIdx = curLine ? (IDX[curLine.speaker] ?? -1) : -1;
  const gestureOf = (fig: number): Gesture => {
    if (!curLine || speakerIdx !== fig) return 'idle';
    if (curLine.gesture === 'cat') return fig === 2 ? 'point' : 'idle';
    return (curLine.gesture as Gesture) || 'idle';
  };
  const envOf = (fig: number) => (curLine && speakerIdx === fig ? envAt(curIdx) : 0);
  const ampOf = (fig: number) => (curLine && speakerIdx === fig ? ampAt(curIdx) : 0);
  const catEnv = curLine?.gesture === 'cat' ? envAt(curIdx) : 0;
  const catAmp = curLine?.gesture === 'cat' ? ampAt(curIdx) : 0;
  const activeFig = curLine?.gesture === 'cat' ? 4 : speakerIdx;

  const unit = (W * 0.30) / 700;
  const feetFromBottom = H * 0.14 + 39 * unit;
  const headTopPct = (topY: number) => 100 - ((feetFromBottom + (881 - topY) * unit) / H) * 100;
  const centers = [11, 29, 50, 71, 90];

  const rigs = [beatrizRig, ernestoRig, claraRig, liaRig] as unknown as ChibiRig[];

  return (
    <AbsoluteFill style={{fontFamily: FONT, background: 'linear-gradient(#6FA3DC 0%, #A8C8EE 62%, #DCEBF9 100%)', overflow: 'hidden'}}>
      {lines.length > 0 && audioFile ? <Audio src={staticFile(audioFile)} /> : null}
      <div style={{position: 'absolute', top: '4%', left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.88)', color: '#fff', fontSize: W * 0.032, fontWeight: 900, letterSpacing: 2, padding: `${H * 0.008}px ${W * 0.03}px`, borderRadius: 999}}>
          ELENCO DA VILA ESPERANÇA
        </div>
      </div>
      <div style={{position: 'absolute', left: '3%', right: '3%', bottom: `${(feetFromBottom / H) * 100}%`, height: 3, background: 'rgba(20,26,48,0.45)'}} />
      <div style={{position: 'absolute', left: '4%', right: '4%', bottom: '10.5%', height: '6%', background: 'rgba(84,140,90,0.45)', borderRadius: '50%'}} />
      {NAMES.map((n, i) => (
        <div key={n} style={{position: 'absolute', top: `${headTopPct(TOPY[i]) - 4.0}%`, left: `${centers[i]}%`, transform: 'translateX(-50%)', zIndex: 5}}>
          <div style={{backgroundColor: activeFig === i ? '#FFD94D' : 'rgba(12,14,34,0.85)', color: activeFig === i ? '#14182E' : '#fff', fontSize: W * 0.022, fontWeight: 900, padding: `${H * 0.004}px ${W * 0.014}px`, borderRadius: 999, whiteSpace: 'nowrap'}}>
            {n}
          </div>
        </div>
      ))}
      <div style={{position: 'absolute', left: 0, right: 0, bottom: '14%', display: 'flex', justifyContent: 'center', alignItems: 'flex-end'}}>
        {rigs.map((rig, i) => (
          <div key={i} style={{width: '30%', marginLeft: i === 0 ? 0 : '-9%', zIndex: activeFig === i ? 4 : i}}>
            <ChibiFigure rig={rig} gesture={gestureOf(i)} env={envOf(i)} amp={ampOf(i)} t={t} tLine={tLine} />
          </div>
        ))}
        <div style={{width: '30%', marginLeft: '-9%', zIndex: activeFig === 4 ? 4 : 4}}>
          <CatFigure rig={biduRig as unknown as ChibiRig} env={catEnv} amp={catAmp} t={t} />
        </div>
      </div>
      <div style={{position: 'absolute', left: '6%', right: '6%', bottom: '3.5%', display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(10,12,30,0.82)', borderRadius: 18, padding: `${H * 0.012}px ${W * 0.035}px`, maxWidth: '92%', textAlign: 'center'}}>
          {curLine ? (
            <span style={{color: '#fff', fontSize: W * 0.042, fontWeight: 800, lineHeight: 1.25}}>
              {curLine.words.length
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
    </AbsoluteFill>
  );
};
