import Phaser from 'phaser';
import { BASE_W, COLORS } from '../config';
import { COMPANIONS, CompanionId, ELEMENT_NAME, MONSTERS, PETS, PetId, SPELLS } from '../battle/data';
import { loadTuning } from '../battle/tuning';
import { makeUi, INK } from '../gfx/ui';
import { makeCreatures } from '../gfx/creatures';
import { makeBackgrounds } from '../gfx/backgrounds';
import { ANGLE, Button, panel, text } from '../ui/widgets';

interface PracticeChoice {
  monster: number;
  pet: number; // -1 = 없음
  companion: number; // -1 = 없음
  memorized: string[];
}

const lastChoice: PracticeChoice = { monster: 1, pet: -1, companion: -1, memorized: ['spark', 'droplet', 'shield'] };

// M2 전투 연습 메뉴: 상대·펫·동료·기억할 주문을 고르고 전투로 들어간다.
export class PracticeMenuScene extends Phaser.Scene {
  constructor() {
    super('PracticeMenu');
  }

  create() {
    makeUi(this);
    makeCreatures(this);
    makeBackgrounds(this);
    this.cameras.main.fadeIn(250, 0, 0, 0);
    const c = lastChoice;
    const tuning = loadTuning();
    c.memorized = c.memorized.slice(0, tuning.slots);

    this.add.image(0, 0, 'bg_yard').setOrigin(0).setAlpha(0.35);
    panel(this, 12, 14, 336, 612, 'ui_parch');
    text(this, BASE_W / 2, 30, '전투 연습', INK, 'title').setOrigin(0.5, 0);
    text(this, BASE_W / 2, 52, '— 실전기초 보충 —', COLORS.inkDim, 'small').setOrigin(0.5, 0);

    // 상대 미리보기
    const preview = this.add.image(BASE_W / 2, 170, MONSTERS[c.monster].sprite).setOrigin(0.5, 1);
    const names = MONSTERS.map((m) => `${m.name} · ${ELEMENT_NAME[m.element]}`);
    this.selector(180, '상대', names, c.monster, (i) => {
      c.monster = i;
      preview.setTexture(MONSTERS[i].sprite);
    });
    const petImg = this.add.image(300, 222, 'fox').setVisible(false);
    const petDesc = text(this, 92, 232, '', COLORS.inkDim, 'small');
    const updatePet = () => {
      petDesc.setText(c.pet >= 0 ? `${PETS[c.pet].type} · ${PETS[c.pet].desc}` : '');
      petImg.setVisible(c.pet >= 0);
      if (c.pet >= 0) petImg.setTexture(PETS[c.pet].id);
    };
    this.selector(208, '펫', ['없음', ...PETS.map((p) => p.name)], c.pet + 1, (i) => {
      c.pet = i - 1;
      updatePet();
    });
    updatePet();
    this.selector(250, '동료', ['없음', ...COMPANIONS.map((x) => x.name)], c.companion + 1, (i) => (c.companion = i - 1));

    const header = text(this, 30, 292, '', INK);
    const marks: Phaser.GameObjects.Text[] = [];
    const refresh = () => {
      header.setText(`기억할 주문  ${c.memorized.length} / ${tuning.slots}칸`);
      SPELLS.forEach((s, i) => marks[i].setText(c.memorized.includes(s.id) ? '◆' : '◇'));
    };
    SPELLS.forEach((s, i) => {
      const y = 314 + i * 34;
      const row = panel(this, 26, y, 308, 30, 'ui_parch').setInteractive({ useHandCursor: true });
      marks.push(text(this, 36, y + 8, '', '#8a5a10'));
      text(this, 54, y + 8, s.name, INK);
      for (let k = 0; k < s.cost; k++) this.add.image(148 + k * 15, y + 15, 'orb');
      s.keys.forEach((key, j) => this.add.image(214 + j * 22, y + 15, 'arrow_ink').setAngle(ANGLE[key]));
      row.on('pointerdown', () => {
        const at = c.memorized.indexOf(s.id);
        if (at >= 0) c.memorized.splice(at, 1);
        else if (c.memorized.length < tuning.slots) c.memorized.push(s.id);
        refresh();
      });
    });
    refresh();

    text(this, BASE_W / 2, 458, '상성  물 → 불 → 식물 → 흙 → 공기 → 물', INK, 'small').setOrigin(0.5, 0);
    text(this, BASE_W / 2, 472, '앞이 뒤를 이긴다 (×1.5, 반대는 ×0.5)', COLORS.inkDim, 'small').setOrigin(0.5, 0);

    new Button(this, 60, 500, 240, 44, '전투 시작', () => {
      if (c.memorized.length === 0) return;
      this.scene.start('Battle', {
        monster: MONSTERS[c.monster],
        pet: c.pet >= 0 ? (PETS[c.pet].id as PetId) : null,
        companion: c.companion >= 0 ? (COMPANIONS[c.companion].id as CompanionId) : null,
        memorized: c.memorized,
      });
    }, 'title');
    new Button(this, 60, 556, 114, 34, '수치 조정', () => {
      this.scene.pause();
      this.scene.launch('Tuning', { from: 'PracticeMenu' });
    });
    new Button(this, 186, 556, 114, 34, '타이틀', () => this.scene.start('Title'));

    this.events.on('resume', () => this.scene.restart());
  }

  private selector(y: number, label: string, options: string[], start: number, onChange: (i: number) => void) {
    let i = start;
    text(this, 30, y + 7, label, INK);
    const box = panel(this, 84, y, 250, 26, 'ui_ink').setInteractive({ useHandCursor: true });
    text(this, 94, y + 6, '◀', COLORS.gold);
    text(this, 314, y + 6, '▶', COLORS.gold);
    const val = text(this, 209, y + 6, options[i], COLORS.text).setOrigin(0.5, 0);
    box.on('pointerdown', (p: Phaser.Input.Pointer) => {
      i = (i + (p.worldX > 209 ? 1 : -1) + options.length) % options.length;
      val.setText(options[i]);
      onChange(i);
    });
  }
}
