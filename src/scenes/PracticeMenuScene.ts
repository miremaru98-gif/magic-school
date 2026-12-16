import Phaser from 'phaser';
import { BASE_W, COLORS, FONT } from '../config';
import { COMPANIONS, CompanionId, MONSTERS, PETS, PetId, SPELLS, ELEMENT_NAME } from '../battle/data';
import { loadTuning } from '../battle/tuning';
import { makeSprites } from '../battle/sprites';
import { Button, text } from '../ui/widgets';

export interface PracticeChoice {
  monster: number;
  pet: number; // -1 = 없음
  companion: number; // -1 = 없음
  memorized: string[];
}

const DEFAULT_CHOICE: PracticeChoice = { monster: 1, pet: -1, companion: -1, memorized: ['spark', 'droplet', 'shield'] };
let lastChoice: PracticeChoice = { ...DEFAULT_CHOICE, memorized: [...DEFAULT_CHOICE.memorized] };

// M2 전투 연습 메뉴: 상대·펫·동료·기억할 주문을 고르고 전투로 들어간다.
export class PracticeMenuScene extends Phaser.Scene {
  constructor() {
    super('PracticeMenu');
  }

  create() {
    makeSprites(this);
    this.cameras.main.fadeIn(250, 11, 15, 36);
    const c = lastChoice;
    const tuning = loadTuning();
    c.memorized = c.memorized.slice(0, tuning.slots);

    this.add.text(BASE_W / 2, 8, '전투 연습', { fontFamily: FONT, fontSize: '12px', color: COLORS.text }).setOrigin(0.5, 0);

    const monsterNames = MONSTERS.map((m) => `${m.name} (${ELEMENT_NAME[m.element]})`);
    this.selector(32, '상대', monsterNames, c.monster, (i) => (c.monster = i));
    this.selector(54, '펫', ['없음', ...PETS.map((p) => `${p.name}`)], c.pet + 1, (i) => (c.pet = i - 1));
    const petDesc = text(this, 60, 70, '', COLORS.textDim, 10);
    const updatePetDesc = () => petDesc.setText(c.pet >= 0 ? `${PETS[c.pet].type}: ${PETS[c.pet].desc}` : '');
    updatePetDesc();
    this.events.on('sel', updatePetDesc);
    this.selector(86, '동료', ['없음', ...COMPANIONS.map((x) => x.name)], c.companion + 1, (i) => (c.companion = i - 1));

    const header = text(this, 8, 112, '');
    const rows: Phaser.GameObjects.Text[] = [];
    const refresh = () => {
      header.setText(`기억할 주문 ${c.memorized.length}/${tuning.slots}`);
      SPELLS.forEach((s, i) => rows[i].setText(`${c.memorized.includes(s.id) ? '■' : '□'} ${s.name}`));
    };
    SPELLS.forEach((s, i) => {
      const y = 128 + i * 18;
      const hit = this.add.rectangle(6, y - 2, 168, 16, 0x161b3d).setOrigin(0).setInteractive({ useHandCursor: true });
      rows.push(text(this, 10, y, ''));
      text(this, 78, y, '●'.repeat(s.cost), '#8fd0ff');
      s.keys.forEach((k, j) => {
        const angle = { up: 0, down: 180, left: -90, right: 90 }[k];
        this.add.image(116 + j * 11, y + 6, 'arrow').setAngle(angle).setTint(0x8a90b8);
      });
      hit.on('pointerdown', () => {
        const at = c.memorized.indexOf(s.id);
        if (at >= 0) c.memorized.splice(at, 1);
        else if (c.memorized.length < tuning.slots) c.memorized.push(s.id);
        refresh();
      });
    });
    refresh();

    text(this, BASE_W / 2, 206, '상성: 물→불→식물→흙→공기→물', COLORS.textDim).setOrigin(0.5, 0);
    text(this, BASE_W / 2, 220, '(앞이 뒤를 이긴다 ×1.5 / 반대 ×0.5)', COLORS.textDim).setOrigin(0.5, 0);

    new Button(this, 20, 244, 140, 26, '전투 시작', () => {
      if (c.memorized.length === 0) return;
      this.scene.start('Battle', {
        monster: MONSTERS[c.monster],
        pet: c.pet >= 0 ? (PETS[c.pet].id as PetId) : null,
        companion: c.companion >= 0 ? (COMPANIONS[c.companion].id as CompanionId) : null,
        memorized: c.memorized,
      });
    }, 0x2f3d8a);
    new Button(this, 20, 278, 66, 22, '조정', () => {
      this.scene.pause();
      this.scene.launch('Tuning', { from: 'PracticeMenu' });
    });
    new Button(this, 94, 278, 66, 22, '타이틀', () => this.scene.start('Title'));

    this.events.on('resume', () => this.scene.restart());
  }

  private selector(y: number, label: string, options: string[], start: number, onChange: (i: number) => void) {
    let i = start;
    text(this, 8, y + 3, label);
    const box = this.add.rectangle(40, y, 134, 16, 0x161b3d).setOrigin(0).setStrokeStyle(1, 0x3a4380);
    text(this, 44, y + 3, '◀', COLORS.textDim);
    text(this, 164, y + 3, '▶', COLORS.textDim);
    const val = text(this, 107, y + 3, options[i]).setOrigin(0.5, 0);
    box.setInteractive({ useHandCursor: true });
    box.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const right = p.worldX > 107;
      i = (i + (right ? 1 : -1) + options.length) % options.length;
      val.setText(options[i]);
      onChange(i);
      this.events.emit('sel');
    });
  }
}
