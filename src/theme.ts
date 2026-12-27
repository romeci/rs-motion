// Design tokens — troque o tema aqui (ou via --props) p/ qualquer segmento.
export type Theme = {
  name: string;
  bg0: string;
  bg1: string;
  blobA: string;
  blobB: string;
  text: string;
  sub: string;
  surface: string;
  onSurface: string;
  accent: string;
  blue: string;
  green: string;
  muted: string;
};

export const THEMES: Record<string, Theme> = {
  dark: {
    name: 'dark',
    bg0: '#0E1026',
    bg1: '#281840',
    blobA: 'rgba(255,140,40,0.34)',
    blobB: 'rgba(90,155,230,0.32)',
    text: '#FFFFFF',
    sub: 'rgba(200,210,240,0.92)',
    surface: '#FFFFFF',
    onSurface: '#28325A',
    accent: '#FF8C28',
    blue: '#5A9BE6',
    green: '#2EC478',
    muted: 'rgba(170,180,216,0.75)',
  },
  light: {
    name: 'light',
    bg0: '#F6F3EC',
    bg1: '#ECE7DA',
    blobA: 'rgba(255,140,40,0.30)',
    blobB: 'rgba(90,155,230,0.28)',
    text: '#171631',
    sub: 'rgba(23,22,49,0.72)',
    surface: '#FFFFFF',
    onSurface: '#28325A',
    accent: '#F2760A',
    blue: '#3D7BD6',
    green: '#1FA35F',
    muted: 'rgba(23,22,49,0.55)',
  },
  bold: {
    name: 'bold',
    bg0: '#FF5A00',
    bg1: '#FF8C28',
    blobA: 'rgba(255,255,255,0.28)',
    blobB: 'rgba(20,20,46,0.22)',
    text: '#FFFFFF',
    sub: 'rgba(255,255,255,0.92)',
    surface: '#FFFFFF',
    onSurface: '#28325A',
    accent: '#14142E',
    blue: '#14142E',
    green: '#0C7A43',
    muted: 'rgba(255,255,255,0.72)',
  },
};

export type FormatKey = 'short' | 'story' | 'square';
export const FORMATS: Record<FormatKey, {width: number; height: number; label: string}> = {
  short: {width: 1080, height: 1920, label: '9:16 shorts/reels'},
  story: {width: 1920, height: 1080, label: '16:9 histórias/apresentações'},
  square: {width: 1080, height: 1080, label: '1:1 feed'},
};

/**
 * Safe area Instagram 1080x1920: topo 150, direita 162, base 380.
 * Padding lateral SIMÉTRICO (70px) p/ o conteúdo ficar CENTRADO no canvas;
 * as larguras máximas dos componentes (<=700px) mantêm a borda direita
 * em <=890px < 918px (início da zona dos botões do IG).
 */
export const SAFE = {top: 170, right: 70, bottom: 380, left: 70};
export const RADIUS = 26;
export const TYPE = {
  title: 63,
  sub: 36,
  caption: 31,
  cardIcon: 74,
  heroIcon: 170,
};
