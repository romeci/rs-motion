import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import ernestoRig from '../../assets/chibi/ernesto-rig.json';
import claraRig from '../../assets/chibi/clara-rig.json';
import biduRig from '../../assets/chibi/bidu-rig.json';
export type ElencoTestProps = {lines?: Line[]; totalFrames?: number; audioFile?: string};
export const elencoMetadata = ({props}: {props: ElencoTestProps}) => ({durationInFrames: props.totalFrames || 499});
import {CatFigure, ChibiFigure, type ChibiRig, type Gesture} from './ChibiFigure';

const FONT = "'Baloo 2', 'Arial Rounded MT Bold', Arial, sans-serif";
const smooth01 = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

type Line = {speaker: string; text: string; gesture: string; startFrame: number; durFrames: number;
  words: {t: string; startMs: number; endMs: number}[]; amps: number[]};

/** Teste do elenco novo (Ernesto + Clara + Bidu gato) no padrão Beatriz v3:
 * os três no palco, cada um fala/gestualiza na sua vez, gato acena a patinha. */
export const ElencoTest: React.FC<ElencoTestProps> = ({lines = [], audioFile = 'elenco-test.wav'}) => {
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
  const ampAt = (i: number) => (curIdx === i && curLine ? curLine.amps[Math.min(curLocal, curLine.amps.length - 1)] ?? 0 : 0);
  const envAt = (i: number) => {
    if (curIdx !== i || !curLine) return 0;
    const lt = t - curLine.startFrame / fps;
    const dur = curLine.durFrames / fps;
    return smooth01(lt / 0.28) * smooth01((dur - lt) / 0.3);
  };
  const tLine = curLine ? curLocal / fps : 0;
  const localMs = curLine ? (curLocal / fps) * 1000 : 0;

  const ernestoGesture: Gesture = curIdx === 0 ? 'wave' : curIdx === 2 ? 'point' : 'idle';
  const ernestoEnv = curIdx === 0 ? envAt(0) : curIdx === 2 ? envAt(2) : 0;

  return (
    <AbsoluteFill style={{fontFamily: FONT, background: 'linear-gradient(#6FA3DC 0%, #A8C8EE 62%, #DCEBF9 100%)', overflow: 'hidden'}}>
      {lines.length > 0 && audioFile ? <Audio src={staticFile(audioFile)} /> : null}
      <div style={{position: 'absolute', left: '4%', right: '4%', bottom: '9%', height: '7%', background: 'rgba(84,140,90,0.55)', borderRadius: '50%'}} />
      <div style={{position: 'absolute', top: '4%', left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.88)', color: '#fff', fontSize: W * 0.032, fontWeight: 900, letterSpacing: 2, padding: `${H * 0.008}px ${W * 0.03}px`, borderRadius: 999}}>
          ELENCO — TESTE DE RIG
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: '12%', display: 'flex', justifyContent: 'center', alignItems: 'flex-end'}}>
        <div style={{width: '40%', transform: `scale(${1 + 0.18 * Math.max(envAt(0), envAt(2))})`, transformOrigin: '50% 100%', zIndex: curIdx === 0 || curIdx === 2 ? 3 : 1}}>
          <ChibiFigure rig={ernestoRig as unknown as ChibiRig} gesture={ernestoGesture} env={ernestoEnv} amp={curIdx === 0 || curIdx === 2 ? ampAt(curIdx) : 0} t={t} tLine={tLine} />
        </div>
        <div style={{width: '40%', marginLeft: '-6%', marginRight: '-6%', transform: `scale(${1 + 0.18 * envAt(1)})`, transformOrigin: '50% 100%', zIndex: curIdx === 1 ? 3 : 2}}>
          <ChibiFigure rig={claraRig as unknown as ChibiRig} gesture={curIdx === 1 ? 'point' : 'idle'} env={envAt(1)} amp={ampAt(1)} t={t} tLine={tLine} />
        </div>
        <div style={{width: '40%', transform: `scale(${1 + 0.18 * envAt(2)})`, transformOrigin: '50% 100%', zIndex: curIdx === 2 ? 3 : 1}}>
          <CatFigure rig={biduRig as unknown as ChibiRig} env={envAt(2)} amp={ampAt(2)} t={t} />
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
