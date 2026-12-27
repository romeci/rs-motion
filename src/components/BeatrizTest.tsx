import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {SkinnedFigure, BdRig} from './SkinnedFigure';
import rigData from '../../assets/bonedry-src/beatriz-test.bd2d.json';
import bonesData from '../../assets/bonedry-src/beatriz.bones.json';
import testData from '../data/beatriz-test.json';

const rig = rigData as unknown as BdRig;
const mouthParts: string[] = (bonesData as {mouth_parts?: string[]}).mouth_parts ?? [];
const FONT = "'Baloo 2', 'Arial Rounded MT Bold', Arial, sans-serif";

type Word = {t: string; startMs: number; endMs: number};
type Line = {text: string; gesture: string; startFrame: number; durFrames: number; words: Word[]; amps: number[]};

/** Teste de UM personagem: físico validado + rig BoneDry (FK) + gestos por
 * fala + boca sincronizada pelo envelope RMS + karaokê (beatriz-test.json). */
export const BeatrizTest: React.FC = () => {
  const frame = useCurrentFrame();
  const {width: W, height: H} = useVideoConfig();
  const lines = testData.lines as Line[];
  let line: Line | null = null;
  let amp = 0;
  for (const l of lines) {
    const local = frame - l.startFrame;
    if (local >= 0 && local < l.durFrames) {
      line = l;
      amp = l.amps[Math.min(local, l.amps.length - 1)] ?? 0;
      break;
    }
  }
  const localMs = line ? ((frame - line.startFrame) / 30) * 1000 : 0;
  return (
    <AbsoluteFill style={{fontFamily: FONT, background: 'linear-gradient(#6FA3DC 0%, #A8C8EE 62%, #DCEBF9 100%)', overflow: 'hidden'}}>
      <Audio src={staticFile('beatriz-test.wav')} />
      {/* chão */}
      <div style={{position: 'absolute', left: '8%', right: '8%', bottom: '10%', height: '7%', background: 'rgba(84,140,90,0.55)', borderRadius: '50%'}} />
      <div style={{position: 'absolute', top: '4%', left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(12,14,34,0.88)', color: '#fff', fontSize: W * 0.032, fontWeight: 900, letterSpacing: 2, padding: `${H * 0.008}px ${W * 0.03}px`, borderRadius: 999}}>
          BEATRIZ — TESTE DE RIG
        </div>
      </div>
      <div style={{position: 'absolute', left: 0, right: 0, bottom: '11%', display: 'flex', justifyContent: 'center'}}>
        <SkinnedFigure rig={rig} height={H * 0.74} frame={frame} mouthParts={mouthParts} mouthAmp={amp} />
      </div>
      {/* legenda karaokê da fala atual */}
      <div style={{position: 'absolute', left: '6%', right: '6%', bottom: '3.5%', display: 'flex', justifyContent: 'center'}}>
        <div style={{backgroundColor: 'rgba(10,12,30,0.82)', borderRadius: 18, padding: `${H * 0.012}px ${W * 0.035}px`, maxWidth: '92%', textAlign: 'center'}}>
          {line ? (
            <span style={{color: '#fff', fontSize: W * 0.042, fontWeight: 800, lineHeight: 1.25}}>
              {line.words.length
                ? line.words.map((w, i) => (
                    <span key={i} style={{color: localMs >= w.startMs && localMs < w.endMs ? '#FFD94D' : '#fff'}}>
                      {w.t}{' '}
                    </span>
                  ))
                : line.text}
            </span>
          ) : (
            <span style={{color: '#fff', fontSize: W * 0.042, fontWeight: 800}}>…</span>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
};
