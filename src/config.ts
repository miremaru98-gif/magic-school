// 기준 해상도: 세로 360×640. 기기의 실제 픽셀 기준 정수배로만 확대해 도트가 뭉개지지 않게 한다.
export const BASE_W = 360;
export const BASE_H = 640;

export const FONT = 'Galmuri11';
export const FONT_SMALL = 'Galmuri9';
export const FONT_TITLE = 'Galmuri14';

export const COLORS = {
  night: 0x0b0a16,
  text: '#f4ead0',
  textDim: '#a89a7a',
  ink: '#3b2412',
  inkDim: '#7a5a38',
  gold: '#f0d080',
  red: '#e0604a',
  green: '#8ae07a',
};

/** 실제 기기 픽셀 기준 정수 배율 → CSS 확대값 */
export function deviceZoom(): number {
  const dpr = window.devicePixelRatio || 1;
  const z = Math.max(1, Math.floor(Math.min((window.innerWidth * dpr) / BASE_W, (window.innerHeight * dpr) / BASE_H)));
  return z / dpr;
}
