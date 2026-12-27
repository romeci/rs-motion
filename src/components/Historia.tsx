import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {CatFigure, ChibiFigure, type ChibiRig, type Gesture} from './ChibiFigure';

const FONT = "'Baloo 2', 'Arial Rounded MT Bold', Arial, sans-serif";
const smooth01 = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

export type StoryLine = {speaker: string; text: string; gesture: string; startFrame: number; durFrames: number;
  words: {t: string; startMs: number; endMs: number}[]; amps: number[]; volume?: number; muted?: boolean};
export type HistoriaProps = {lines?: StoryLine[]; totalFrames?: number; audioFile?: string; title?: string; names?: Record<string, string>};

export const historiaMetadata = ({props}: {props: HistoriaProps}) => ({
  durationInFrames: props.totalFrames || 600,
  fps: 30,
  width: 1080,
  height: 1920,
});

const ORDER = ['beatriz', 'ernesto', 'clara', 'lia', 'bidu'];

/** História genérica: lê falas/personagens por props (qualquer projeto criado
 * no dashboard) e desenha cada falante com seu rig (public/rigs/<id>.json,
 * gerado por tools/chibi_generic.py). Sem rig -> só legenda/voz, sem boneco. */
export const Historia: React.FC<HistoriaProps> = ({lines = [], audioFile = '', title = 'HISTÓRIA', names = {}}) => {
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
  const envAt = (i: number) => {
    if (curIdx !== i || !curLine) return 0;
    const lt = t - curLine.startFrame / fps;
    const dur = curLine.durFrames / fps;
    return smooth01(lt / 0.28) * smooth01((dur - lt) / 0.3);
  };
  const ampAt = (i: number) => (curIdx === i && curLine ? curLine.amps[Math.min(curLocal, curLine.amps.length - 1)] ?? 0 : 0);
  const tLine = curLine ? curLocal / fps : 0;
  const localMs = curLine ? (curLocal / fps) * 1000 : 0;

  const figIds = [...new Set(lines.map((l) => l.speaker))]
    .sort((a, b) => {
      const ia = ORDER.indexOf(a), ib = ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    })
    .slice(0, 5);
  const figW = figIds.length <= 2 ? 46 : figIds.length === 3 ? 38 : 30;
  const unit = (W * (figW / 100)) / 700;
  const feetFromBottom = H * 0.14 + 39 * unit;
  const topOf = (rig: ChibiRig | null) => (rig && rig.bones && rig.bones.head ? 26 : 200);

  return (
    <AbsoluteFill style={{fontFamily: FONT, background: 'linear-gradient(#6FA3DC 0%, #A8C8EE 62%, #DCEBF9 100%)', overflow: 'hidden'}}>
      {audioFile && lines.length > 0 ? <Audio src={staticFile(audioFile)} /> : null}
      <div style={{position: 'absolute', top: '4%', left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.88)', color: '#fff', fontSize: W * 0.032, fontWeight: 900, letterSpacing: 2, padding: `${H * 0.008}px ${W * 0.03}px`, borderRadius: 999}}>
          {title}
        </div>
      </div>
      <div style={{position: 'absolute', left: '3%', right: '3%', bottom: `${(feetFromBottom / H) * 100}%`, height: 3, background: 'rgba(20,26,48,0.45)'}} />
      <div style={{position: 'absolute', left: '4%', right: '4%', bottom: '10.5%', height: '6%', background: 'rgba(84,140,90,0.45)', borderRadius: '50%'}} />
      {figIds.map((sp, i) => {
        const rig = rigs[sp];
        const speaking = curLine?.speaker === sp;
        const headTopPct = 100 - ((feetFromBottom + (881 - topOf(rig)) * unit) / H) * 100;
        const center = figIds.length === 1 ? 50 : 12 + (76 * i) / Math.max(1, figIds.length - 1);
        return rig ? (
          <div key={sp} style={{position: 'absolute', top: `${headTopPct - 4}%`, left: `${center}%`, transform: 'translateX(-50%)', zIndex: 5}}>
            <div style={{backgroundColor: speaking ? '#FFD94D' : 'rgba(12,14,34,0.85)', color: speaking ? '#14182E' : '#fff', fontSize: W * 0.022, fontWeight: 900, padding: `${H * 0.004}px ${W * 0.014}px`, borderRadius: 999, whiteSpace: 'nowrap'}}>
              {names[sp] || sp}
            </div>
          </div>
        ) : null;
      })}
      <div style={{position: 'absolute', left: 0, right: 0, bottom: '14%', display: 'flex', justifyContent: 'center', alignItems: 'flex-end'}}>
        {figIds.map((sp, i) => {
          const rig = rigs[sp];
          if (!rig) return null;
          const speaking = curLine?.speaker === sp;
          const env = speaking ? envAt(curIdx) : 0;
          const amp = speaking ? ampAt(curIdx) : 0;
          const gesture = (speaking ? (curLine?.gesture as Gesture) : 'idle') || 'idle';
          const isCat = !!(rig.bones && rig.bones.paw_R);
          return (
            <div key={sp} style={{width: `${figW}%`, marginLeft: i === 0 ? 0 : figIds.length > 3 ? '-9%' : '-4%', zIndex: speaking ? 4 : i}}>
              {isCat ? (
                <CatFigure rig={rig} env={speaking ? envAt(curIdx) : 0} amp={amp} t={t} />
              ) : (
                <ChibiFigure rig={rig} gesture={gesture} env={env} amp={amp} t={t} tLine={tLine} />
              )}
            </div>
          );
        })}
      </div>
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
    </AbsoluteFill>
  );
};
