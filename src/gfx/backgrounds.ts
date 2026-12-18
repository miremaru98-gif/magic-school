import Phaser from 'phaser';
import { Pixmap, body, dither, mix, rng } from './pixmap';

// 전투 배경 (360×300). 임시 도트지만 층을 나눠 깊이감을 낸다.

const W = 360;
const H = 300;

function sky(pm: Pixmap, top: number, bottom: number, y0: number, y1: number) {
  for (let y = y0; y < y1; y++) {
    const t = (y - y0) / (y1 - y0);
    const steps = 7;
    const band = Math.floor(t * steps);
    const frac = t * steps - band;
    for (let x = 0; x < W; x++) {
      const k = band + (dither(x, y, frac) ? 1 : 0);
      pm.set(x, y, mix(top, bottom, Math.min(1, k / steps)));
    }
  }
}

function treeLine(pm: Pixmap, r: () => number, baseY: number, amp: number, color: number, step: number, light?: number) {
  let x = -10;
  while (x < W + 10) {
    const w = step * (0.7 + r() * 0.8);
    const h = amp * (0.6 + r() * 0.6);
    const cx = x + w / 2;
    for (let yy = 0; yy < h + 40; yy++) {
      const y = baseY - h + yy;
      const t = yy / h;
      const half = t < 1 ? (w / 2) * Math.min(1, t * 1.25) : w / 2;
      for (let xx = Math.floor(cx - half); xx <= cx + half; xx++) {
        const edge = Math.abs(xx - cx) > half - 1.5;
        if (edge && !dither(xx, y, 0.5)) continue;
        let c = color;
        if (light !== undefined && xx < cx - half * 0.3 && t < 0.9 && dither(xx, y, 0.35)) c = light;
        pm.set(xx, y, c);
      }
    }
    x += w * 0.7;
  }
}

function canopy(pm: Pixmap, r: () => number, cx: number, cy: number, rad: number) {
  const pal = { hi: 0x6a9a48, base: 0x3f6e34, mid: 0x30582a, shadow: 0x223f20, outline: 0x10200e };
  const blobs: [number, number, number][] = [];
  for (let i = 0; i < 9; i++) blobs.push([cx + (r() - 0.5) * rad * 2, cy + (r() - 0.5) * rad, rad * (0.4 + r() * 0.35)]);
  const layer = new Pixmap(W, H);
  body(layer, (x, y) => blobs.some(([bx, by, br]) => (x - bx) ** 2 + (y - by) ** 2 <= br * br), pal);
  // 잎 질감
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (layer.alpha(x, y) && (x * 7 + y * 13) % 11 === 0) layer.set(x, y, 0x2a4a26);
  pm.draw(layer, 0, 0);
}

function trunk(pm: Pixmap, x: number, top: number, bottom: number, w: number) {
  const layer = new Pixmap(W, H);
  body(layer, (px, py) => py >= top && py <= bottom && px >= x - w / 2 - (py > bottom - 8 ? (py - bottom + 8) * 0.8 : 0) && px <= x + w / 2 + (py > bottom - 8 ? (py - bottom + 8) * 0.8 : 0), {
    hi: 0x8a6a48, base: 0x5c4430, mid: 0x4a3626, shadow: 0x33251a, outline: 0x140c08,
  });
  for (let y = top; y < bottom; y += 4) layer.set(x - 1 + ((y / 4) % 3), y, 0x33251a);
  pm.draw(layer, 0, 0);
}

function grass(pm: Pixmap, r: () => number, y0: number, base: number, dark: number, light: number) {
  for (let y = y0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const n = r();
      pm.set(x, y, n < 0.08 ? dark : n > 0.94 ? light : base);
    }
}

function forest(dusk: boolean): Pixmap {
  const pm = new Pixmap(W, H);
  const r = rng(dusk ? 77 : 42);
  sky(pm, dusk ? 0x2a1e48 : 0x274a6a, dusk ? 0xe0905a : 0xd8e0b0, 0, 150);
  treeLine(pm, r, 150, 40, dusk ? 0x4a3a60 : 0x587890, 26);
  treeLine(pm, r, 168, 46, dusk ? 0x34304a : 0x3e5e64, 30, dusk ? 0x4a3a60 : 0x587890);
  // 안개
  for (let y = 140; y < 180; y++) for (let x = 0; x < W; x++) if (dither(x, y, 0.25 - Math.abs(y - 160) / 100)) pm.set(x, y, dusk ? 0xc88a70 : 0xc8d8c0, 120);
  // 바닥
  grass(pm, r, 176, 0x4a7a36, 0x3a6a2c, 0x6a9a48);
  // 가운데 흙 공터
  for (let y = 176; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = ((x - 200) / 150) ** 2 + ((y - 228) / 40) ** 2;
      if (d < 1 && (d < 0.8 || dither(x, y, (1 - d) * 5))) {
        const n = r();
        pm.set(x, y, n < 0.1 ? 0x6a5034 : n > 0.95 ? 0xa88a60 : 0x87683f);
      }
    }
  // 작은 돌
  for (let i = 0; i < 14; i++) {
    const x = 70 + r() * 260;
    const y = 200 + r() * 50;
    pm.set(x, y, 0xb8b0a0);
    pm.set(x + 1, y, 0x8a8478);
    pm.set(x, y + 1, 0x6a6458);
  }
  // 나무 줄기와 잎 (양옆 틀)
  trunk(pm, 22, 30, 200, 14);
  trunk(pm, 330, 20, 196, 16);
  trunk(pm, 290, 90, 172, 7);
  trunk(pm, 66, 100, 178, 6);
  canopy(pm, r, 20, 20, 52);
  canopy(pm, r, 340, 14, 56);
  canopy(pm, r, 290, 80, 24);
  canopy(pm, r, 66, 90, 20);
  // 빛 줄기
  for (let y = 0; y < 230; y++)
    for (let x = 0; x < W; x++) {
      const k = (x - y * 0.55 + 400) % 120;
      if (k > 60 && k < 72 && dither(x, y, 0.18)) pm.set(x, y, dusk ? 0xffc890 : 0xfff2c0, 90);
    }
  // 앞쪽 풀잎
  for (let i = 0; i < 90; i++) {
    const x = r() * W;
    const h = 4 + r() * 9;
    const lean = (r() - 0.5) * 3;
    for (let j = 0; j < h; j++) pm.set(x + (lean * j) / h, H - 1 - j, j > h - 3 ? 0x6a9a48 : 0x2f5a28);
  }
  // 꽃
  for (let i = 0; i < 10; i++) {
    const x = r() * W;
    const y = 250 + r() * 45;
    const c = [0xf0e070, 0xe890c0, 0xf4f0f0][i % 3];
    pm.set(x, y, c);
    pm.set(x + 1, y, c);
    pm.set(x, y - 1, c);
  }
  vignette(pm);
  return pm;
}

function yard(): Pixmap {
  const pm = new Pixmap(W, H);
  const r = rng(5);
  sky(pm, 0x2a4a78, 0xb8c8d8, 0, 70);
  // 먼 성탑
  for (const [x, w, h] of [[60, 18, 50], [120, 24, 64], [250, 20, 56], [300, 16, 44]] as const) {
    pm.rect(x, 70 - h, w, h, 0x5a6480);
    for (let i = 0; i < w / 2; i++) pm.rect(x + i, 70 - h - (w / 2 - i) * 1.2, w - i * 2, 2, 0x4a5470);
    pm.rect(x + w / 2 - 1, 70 - h + 12, 2, 4, 0xffd890);
  }
  // 돌담
  for (let y = 60; y < 170; y++)
    for (let x = 0; x < W; x++) {
      const row = Math.floor((y - 60) / 10);
      const off = row % 2 ? 12 : 0;
      const mortar = (y - 60) % 10 === 0 || (x + off) % 24 === 0;
      const n = r();
      let c = mortar ? 0x3a3a44 : n < 0.1 ? 0x6a6a74 : n > 0.93 ? 0x9a9aa4 : 0x80808a;
      if (!mortar && (y - 60) % 10 === 1) c = 0x9a9aa4;
      if (!mortar && (y - 60) % 10 === 9) c = 0x5a5a64;
      pm.set(x, y, c);
    }
  // 담쟁이와 이끼
  for (let i = 0; i < 400; i++) {
    const x = r() * W;
    const y = 60 + r() * 110 * r();
    pm.set(x, y + 100 * (r() > 0.6 ? 1 : 0), 0x4a7a36);
  }
  // 횃불 받침
  for (const x of [80, 280]) {
    pm.rect(x, 110, 4, 14, 0x3a2a1a);
    pm.rect(x - 1, 104, 6, 6, 0xffa030);
    pm.rect(x, 102, 4, 4, 0xffe070);
  }
  // 다진 흙 바닥
  for (let y = 170; y < H; y++)
    for (let x = 0; x < W; x++) {
      const n = r();
      pm.set(x, y, n < 0.08 ? 0x7a6044 : n > 0.95 ? 0xc0a478 : 0x9e8258);
    }
  // 과녁 원
  for (let y = 170; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.sqrt(((x - 200) / 110) ** 2 + ((y - 226) / 34) ** 2);
      if (Math.abs(d - 1) < 0.03 || Math.abs(d - 0.6) < 0.04) pm.set(x, y, 0xe8dcc0);
    }
  vignette(pm);
  return pm;
}

function vignette(pm: Pixmap) {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const d = Math.max(Math.abs(x - W / 2) / (W / 2), Math.abs(y - H / 2) / (H / 2));
      if (d > 0.82 && dither(x, y, (d - 0.82) * 3)) pm.set(x, y, 0x000000, 70);
    }
}

export function makeBackgrounds(scene: Phaser.Scene) {
  if (scene.textures.exists('bg_forest')) return;
  forest(false).toTexture(scene, 'bg_forest');
  forest(true).toTexture(scene, 'bg_forest_dusk');
  yard().toTexture(scene, 'bg_yard');
}
