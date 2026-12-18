import Phaser from 'phaser';
import { Pixmap, any, body, dither, ellipse, mix, polygon, rng } from './pixmap';

// 임시 캐릭터·몬스터 도트 (원래 크기 1배로 쓴다).

function slime(w: number, h: number, seed: number, angry: boolean): Pixmap {
  const pm = new Pixmap(w, h);
  const cx = w / 2;
  const rx = w / 2 - 2;
  const ry = h - 6;
  const base = h - 3;
  // 아래가 납작한 물방울 모양
  const shape = (x: number, y: number) => {
    const t = (base - y) / ry;
    if (t < 0 || t > 1) return false;
    const half = rx * Math.sqrt(Math.max(0, 1 - t * t * t)) * (1 - 0.15 * t);
    return Math.abs(x + 0.5 - cx) <= half;
  };
  body(pm, shape, { hi: 0xc8f08a, base: 0x6dbb4a, mid: 0x4f9a3c, shadow: 0x33702e, outline: 0x17301a });
  const r = rng(seed);
  // 등에 낀 이끼 얼룩
  for (let i = 0; i < w / 3; i++) {
    const x = Math.floor(cx + (r() - 0.5) * rx * 1.4);
    const y = Math.floor(base - ry * (0.55 + r() * 0.4));
    if (!shape(x, y)) continue;
    const s = 1 + Math.floor(r() * (w / 18));
    for (let j = -s; j <= s; j++)
      for (let k = -s; k <= s; k++) if (shape(x + j, y + k) && j * j + k * k <= s * s && dither(x + j, y + k, 0.7)) pm.set(x + j, y + k, 0x2f5a2a);
  }
  // 반사광
  const hx = Math.floor(cx - rx * 0.45);
  const hy = Math.floor(base - ry * 0.72);
  const hs = Math.max(2, Math.floor(w / 14));
  for (let i = 0; i < hs * 2; i++) pm.set(hx + i, hy, 0xf4ffe0);
  for (let i = 0; i < hs; i++) pm.set(hx, hy + 1 + i, 0xf4ffe0);
  // 눈
  const ey = Math.floor(base - ry * 0.42);
  const ew = Math.max(2, Math.floor(w / 16));
  const eh = Math.max(3, Math.floor(w / 11));
  for (const side of [-1, 1]) {
    const ex = Math.floor(cx + side * rx * 0.3 - ew / 2);
    pm.rect(ex, ey, ew, eh, 0x0d1a0c);
    pm.set(ex, ey, 0xffffff);
    if (angry) for (let i = 0; i < ew + 2; i++) pm.set(ex - 1 + i, ey - 2 - (side > 0 ? i : ew + 1 - i) * 0.5, 0x0d1a0c);
  }
  // 입
  const my = ey + eh + 2;
  for (let i = -1; i <= 1; i++) pm.set(Math.floor(cx) + i, my + (i === 0 ? 1 : 0), 0x17301a);
  if (angry) {
    // 큰 젤리 머리 위 버섯과 풀잎
    const mx = Math.floor(cx + rx * 0.25);
    const mtop = Math.floor(base - ry) - 1;
    const cap = new Pixmap(w, h);
    body(cap, ellipse(mx, mtop + 2, 6, 4), { hi: 0xffb0a0, base: 0xd8503c, mid: 0xb03a2c, shadow: 0x80281e, outline: 0x3a100a });
    pm.rect(mx - 1, mtop + 4, 3, 5, 0xe8dcc0);
    pm.draw(cap, 0, 0);
    pm.set(mx - 3, mtop + 1, 0xffffff);
    pm.set(mx + 2, mtop + 2, 0xffffff);
    for (let i = 0; i < 7; i++) pm.set(Math.floor(cx - rx * 0.2) - i * 0.4, mtop + 4 - i, 0x8fd060);
  }
  return pm;
}

function lizard(): Pixmap {
  const pm = new Pixmap(58, 34);
  const pal = { hi: 0xffb070, base: 0xe0603a, mid: 0xb8452a, shadow: 0x85301c, outline: 0x2a0e06 };
  // 꼬리: 점점 가늘어지는 원들
  const tail = (x: number, y: number) => {
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const tx = 20 - t * 18;
      const ty = 22 - Math.sin(t * 2.6) * 9;
      const r = 4.5 - t * 3.5;
      if ((x + 0.5 - tx) ** 2 + (y + 0.5 - ty) ** 2 <= r * r) return true;
    }
    return false;
  };
  const legs = any(polygon([[22, 24], [26, 24], [25, 31], [20, 31]]), polygon([[36, 24], [40, 24], [41, 31], [36, 31]]));
  const torso = ellipse(30, 21, 13, 7);
  const head = any(ellipse(45, 15, 8, 6), polygon([[48, 12], [56, 15], [55, 18], [47, 19]]));
  body(pm, any(tail, legs, torso, head), pal);
  // 배: 밝은 비늘
  for (let y = 22; y < 29; y++) for (let x = 19; x < 42; x++) if (torso(x, y) && y > 23 + (x % 3 === 0 ? 0 : 1)) pm.set(x, y, dither(x, y, 0.6) ? 0xffc070 : 0xf0a050);
  // 등 비늘 무늬
  for (let x = 20; x < 42; x += 3) pm.set(x, 16 + (x % 2), 0x85301c);
  // 발톱
  for (const fx of [19, 21, 23, 35, 37, 39]) pm.set(fx + 1, 32, 0xf4efe1);
  // 눈: 노란 눈에 세로 동공
  pm.rect(46, 12, 3, 3, 0xffe050);
  pm.set(47, 12, 0x1a0a04);
  pm.set(47, 13, 0x1a0a04);
  pm.set(47, 14, 0x1a0a04);
  pm.set(54, 15, 0x2a0e06);
  // 등에서 타오르는 불꽃
  const r = rng(7);
  for (let i = 0; i < 6; i++) {
    const fx = 22 + i * 4;
    const hgt = 3 + Math.floor(r() * 4);
    for (let j = 0; j < hgt; j++) {
      const c = j < 1 ? 0xffe070 : j < hgt - 1 ? 0xffa030 : 0xe85020;
      pm.set(fx + (j > 2 ? (i % 2 ? 1 : -1) : 0), 14 - j, c);
      if (j < hgt - 2) pm.set(fx + 1, 14 - j, 0xffc040);
    }
  }
  return pm;
}

function scarecrow(): Pixmap {
  const pm = new Pixmap(46, 64);
  const wood = { hi: 0xc09060, base: 0x8a5a2b, mid: 0x6e4420, shadow: 0x4e2e14, outline: 0x1e1008 };
  body(pm, any(polygon([[21, 18], [25, 18], [25, 63], [21, 63]]), polygon([[3, 28], [43, 28], [43, 32], [3, 32]])), wood);
  // 나뭇결
  for (let y = 34; y < 62; y += 3) pm.set(22 + (y % 2), y, 0x6e4420);
  // 옷
  const shirt = new Pixmap(46, 64);
  body(shirt, polygon([[13, 27], [33, 27], [36, 46], [31, 50], [15, 50], [10, 46]]), { hi: 0xd07060, base: 0xa04040, mid: 0x863434, shadow: 0x602424, outline: 0x200a0a });
  // 덧댄 천
  shirt.rect(16, 36, 5, 5, 0x5a6aa0);
  for (let i = 0; i < 5; i++) shirt.set(16 + i, 36, 0x3a4a80);
  shirt.rect(27, 42, 4, 4, 0xc8b070);
  pm.draw(shirt, 0, 0);
  // 소매 끝 지푸라기
  const straw = [0xe8d070, 0xc8a840, 0xf4e090];
  for (let i = 0; i < 7; i++) {
    pm.set(2 - (i % 3), 27 + i, straw[i % 3]);
    pm.set(44 + (i % 3) - 1, 27 + i, straw[(i + 1) % 3]);
    pm.set(18 + i * 2, 50 + (i % 2), straw[i % 3]);
    pm.set(18 + i * 2, 52 + (i % 3), straw[(i + 2) % 3]);
  }
  // 자루 머리
  const head = new Pixmap(46, 64);
  body(head, ellipse(23, 17, 8, 8), { hi: 0xf0dcae, base: 0xd8c08a, mid: 0xbca270, shadow: 0x987e50, outline: 0x3a2a14 });
  // 꿰맨 얼굴
  head.rect(19, 15, 2, 2, 0x2a1a10);
  head.rect(26, 15, 2, 2, 0x2a1a10);
  for (let i = 0; i < 7; i++) head.set(20 + i, 21 + (i % 2), 0x2a1a10);
  pm.draw(head, 0, 0);
  // 고깔 모자
  const hat = new Pixmap(46, 64);
  body(hat, any(polygon([[16, 11], [30, 11], [25, -1], [21, 2]]), ellipse(23, 11, 13, 2.5)), { hi: 0x8a6a4a, base: 0x5a4430, mid: 0x4a3626, shadow: 0x34261a, outline: 0x140c06 });
  for (let x = 17; x < 30; x++) hat.set(x, 9, 0x8a2a2a);
  pm.draw(hat, 0, 0);
  return pm;
}

function wizard(): Pixmap {
  // 플레이어 뒷모습: 고깔모자, 망토, 오른손 지팡이
  const pm = new Pixmap(40, 58);
  // 지팡이
  const staff = new Pixmap(40, 58);
  body(staff, polygon([[31, 8], [33, 8], [34, 57], [32, 57]]), { hi: 0xb08050, base: 0x7a4e28, mid: 0x60381a, shadow: 0x42260f, outline: 0x160a04 });
  pm.draw(staff, 0, 0);
  // 망토
  const robe = new Pixmap(40, 58);
  body(robe, polygon([[12, 22], [26, 22], [33, 56], [4, 56]]), { hi: 0x5a5ab0, base: 0x34357a, mid: 0x282a62, shadow: 0x1c1d48, outline: 0x08081a });
  // 망토 주름과 금색 단
  for (let y = 30; y < 55; y += 1) if (y % 6 < 4) robe.set(17 + (y - 30) * 0.12, y, 0x282a62);
  for (let y = 34; y < 55; y += 1) if (y % 7 < 4) robe.set(24 + (y - 34) * 0.25, y, 0x282a62);
  for (let x = 4; x <= 33; x++) robe.set(x, 55, dither(x, 55, 0.5) ? 0xd8b050 : 0xb08a38);
  pm.draw(robe, 0, 0);
  // 오른팔(지팡이 쥔 손)
  const arm = new Pixmap(40, 58);
  body(arm, polygon([[24, 24], [29, 26], [33, 33], [30, 35], [24, 29]]), { hi: 0x5a5ab0, base: 0x34357a, mid: 0x282a62, shadow: 0x1c1d48, outline: 0x08081a });
  arm.rect(31, 32, 3, 3, 0xf0c8a0);
  pm.draw(arm, 0, 0);
  // 머리카락 뒤통수
  const hair = new Pixmap(40, 58);
  body(hair, ellipse(19, 21, 6, 5), { hi: 0x8a5a3a, base: 0x5a3a24, mid: 0x4a2e1c, shadow: 0x341e12, outline: 0x120804 });
  pm.draw(hair, 0, 0);
  // 고깔모자
  const hat = new Pixmap(40, 58);
  body(hat, any(polygon([[11, 18], [27, 18], [22, 4], [26, 0], [17, 6]]), ellipse(19, 18, 11, 2.6)), { hi: 0x5a5ab0, base: 0x34357a, mid: 0x282a62, shadow: 0x1c1d48, outline: 0x08081a });
  for (let x = 12; x < 27; x++) hat.set(x, 16, 0xc8a048);
  pm.draw(hat, 0, 0);
  // 지팡이 끝 수정
  const gem = new Pixmap(40, 58);
  body(gem, polygon([[32, 1], [35, 5], [32, 10], [29, 5]]), { hi: 0xe0ffff, base: 0x7fd8f0, mid: 0x4aa8d0, shadow: 0x2a78a8, outline: 0x0a2030 });
  pm.draw(gem, 0, 0);
  return pm;
}

function pet(kind: 'fox' | 'butterfly' | 'mole'): Pixmap {
  const pm = new Pixmap(22, 18);
  if (kind === 'fox') {
    body(pm, any(ellipse(10, 11, 6, 4), ellipse(5, 8, 4, 3.5), polygon([[2, 6], [3, 1], [5, 5]]), polygon([[6, 5], [8, 1], [8, 6]]), ellipse(17, 8, 4, 3)), {
      hi: 0xffb070, base: 0xe8843c, mid: 0xc86428, shadow: 0x98461a, outline: 0x2a1006,
    });
    pm.set(4, 8, 0x1a0a04);
    for (let i = 0; i < 4; i++) pm.set(19 + (i % 2), 5 + i, i < 2 ? 0xffe070 : 0xffa030);
    pm.rect(6, 12, 3, 2, 0xf4efe1);
  } else if (kind === 'butterfly') {
    const wing = { hi: 0xd8f0ff, base: 0x6fb8f0, mid: 0x4a90d8, shadow: 0x3a68b0, outline: 0x0e1a3a };
    body(pm, any(ellipse(6, 7, 5, 5), ellipse(16, 7, 5, 5), ellipse(7, 13, 3.5, 3), ellipse(15, 13, 3.5, 3)), wing);
    pm.rect(10, 4, 2, 11, 0x1a1a2a);
    pm.set(9, 2, 0x1a1a2a);
    pm.set(12, 2, 0x1a1a2a);
    pm.set(5, 6, 0xffffff);
    pm.set(15, 6, 0xffffff);
  } else {
    body(pm, ellipse(11, 11, 9, 5.5), { hi: 0xa88a66, base: 0x7a5a3a, mid: 0x62462c, shadow: 0x48321e, outline: 0x180e06 });
    for (let x = 5; x < 17; x++) if (dither(x, 6, 0.8)) pm.set(x, 6 + (x % 3 === 0 ? -1 : 0), 0x6cbf4a);
    pm.set(4, 10, 0x1a0a04);
    pm.rect(1, 11, 2, 2, 0xf0a0a0);
    for (const x of [5, 8, 14, 17]) pm.set(x, 16, 0xf0d0c0);
  }
  return pm;
}

function orbProjectile(core: number, mid: number, edge: number, r: number): Pixmap {
  const s = r * 2 + 3;
  const pm = new Pixmap(s, s);
  const c = s / 2;
  for (let y = 0; y < s; y++)
    for (let x = 0; x < s; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      if (d > r + 1) continue;
      const col = d < r * 0.45 ? core : d < r * 0.8 ? mid : edge;
      if (d > r && !dither(x, y, 0.5)) continue;
      pm.set(x, y, col);
    }
  return pm;
}

export function makeCreatures(scene: Phaser.Scene) {
  if (scene.textures.exists('wizard')) return;
  slime(46, 36, 3, false).toTexture(scene, 'slime');
  slime(104, 78, 11, true).toTexture(scene, 'bigslime');
  lizard().toTexture(scene, 'lizard');
  scarecrow().toTexture(scene, 'scarecrow');
  wizard().toTexture(scene, 'wizard');
  pet('fox').toTexture(scene, 'fox');
  pet('butterfly').toTexture(scene, 'butterfly');
  pet('mole').toTexture(scene, 'mole');
  orbProjectile(0xfff6c0, 0xffa030, 0xe04818, 5).toTexture(scene, 'proj_fire');
  orbProjectile(0xf0ffff, 0x7fc8f0, 0x2a6ab0, 5).toTexture(scene, 'proj_water');
  orbProjectile(0xffffff, 0xd8f0ff, 0x8ab0d0, 3).toTexture(scene, 'proj_air');
  orbProjectile(0xffffff, 0xffffff, 0xffffff, 1).toTexture(scene, 'spark');
  // 그림자
  const sh = new Pixmap(48, 10);
  for (let y = 0; y < 10; y++)
    for (let x = 0; x < 48; x++) if (((x + 0.5 - 24) / 24) ** 2 + ((y + 0.5 - 5) / 5) ** 2 <= 1) sh.set(x, y, 0x000000, 90);
  sh.toTexture(scene, 'shadow');
  // 마법진
  const ring = new Pixmap(60, 20);
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 60; x++) {
      const d = ((x + 0.5 - 30) / 29) ** 2 + ((y + 0.5 - 10) / 9.5) ** 2;
      const d2 = ((x + 0.5 - 30) / 22) ** 2 + ((y + 0.5 - 10) / 7) ** 2;
      if ((d <= 1 && d > 0.8) || (d2 <= 1 && d2 > 0.75)) ring.set(x, y, 0xffe8a0);
      else if (d <= 0.8 && d2 > 1 && (x + y) % 5 === 0) ring.set(x, y, mix(0xffe8a0, 0xffffff, 0.5));
    }
  ring.toTexture(scene, 'magic_ring');
}
