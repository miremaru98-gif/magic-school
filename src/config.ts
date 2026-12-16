// 기준 해상도: 세로 180×320. 화면에 맞춰 정수배로만 확대해 도트가 뭉개지지 않게 한다.
export const BASE_W = 180;
export const BASE_H = 320;

export const FONT = 'Galmuri11';
export const FONT_SMALL = 'Galmuri9';

export const COLORS = {
  night: 0x0b0f24,
  sky: 0x161b3d,
  lake: 0x1c2f5e,
  lakeLight: 0x3c5fa8,
  star: 0xfff2b3,
  tower: 0x0e1230,
  window: 0xffcf6e,
  text: '#f4efe1',
  textDim: '#8a90b8',
};

export function integerZoom(): number {
  const z = Math.floor(Math.min(window.innerWidth / BASE_W, window.innerHeight / BASE_H));
  return Math.max(1, z);
}
