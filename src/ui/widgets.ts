import Phaser from 'phaser';
import { COLORS, FONT, FONT_SMALL, FONT_TITLE } from '../config';
import type { Dir } from '../battle/data';

export const ANGLE: Record<Dir, number> = { up: 0, down: 180, left: -90, right: 90 };

type Size = 'small' | 'body' | 'title';
const FONT_OF: Record<Size, [string, string]> = {
  small: [FONT_SMALL, '10px'],
  body: [FONT, '12px'],
  title: [FONT_TITLE, '15px'],
};

export function text(scene: Phaser.Scene, x: number, y: number, s: string, color = COLORS.text, size: Size = 'body') {
  const [family, px] = FONT_OF[size];
  return scene.add.text(x, y, s, { fontFamily: family, fontSize: px, color });
}

export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, kind: 'ui_parch' | 'ui_ink' | 'ui_btn' = 'ui_ink') {
  return scene.add.nineslice(x, y, kind, undefined, w, h, 6, 6, 6, 6, true, true).setOrigin(0);
}

// 가죽에 금테 두른 버튼
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.NineSlice;
  private label: Phaser.GameObjects.Text;
  private enabled = true;

  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, s: string, onTap: () => void, size: Size = 'body') {
    super(scene, x, y);
    this.bg = panel(scene, 0, 0, w, h, 'ui_btn');
    this.label = text(scene, Math.floor(w / 2), Math.floor(h / 2), s, COLORS.gold, size).setOrigin(0.5).setAlign('center');
    this.add([this.bg, this.label]);
    this.setSize(w, h);
    this.bg.setInteractive({ useHandCursor: true });
    this.bg.on('pointerdown', () => {
      if (!this.enabled) return;
      this.bg.setTexture('ui_btn_down');
      this.label.y += 1;
      scene.time.delayedCall(100, () => {
        this.bg.setTexture('ui_btn');
        this.label.y -= 1;
      });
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
    this.setAlpha(on ? 1 : 0.45);
    return this;
  }
}

// 룬 돌 방향 패드. 누르면 새겨진 화살표가 금빛으로 빛난다. 키보드 방향키·WASD도 같다.
export class DPad extends Phaser.GameObjects.Container {
  private glyphs = new Map<Dir, Phaser.GameObjects.Image>();
  private stones = new Map<Dir, Phaser.GameObjects.Image>();
  onDir: (d: Dir) => void = () => undefined;
  active = false;

  constructor(scene: Phaser.Scene, cx: number, cy: number, gap = 48) {
    super(scene, cx, cy);
    const spots: [Dir, number, number][] = [
      ['up', 0, -gap],
      ['down', 0, gap],
      ['left', -gap, 0],
      ['right', gap, 0],
    ];
    for (const [d, x, y] of spots) {
      const st = scene.add.image(x, y, 'ui_stone');
      const g = scene.add.image(x, y, 'arrow_carved').setAngle(ANGLE[d]).setScale(2);
      st.setInteractive();
      st.on('pointerdown', () => this.press(d));
      this.stones.set(d, st);
      this.glyphs.set(d, g);
      this.add([st, g]);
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
    this.glyphs.forEach((g) => g.setTexture('arrow_carved'));
    this.setAlpha(on ? 1 : 0.55);
    return this;
  }

  private press(d: Dir) {
    if (!this.active) return;
    const g = this.glyphs.get(d)!;
    const st = this.stones.get(d)!;
    g.setTexture('arrow_gold');
    st.y += 2;
    g.y += 2;
    this.scene.time.delayedCall(110, () => {
      g.setTexture('arrow_carved');
      st.y -= 2;
      g.y -= 2;
    });
    this.onDir(d);
  }
}

// 금테 막대 (체력·시간)
export function bar(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color: number, dark: number) {
  const frame = scene.add.rectangle(x, y, w, h, 0x0a0812).setOrigin(0).setStrokeStyle(1, 0xc8a050);
  const under = scene.add.rectangle(x + 2, y + 2, w - 4, h - 4, 0xffffff).setOrigin(0);
  const front = scene.add.rectangle(x + 2, y + 2, w - 4, h - 4, color).setOrigin(0);
  const shine = scene.add.rectangle(x + 2, y + 2, w - 4, 1, 0xffffff, 0.35).setOrigin(0);
  under.setFillStyle(dark);
  const full = w - 4;
  let shown = 1;
  return {
    objs: [frame, under, front, shine],
    set(ratio: number, animate = false) {
      const r = Phaser.Math.Clamp(ratio, 0, 1);
      front.width = Math.round(full * r);
      shine.width = front.width;
      if (animate && r < shown) {
        // 잃은 만큼 흰 띠가 남았다가 줄어든다
        under.setFillStyle(0xfff0c0);
        scene.tweens.add({ targets: under, width: Math.round(full * r), duration: 450, delay: 220, onComplete: () => under.setFillStyle(dark) });
      } else {
        under.width = Math.round(full * r);
      }
      shown = r;
    },
    setVisible(v: boolean) {
      [frame, under, front, shine].forEach((o) => o.setVisible(v));
    },
  };
}

export function vibrate(ms: number) {
  if (navigator.vibrate) navigator.vibrate(ms);
}
