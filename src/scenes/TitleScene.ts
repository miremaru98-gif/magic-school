import Phaser from 'phaser';
import { BASE_W, BASE_H, COLORS } from '../config';
import { Pixmap, body, dither, mix, rng } from '../gfx/pixmap';
import { makeUi } from '../gfx/ui';
import { text } from '../ui/widgets';

// 타이틀: 밤하늘, 탑 다섯 개, 별못. 호수 한가운데 빛이 열두 번 깜빡이고 쉰다.
function titleArt(): Pixmap {
  const W = BASE_W, H = BASE_H;
  const pm = new Pixmap(W, H);
  const r = rng(12);
  const horizon = 380;
  // 하늘
  for (let y = 0; y < horizon; y++) {
    const t = y / horizon;
    const k = Math.floor(t * 8) + (dither(0 + y, y, (t * 8) % 1) ? 1 : 0);
    for (let x = 0; x < W; x++) {
      const kk = Math.floor(t * 8) + (dither(x, y, (t * 8) % 1) ? 1 : 0);
      pm.set(x, y, mix(0x07061a, 0x2a2456, Math.min(1, (kk || k) / 8)));
    }
  }
  // 별
  for (let i = 0; i < 160; i++) {
    const x = r() * W, y = r() * 300;
    const c = r() > 0.8 ? 0xfff2b3 : 0xb8c0e8;
    pm.set(x, y, c);
    if (r() > 0.93) { pm.set(x + 1, y, c, 120); pm.set(x - 1, y, c, 120); pm.set(x, y + 1, c, 120); pm.set(x, y - 1, c, 120); }
  }
  // 먼 산
  for (let x = 0; x < W; x++) {
    const h = 30 + Math.round(12 * Math.sin(x / 34) + 8 * Math.sin(x / 13) + 4 * Math.sin(x / 5));
    for (let y = horizon - h; y < horizon; y++) pm.set(x, y, y < horizon - h + 2 ? 0x2a2a52 : 0x16163a);
  }
  // 성: 탑 다섯 개
  const towers = [
    { x: 74, w: 26, h: 120 },
    { x: 114, w: 30, h: 160 },
    { x: 160, w: 36, h: 205 },
    { x: 212, w: 30, h: 150 },
    { x: 258, w: 26, h: 112 },
  ];
  const stone = { hi: 0x2e2c58, base: 0x1e1c44, mid: 0x18163a, shadow: 0x100e2a, outline: 0x06050f };
  const castle = new Pixmap(W, H);
  body(castle, (x, y) => {
    if (y >= horizon - 44 && y < horizon && x >= 66 && x < 294) return true;
    return towers.some((t) => x >= t.x && x < t.x + t.w && y >= horizon - t.h && y < horizon);
  }, stone);
  // 지붕
  for (const t of towers) {
    const roof = new Pixmap(W, H);
    const top = horizon - t.h;
    body(roof, (x, y) => {
      const k = (top - y) / (t.w * 1.4);
      if (k < 0 || k > 1) return false;
      return Math.abs(x + 0.5 - (t.x + t.w / 2)) <= ((t.w + 6) / 2) * (1 - k);
    }, { hi: 0x4a3a6a, base: 0x30264e, mid: 0x261e40, shadow: 0x1a1430, outline: 0x06050f });
    castle.draw(roof, 0, 0);
    // 창문
    for (let y = top + 16; y < horizon - 50; y += 22) {
      if (r() < 0.3) continue;
      const wx = t.x + Math.floor(t.w / 2) - 2;
      castle.rect(wx, y, 4, 6, 0xffcf6e);
      castle.rect(wx, y, 4, 1, 0x6a4a20);
      castle.set(wx + 1, y + 1, 0xfff0b0);
    }
  }
  // 성벽 총안
  for (let x = 66; x < 294; x += 8) castle.rect(x, horizon - 48, 5, 4, 0x1e1c44);
  pm.draw(castle, 0, 0);
  // 호수
  for (let y = horizon; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = (y - horizon) / (H - horizon);
      pm.set(x, y, mix(0x1a2a5a, 0x0c1230, t));
    }
  // 성 반사
  for (let y = horizon; y < horizon + 150; y++)
    for (let x = 0; x < W; x++) {
      const src = horizon - (y - horizon) * 1.1 - 1;
      if (src < 0) continue;
      const a = castle.alpha(x + Math.round(Math.sin(y * 0.6) * 1.5), Math.floor(src));
      if (a && dither(x, y, 0.55 - (y - horizon) / 300)) pm.set(x, y, castle.get(x, Math.floor(src)) === 0xffcf6e ? 0xa08040 : 0x141a40);
    }
  // 물결
  for (let y = horizon + 4; y < H; y += 6)
    for (let x = (y * 17) % 29; x < W; x += 29) pm.rect(x, y, 6 + (y % 5), 1, 0x2a3c74);
  return pm;
}

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    makeUi(this);
    if (!this.textures.exists('title_art')) titleArt().toTexture(this, 'title_art');
    this.add.image(0, 0, 'title_art').setOrigin(0);
    this.cameras.main.fadeIn(400, 0, 0, 0);

    // 반짝이는 별 몇 개
    const r = rng(3);
    for (let i = 0; i < 18; i++) {
      const s = this.add.image(r() * BASE_W, r() * 280, 'px').setScale(0.5).setTint(0xfff2b3);
      this.tweens.add({ targets: s, alpha: 0.1, duration: 500 + r() * 1400, yoyo: true, repeat: -1, delay: r() * 1000 });
    }

    // 호수 아래 별빛: 열두 번 깜빡이고 잠시 쉰다
    const glow = this.add.ellipse(180, 520, 70, 16, 0x5a8ae0).setAlpha(0);
    const core = this.add.ellipse(180, 520, 16, 4, 0xfff6d0).setAlpha(0);
    const pulse = () => {
      this.tweens.add({
        targets: [glow, core],
        alpha: { from: 0, to: 0.85 },
        duration: 260,
        yoyo: true,
        repeat: 11,
        onComplete: () => this.time.delayedCall(2600, pulse),
      });
    };
    this.time.delayedCall(800, pulse);

    // 제목: 금빛 글자 + 그림자
    const titleS = text(this, BASE_W / 2 + 1, 81, '별못 마법학교', '#1a0e04', 'title').setOrigin(0.5, 0).setScale(2);
    const title = text(this, BASE_W / 2, 80, '별못 마법학교', COLORS.gold, 'title').setOrigin(0.5, 0).setScale(2);
    void titleS;
    text(this, BASE_W / 2, 120, '— 1학년 —', COLORS.textDim).setOrigin(0.5, 0);
    this.tweens.add({ targets: title, alpha: 0.85, duration: 1600, yoyo: true, repeat: -1 });

    const prompt = text(this, BASE_W / 2, 600, '화면을 누르세요', COLORS.text).setOrigin(0.5, 0);
    this.tweens.add({ targets: prompt, alpha: 0.25, duration: 700, yoyo: true, repeat: -1 });

    this.input.once('pointerdown', () => this.goNext());
    this.input.keyboard?.once('keydown', () => this.goNext());
  }

  private goNext() {
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('PracticeMenu'));
  }
}
