import Phaser from 'phaser';
import { BASE_W, BASE_H, COLORS, FONT, FONT_SMALL } from '../config';

// M1 확인용 화면: 기준 해상도와 현재 확대 배율을 보여 준다. M2부터 전투 화면으로 바뀐다.
export class PlaceholderScene extends Phaser.Scene {
  constructor() {
    super('Placeholder');
  }

  create() {
    this.cameras.main.fadeIn(300, 11, 15, 36);
    const g = this.add.graphics();
    // 16×16 격자: 타일 규격 확인용
    g.lineStyle(1, 0x1d2250);
    for (let x = 0; x <= BASE_W; x += 16) g.lineBetween(x + 0.5, 0, x + 0.5, BASE_H);
    for (let y = 0; y <= BASE_H; y += 16) g.lineBetween(0, y + 0.5, BASE_W, y + 0.5);

    // 16×24 캐릭터 자리
    g.fillStyle(0x4a5aa8);
    g.fillRect(82, 140, 16, 24);
    g.fillStyle(0xf2c9a0);
    g.fillRect(85, 142, 10, 8);

    this.add.text(BASE_W / 2, 30, '프로토타입 M1', { fontFamily: FONT, fontSize: '12px', color: COLORS.text }).setOrigin(0.5, 0);
    const info = this.add
      .text(BASE_W / 2, 190, '', { fontFamily: FONT_SMALL, fontSize: '10px', color: COLORS.textDim, align: 'center' })
      .setOrigin(0.5, 0);
    const update = () => info.setText(`기준 ${BASE_W}×${BASE_H}\n확대 ×${this.scale.zoom}\n다음: 전투 시스템`);
    update();
    this.scale.on('resize', update);
    window.addEventListener('resize', () => this.time.delayedCall(50, update));

    const back = this.add.text(BASE_W / 2, 290, '‹ 타이틀로', { fontFamily: FONT_SMALL, fontSize: '10px', color: COLORS.text }).setOrigin(0.5, 0);
    back.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.scene.start('Title'));
  }
}
