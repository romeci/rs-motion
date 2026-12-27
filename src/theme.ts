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

export type FormatKey = 'reels' | 'tiktok' | 'ytshorts' | 'storyig' | 'youtube' | 'feed45' | 'square';
export type FormatSpec = {
  width: number;
  height: number;
  label: string;
  safe: {top: number; right: number; bottom: number; left: number};
  source: string;
};
/**
 * Padrões oficiais por plataforma (detalhes e fontes em docs/FORMATOS.md).
 * DEFAULT de todo vídeo gerado: `reels` (Instagram Reels 1080×1920).
 * Safe = padding do Shell: laterais simétricos p/ conteúdo CENTRADO; a base
 * maior nos verticais reserva a UI da plataforma (descrição/botões).
 */
export const FORMATS: Record<FormatKey, FormatSpec> = {
  reels: {
    width: 1080, height: 1920, label: 'Instagram Reels 9:16 — PADRÃO',
    safe: {top: 170, right: 70, bottom: 380, left: 70},
    source: 'https://help.instagram.com/1038071743007909',
  },
  tiktok: {
    width: 1080, height: 1920, label: 'TikTok 9:16',
    safe: {top: 220, right: 70, bottom: 360, left: 70},
    source: 'https://support.tiktok.com/en/uploading-and-editing/uploading-to-tiktok/video-specs',
  },
  ytshorts: {
    width: 1080, height: 1920, label: 'YouTube Shorts 9:16',
    safe: {top: 160, right: 70, bottom: 320, left: 70},
    source: 'https://support.google.com/youtube/answer/12779649',
  },
  storyig: {
    width: 1080, height: 1920, label: 'Instagram Stories 9:16 tela cheia',
    safe: {top: 210, right: 70, bottom: 260, left: 70},
    source: 'https://help.instagram.com/1038071743007909',
  },
  youtube: {
    width: 1920, height: 1080, label: 'YouTube 16:9',
    safe: {top: 80, right: 110, bottom: 120, left: 110},
    source: 'https://support.google.com/youtube/answer/1722171',
  },
  feed45: {
    width: 1080, height: 1350, label: 'Feed Instagram 4:5 (grade corta o centro 1:1)',
    safe: {top: 60, right: 70, bottom: 70, left: 70},
    source: 'https://help.instagram.com/1631821640426723',
  },
  square: {
    width: 1080, height: 1080, label: 'Feed quadrado 1:1',
    safe: {top: 60, right: 70, bottom: 60, left: 70},
    source: 'https://help.instagram.com/1631821640426723',
  },
};
export const DEFAULT_FORMAT: FormatKey = 'reels';
export const SAFE = FORMATS.reels.safe;
export const RADIUS = 26;
export const TYPE = {
  title: 63,
  sub: 36,
  caption: 31,
  cardIcon: 74,
  heroIcon: 170,
};
