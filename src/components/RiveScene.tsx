import React from 'react';
import {staticFile} from 'remotion';
import {RemotionRiveCanvas} from '@remotion/rive';

/**
 * Cena Rive (@remotion/rive): personagem profissional com rig esquelético,
 * sincronizado por frame. Arquivo em public/rive/<arquivo>.riv (licença e
 * crédito por arquivo em public/rive/LICENSES.md — CC BY exige atribuição).
 * `animation` = nome da animação LINEAR interna do .riv (a lista varia por
 * arquivo; state machines interativas não são dirigidas por este componente).
 */
export const RiveScene: React.FC<{file: string; animation?: string; height?: number; artboard?: string}> = ({
  file,
  animation,
  height = 430,
  artboard,
}) => (
  <div style={{display: 'flex', justifyContent: 'center', width: '100%'}}>
    <RemotionRiveCanvas
      src={staticFile(`rive/${file}.riv`)}
      animation={animation}
      artboard={artboard}
      fit="contain"
      alignment="center"
      style={{width: height * 1.4, maxWidth: '100%', height}}
    />
  </div>
);
