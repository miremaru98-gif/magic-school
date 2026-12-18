import Phaser from 'phaser';

// 코드로 도트를 찍는 작은 도화지. 임시 그래픽용이며, 미술 단계에서 실제 도트 그림으로 교체한다.

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mix(c1: number, c2: number, t: number): number {
  const r = ((c1 >> 16) & 255) * (1 - t) + ((c2 >> 16) & 255) * t;
  const g = ((c1 >> 8) & 255) * (1 - t) + ((c2 >> 8) & 255) * t;
  const b = (c1 & 255) * (1 - t) + (c2 & 255) * t;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
}

export function shade(c: number, f: number): number {
  return f >= 1 ? mix(c, 0xffffff, Math.min(1, f - 1)) : mix(0x000000, c, Math.max(0, f));
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** 4×4 바이어 디더: t(0~1)만큼의 비율로 true */
export function dither(x: number, y: number, t: number): boolean {
  return (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 < t;
}

export class Pixmap {
  readonly data: Uint32Array;
  constructor(readonly w: number, readonly h: number) {
    this.data = new Uint32Array(w * h);
  }

  in(x: number, y: number) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  set(x: number, y: number, c: number, a = 255) {
    x = Math.round(x);
    y = Math.round(y);
    if (!this.in(x, y)) return;
    if (a >= 255) {
      this.data[y * this.w + x] = (255 << 24) | ((c & 255) << 16) | (c & 0xff00) | ((c >> 16) & 255);
      return;
    }
    const prev = this.get(x, y);
    const pa = this.alpha(x, y);
    const t = a / 255;
    const out = pa === 0 ? c : mix(prev, c, t);
    const oa = Math.min(255, pa + a);
    this.data[y * this.w + x] = ((oa & 255) << 24) | ((out & 255) << 16) | (out & 0xff00) | ((out >> 16) & 255);
  }

  get(x: number, y: number): number {
    const v = this.data[y * this.w + x];
    return ((v & 255) << 16) | (v & 0xff00) | ((v >> 16) & 255);
  }

  alpha(x: number, y: number): number {
    if (!this.in(x, y)) return 0;
    return this.data[y * this.w + x] >>> 24;
  }

  rect(x: number, y: number, w: number, h: number, c: number, a = 255) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a);
  }

  draw(src: Pixmap, ox: number, oy: number) {
    for (let y = 0; y < src.h; y++)
      for (let x = 0; x < src.w; x++) {
        const a = src.alpha(x, y);
        if (a) this.set(ox + x, oy + y, src.get(x, y), a);
      }
  }

  toTexture(scene: Phaser.Scene, key: string) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.h;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(this.w, this.h);
    new Uint32Array(img.data.buffer).set(this.data);
    ctx.putImageData(img, 0, 0);
    scene.textures.addCanvas(key, cv);
  }
}

/** 몸통 하나를 입체감 있게 칠하기: 왼쪽 위가 밝고 오른쪽 아래가 어둡다. 바깥에 1px 테두리. */
export interface BodyPalette {
  hi: number;
  base: number;
  mid: number;
  shadow: number;
  outline: number;
}

export function body(pm: Pixmap, inside: (x: number, y: number) => boolean, pal: BodyPalette, outline = true) {
  const m = new Uint8Array(pm.w * pm.h);
  for (let y = 0; y < pm.h; y++) for (let x = 0; x < pm.w; x++) if (inside(x, y)) m[y * pm.w + x] = 1;
  const at = (x: number, y: number) => x >= 0 && y >= 0 && x < pm.w && y < pm.h && m[y * pm.w + x] === 1;
  let minY = pm.h, maxY = 0;
  for (let y = 0; y < pm.h; y++) for (let x = 0; x < pm.w; x++) if (at(x, y)) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const span = Math.max(1, maxY - minY);
  for (let y = 0; y < pm.h; y++)
    for (let x = 0; x < pm.w; x++) {
      if (!at(x, y)) continue;
      // 빛 쪽(왼쪽 위)까지 거리, 그림자 쪽(오른쪽 아래)까지 거리
      let dl = 0;
      while (dl < 4 && at(x - dl - 1, y - dl - 1)) dl++;
      let dd = 0;
      while (dd < 5 && at(x + dd + 1, y + dd + 1)) dd++;
      const vy = (y - minY) / span;
      let c = pal.base;
      if (dd === 0) c = pal.shadow;
      else if (dd === 1 || (dd === 2 && dither(x, y, 0.5))) c = pal.mid;
      else if (vy > 0.72 && dither(x, y, (vy - 0.72) * 3)) c = pal.mid;
      if (dl === 0 && dd > 1) c = pal.hi;
      else if (dl === 1 && dd > 2 && dither(x, y, 0.35)) c = pal.hi;
      pm.set(x, y, c);
    }
  if (!outline) return;
  for (let y = 0; y < pm.h; y++)
    for (let x = 0; x < pm.w; x++) {
      if (at(x, y)) continue;
      if (at(x + 1, y) || at(x - 1, y) || at(x, y + 1) || at(x, y - 1)) pm.set(x, y, pal.outline);
    }
}

export function ellipse(cx: number, cy: number, rx: number, ry: number) {
  return (x: number, y: number) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
}

export function any(...fs: ((x: number, y: number) => boolean)[]) {
  return (x: number, y: number) => fs.some((f) => f(x, y));
}

export function polygon(pts: [number, number][]) {
  return (x: number, y: number) => {
    const px = x + 0.5, py = y + 0.5;
    let ins = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i];
      const [xj, yj] = pts[j];
      if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  };
}
