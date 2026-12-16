import Phaser from 'phaser';
import { BASE_W, BASE_H, COLORS, FONT, FONT_SMALL } from '../config';

// 타이틀: 밤하늘, 탑 다섯 개, 별못. 호수 한가운데 빛이 열두 번 깜빡이고 쉰다.
export class TitleScene extends Phaser.Scene {
  constructor() {
    super('Title');
  }

  create() {
    const g = this.add.graphics();

    // 하늘 그라데이션 (띠 몇 개로 도트 느낌)
    const bands = [0x0b0f24, 0x10153a, 0x161b3d, 0x1d2250];
    bands.forEach((c, i) => {
      g.fillStyle(c);
      g.fillRect(0, i * 40, BASE_W, 40);
    });

    // 별
    const rnd = new Phaser.Math.RandomDataGenerator(['starlake']);
    for (let i = 0; i < 45; i++) {
      const x = rnd.between(0, BASE_W - 1);
      const y = rnd.between(0, 150);
      const s = this.add.rectangle(x, y, 1, 1, COLORS.star).setOrigin(0);
      if (i % 4 === 0) {
        this.tweens.add({ targets: s, alpha: 0.2, duration: rnd.between(600, 1600), yoyo: true, repeat: -1 });
      }
    }

    // 먼 산
    g.fillStyle(0x121633);
    for (let x = 0; x < BASE_W; x++) {
      const h = 14 + Math.round(6 * Math.sin(x / 17) + 4 * Math.sin(x / 7));
      g.fillRect(x, 190 - h, 1, h);
    }

    // 학교: 탑 다섯 개
    const towers = [
      { x: 38, w: 14, h: 56 },
      { x: 60, w: 16, h: 72 },
      { x: 82, w: 18, h: 92 },
      { x: 106, w: 16, h: 70 },
      { x: 128, w: 14, h: 52 },
    ];
    g.fillStyle(COLORS.tower);
    g.fillRect(34, 170, 112, 22);
    for (const t of towers) {
      g.fillRect(t.x, 190 - t.h, t.w, t.h);
      // 뾰족 지붕
      for (let i = 0; i < t.w / 2; i++) {
        g.fillRect(t.x + i, 190 - t.h - (t.w / 2 - i) * 1.5, t.w - i * 2, 2);
      }
    }
    // 창문 불빛
    g.fillStyle(COLORS.window);
    for (const t of towers) {
      for (let y = 190 - t.h + 10; y < 168; y += 12) {
        if (rnd.frac() > 0.35) g.fillRect(t.x + Math.floor(t.w / 2) - 1, y, 2, 3);
      }
    }

    // 호수
    g.fillStyle(COLORS.lake);
    g.fillRect(0, 192, BASE_W, BASE_H - 192);
    g.fillStyle(0x24396f);
    for (let y = 198; y < BASE_H; y += 7) {
      const off = (y * 13) % 23;
      for (let x = off; x < BASE_W; x += 23) g.fillRect(x, y, 6, 1);
    }
    // 학교 그림자 반사
    g.fillStyle(0x162650);
    for (const t of towers) g.fillRect(t.x, 192, t.w, Math.floor(t.h * 0.45));

    // 호수 아래 별빛: 열두 번 깜빡이고 잠시 쉰다
    const glow = this.add.ellipse(90, 262, 26, 8, COLORS.lakeLight).setAlpha(0);
    const core = this.add.rectangle(90, 262, 4, 2, COLORS.star).setAlpha(0);
    const pulse = () => {
      this.tweens.add({
        targets: [glow, core],
        alpha: { from: 0, to: 0.9 },
        duration: 260,
        yoyo: true,
        repeat: 11,
        onComplete: () => this.time.delayedCall(2600, pulse),
      });
    };
    this.time.delayedCall(800, pulse);

    // 제목
    this.add
      .text(BASE_W / 2, 42, '별못 마법학교', { fontFamily: FONT, fontSize: '12px', color: COLORS.text })
      .setOrigin(0.5, 0)
      .setResolution(1);
    this.add
      .text(BASE_W / 2, 60, '1학년', { fontFamily: FONT_SMALL, fontSize: '10px', color: COLORS.textDim })
      .setOrigin(0.5, 0);

    const prompt = this.add
      .text(BASE_W / 2, 296, '화면을 누르세요', { fontFamily: FONT_SMALL, fontSize: '10px', color: COLORS.text })
      .setOrigin(0.5, 0);
    this.tweens.add({ targets: prompt, alpha: 0.25, duration: 700, yoyo: true, repeat: -1 });

    this.input.once('pointerdown', () => this.goNext());
    this.input.keyboard?.once('keydown', () => this.goNext());
  }

  private goNext() {
    this.cameras.main.fadeOut(300, 11, 15, 36);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('PracticeMenu'));
  }
}
