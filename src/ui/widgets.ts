import Phaser from 'phaser';
import { COLORS, FONT_SMALL } from '../config';
import type { Dir } from '../battle/data';

export function text(scene: Phaser.Scene, x: number, y: number, s: string, color = COLORS.text, size = 10) {
  return scene.add.text(x, y, s, { fontFamily: FONT_SMALL, fontSize: `${size}px`, color });
}

// 도트 테두리 버튼
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private label: Phaser.GameObjects.Text;
  private enabled = true;
  private fill: number;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    w: number,
    h: number,
    s: string,
    onTap: () => void,
    fill = 0x232a5c,
  ) {
    super(scene, x, y);
    this.fill = fill;
    this.bg = scene.add.rectangle(0, 0, w, h, fill).setOrigin(0).setStrokeStyle(1, 0x5a64a8);
    this.label = text(scene, Math.floor(w / 2), Math.floor(h / 2), s).setOrigin(0.5);
    this.add([this.bg, this.label]);
    this.setSize(w, h);
    this.bg.setInteractive({ useHandCursor: true });
    this.bg.on('pointerdown', () => {
      if (!this.enabled) return;
      this.bg.setFillStyle(0x3a4590);
      scene.time.delayedCall(90, () => this.bg.setFillStyle(this.fill));
      onTap();
    });
    scene.add.existing(this);
  }

  setLabel(s: string) {
    this.label.setText(s);
    return this;
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    this.setAlpha(on ? 1 : 0.4);
    return this;
  }
}

// 화면 아래 방향 패드. 키보드 방향키·WASD도 같은 신호를 낸다.
export class DPad extends Phaser.GameObjects.Container {
  private buttons = new Map<Dir, Phaser.GameObjects.Rectangle>();
  onDir: (d: Dir) => void = () => undefined;
  active = false;

  constructor(scene: Phaser.Scene, cx: number, cy: number, size = 28, gap = 2) {
    super(scene, cx, cy);
    const off = size + gap;
    const spots: [Dir, number, number, number][] = [
      ['up', 0, -off, 0],
      ['down', 0, off, 180],
      ['left', -off, 0, -90],
      ['right', off, 0, 90],
    ];
    for (const [d, x, y, angle] of spots) {
      const r = scene.add.rectangle(x, y, size, size, 0x1d2250).setStrokeStyle(1, 0x5a64a8);
      const a = scene.add.image(x, y, 'arrow').setAngle(angle).setTint(0xc8ccf0);
      r.setInteractive();
      r.on('pointerdown', () => this.press(d));
      this.buttons.set(d, r);
      this.add([r, a]);
    }
    scene.add.existing(this);

    const kb = scene.input.keyboard;
    if (kb) {
      const map: Record<string, Dir> = {
        ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
        KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
      };
      kb.on('keydown', (e: KeyboardEvent) => {
        const d = map[e.code];
        if (d) this.press(d);
      });
    }
    this.setActive(false);
  }

  setActive(on: boolean) {
    this.active = on;
    this.setAlpha(on ? 1 : 0.35);
    return this;
  }

  private press(d: Dir) {
    if (!this.active) return;
    const r = this.buttons.get(d)!;
    r.setFillStyle(0x4a58b0);
    this.scene.time.delayedCall(80, () => r.setFillStyle(0x1d2250));
    this.onDir(d);
  }
}

export function bar(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color: number) {
  const back = scene.add.rectangle(x, y, w, h, 0x10132e).setOrigin(0).setStrokeStyle(1, 0x3a4380);
  const front = scene.add.rectangle(x + 1, y + 1, w - 2, h - 2, color).setOrigin(0);
  return {
    back,
    front,
    set(ratio: number) {
      front.width = Math.max(0, Math.round((w - 2) * Phaser.Math.Clamp(ratio, 0, 1)));
    },
  };
}

export function vibrate(ms: number) {
  if (navigator.vibrate) navigator.vibrate(ms);
}
