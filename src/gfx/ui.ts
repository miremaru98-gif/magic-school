import Phaser from 'phaser';
import { Pixmap, body, dither, rng } from './pixmap';

// 판타지풍 UI 재료: 양피지, 금테 두른 잉크빛 판, 가죽 버튼, 룬 돌, 장식 화살표, 유리 구슬.

export const INK = '#3b2412';
export const GOLD = 0xc8a050;

function frame(fill: (x: number, y: number) => number, rimOuter: number, rimGold: number, rimInner: number, corner: number): Pixmap {
  const s = 24;
  const pm = new Pixmap(s, s);
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const d = Math.min(x, y, s - 1 - x, s - 1 - y);
      let c: number;
      if (d === 0) c = rimOuter;
      else if (d === 1) c = rimGold;
      else if (d === 2) c = rimInner;
      else c = fill(x, y);
      // 둥근 모서리
      const cx = Math.min(x, s - 1 - x);
      const cy = Math.min(y, s - 1 - y);
      if (cx + cy < 1) continue;
      pm.set(x, y, c);
    }
  // 모서리 금 장식 (마름모)
  for (const [ox, oy] of [[3, 3], [s - 4, 3], [3, s - 4], [s - 4, s - 4]]) {
    pm.set(ox, oy, corner);
    pm.set(ox + 1, oy, rimGold);
    pm.set(ox - 1, oy, rimGold);
    pm.set(ox, oy + 1, rimGold);
    pm.set(ox, oy - 1, rimGold);
  }
  return pm;
}

function arrowGlyph(c: number, hi: number, outline: number): Pixmap {
  // 고전풍 화살촉: 미늘 달린 촉 + 짧은 깃
  const rows = [
    '......o......',
    '.....oho.....',
    '....ohhco....',
    '...ohhccco...',
    '..ohhcccccO..',
    '.ohhcccccccO.',
    'oooooohcOoooo',
    '.....ohcO....',
    '.....ohcO....',
    '....ohhccO...',
    '....ohcccO...',
    '.....ohcO....',
    '......oO.....',
  ];
  const pm = new Pixmap(13, 13);
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === 'o' || ch === 'O') pm.set(x, y, outline);
      else if (ch === 'h') pm.set(x, y, hi);
      else if (ch === 'c') pm.set(x, y, c);
    }
  });
  return pm;
}

export function makeUi(scene: Phaser.Scene) {
  if (scene.textures.exists('ui_parch')) return;
  const r = rng(9);
  frame(
    (x, y) => {
      const n = r();
      return n < 0.12 ? 0xdcc595 : n > 0.96 ? 0xf6ead0 : dither(x, y, 0.1) ? 0xe2cf9e : 0xead9ac;
    },
    0x2a170a, 0xb8893a, 0x6a4420, 0xf0d890,
  ).toTexture(scene, 'ui_parch');
  frame(() => (r() < 0.06 ? 0x1c1834 : 0x161228), 0x05040c, GOLD, 0x3a2c18, 0xf0d890).toTexture(scene, 'ui_ink');
  frame((x, y) => (y < 12 ? (dither(x, y, 0.3) ? 0x5a3622 : 0x4e2e1c) : dither(x, y, 0.3) ? 0x3e2416 : 0x442818), 0x120804, GOLD, 0x2a1408, 0xf0d890).toTexture(scene, 'ui_btn');
  frame((x, y) => (y < 12 ? 0x7a4a2c : 0x643c24), 0x120804, 0xf0d890, 0x3a1e0c, 0xffffff).toTexture(scene, 'ui_btn_down');

  // 룬 돌 (방향 버튼)
  const stone = new Pixmap(46, 46);
  body(stone, (x, y) => {
    const dx = Math.max(0, Math.abs(x + 0.5 - 23) - 14);
    const dy = Math.max(0, Math.abs(y + 0.5 - 23) - 14);
    return dx * dx + dy * dy <= 64;
  }, { hi: 0xa8a4b4, base: 0x7c7888, mid: 0x646072, shadow: 0x4a4658, outline: 0x16141e });
  // 돌 표면 얼룩·금
  for (let i = 0; i < 60; i++) {
    const x = 6 + r() * 34;
    const y = 6 + r() * 34;
    stone.set(x, y, r() > 0.5 ? 0x6e6a7c : 0x8a8698);
  }
  for (let i = 0; i < 6; i++) stone.set(9 + i, 34 + (i % 2), 0x4a4658);
  stone.toTexture(scene, 'ui_stone');

  arrowGlyph(0x4a4658, 0x5e5a6c, 0x26222e).toTexture(scene, 'arrow_carved');
  arrowGlyph(0xe8b840, 0xfff0a0, 0x5a3a10).toTexture(scene, 'arrow_gold');
  arrowGlyph(0x6a4a2a, 0x8a6a40, 0x3b2412).toTexture(scene, 'arrow_ink');
  arrowGlyph(0xd84a3a, 0xff9a80, 0x4a0e08).toTexture(scene, 'arrow_red');

  // 유리 구슬
  const orb = new Pixmap(14, 14);
  body(orb, (x, y) => (x + 0.5 - 7) ** 2 + (y + 0.5 - 7) ** 2 <= 30, { hi: 0xd8f4ff, base: 0x6ab8f0, mid: 0x3a88d0, shadow: 0x2a5aa0, outline: 0x0a1a3a });
  orb.set(4, 4, 0xffffff);
  orb.set(5, 4, 0xffffff);
  orb.set(4, 5, 0xffffff);
  orb.toTexture(scene, 'orb');
  const empty = new Pixmap(14, 14);
  for (let y = 0; y < 14; y++)
    for (let x = 0; x < 14; x++) {
      const d = (x + 0.5 - 7) ** 2 + (y + 0.5 - 7) ** 2;
      if (d <= 30 && d > 20) empty.set(x, y, 0x5a4a2a);
      else if (d <= 20) empty.set(x, y, 0x120e1e);
    }
  empty.toTexture(scene, 'orb_empty');

  // 1px 흰 점 (파티클·막대용)
  const px = new Pixmap(2, 2);
  px.rect(0, 0, 2, 2, 0xffffff);
  px.toTexture(scene, 'px');
}
