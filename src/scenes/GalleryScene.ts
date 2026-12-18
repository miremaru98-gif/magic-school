import Phaser from 'phaser';
import { makeCreatures } from '../gfx/creatures';
import { makeBackgrounds } from '../gfx/backgrounds';
import { makeUi } from '../gfx/ui';
import { panel, text } from '../ui/widgets';

// 개발용: ?gallery 로 열면 임시 도트를 한 화면에 모아 보여 준다.
export class GalleryScene extends Phaser.Scene {
  constructor() {
    super('Gallery');
  }

  create() {
    makeUi(this);
    makeCreatures(this);
    makeBackgrounds(this);
    this.add.image(0, 0, 'bg_forest').setOrigin(0);
    this.add.image(0, 300, 'bg_yard').setOrigin(0).setCrop(0, 0, 360, 170);
    const ys = 180;
    this.add.image(200, ys + 30, 'slime').setOrigin(0.5, 1);
    this.add.image(120, ys + 30, 'lizard').setOrigin(0.5, 1);
    this.add.image(290, ys + 40, 'bigslime').setOrigin(0.5, 1);
    this.add.image(60, 290, 'wizard').setOrigin(0.5, 1);
    this.add.image(40, 420, 'scarecrow').setOrigin(0.5, 1);
    ['fox', 'butterfly', 'mole', 'proj_fire', 'proj_water', 'orb', 'orb_empty'].forEach((k, i) => this.add.image(100 + i * 30, 340, k));
    panel(this, 10, 480, 220, 70, 'ui_parch');
    text(this, 22, 492, '노아: 좋은 아침이에요!\n오늘은 학교생활 안내예요.', '#3b2412');
    panel(this, 240, 480, 110, 40, 'ui_btn');
    text(this, 295, 500, '시전', '#f0d080').setOrigin(0.5);
    panel(this, 10, 560, 200, 70, 'ui_ink');
    ['arrow_ink', 'arrow_gold', 'arrow_carved', 'arrow_red'].forEach((k, i) => this.add.image(40 + i * 26, 595, k).setScale(2));
    this.add.image(270, 590, 'ui_stone');
    this.add.image(270, 590, 'arrow_carved').setScale(2);
    this.add.image(322, 590, 'ui_stone');
    this.add.image(322, 590, 'arrow_gold').setScale(2).setAngle(90);
  }
}
