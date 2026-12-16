import Phaser from 'phaser';
import { BASE_W, BASE_H, COLORS, FONT } from '../config';
import { DEFAULT_TUNING, loadTuning, saveTuning, Tuning } from '../battle/tuning';
import { Button, text } from '../ui/widgets';

interface Row {
  label: string;
  show: (t: Tuning) => string;
  dec: (t: Tuning) => void;
  inc: (t: Tuning) => void;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const ROWS: Row[] = [
  { label: '제한시간', show: (t) => `${t.timeLimit}초`, dec: (t) => (t.timeLimit = clamp(t.timeLimit - 1, 2, 15)), inc: (t) => (t.timeLimit = clamp(t.timeLimit + 1, 2, 15)) },
  {
    label: '틀리면',
    show: (t) => (t.failRule === 'skip' ? '그 주문 실패' : '처음부터 다시'),
    dec: (t) => (t.failRule = t.failRule === 'skip' ? 'retry' : 'skip'),
    inc: (t) => (t.failRule = t.failRule === 'skip' ? 'retry' : 'skip'),
  },
  {
    label: '연타 보너스',
    show: (t) => `+${Math.round(t.comboStep * 100)}%`,
    dec: (t) => (t.comboStep = clamp(Math.round((t.comboStep - 0.05) * 100) / 100, 0, 0.5)),
    inc: (t) => (t.comboStep = clamp(Math.round((t.comboStep + 0.05) * 100) / 100, 0, 0.5)),
  },
  { label: '구슬 회복', show: (t) => `턴당 ${t.orbRegen}`, dec: (t) => (t.orbRegen = clamp(t.orbRegen - 1, 1, 6)), inc: (t) => (t.orbRegen = clamp(t.orbRegen + 1, 1, 6)) },
  { label: '최대 구슬', show: (t) => `${t.maxOrbs}개`, dec: (t) => (t.maxOrbs = clamp(t.maxOrbs - 1, 2, 8)), inc: (t) => (t.maxOrbs = clamp(t.maxOrbs + 1, 2, 8)) },
  { label: '기억 슬롯', show: (t) => `${t.slots}칸`, dec: (t) => (t.slots = clamp(t.slots - 1, 1, 4)), inc: (t) => (t.slots = clamp(t.slots + 1, 1, 4)) },
  {
    label: '입력 순서',
    show: (t) => (t.randomKeys ? '매번 무작위' : '주문마다 고정'),
    dec: (t) => (t.randomKeys = !t.randomKeys),
    inc: (t) => (t.randomKeys = !t.randomKeys),
  },
];

// 수치 조정 화면. 전투를 직접 해 보며 숫자를 맞추기 위한 개발용 화면.
export class TuningScene extends Phaser.Scene {
  private from = '';

  constructor() {
    super('Tuning');
  }

  init(data: { from: string }) {
    this.from = data.from;
  }

  create() {
    const t = loadTuning();
    this.add.rectangle(0, 0, BASE_W, BASE_H, 0x070a1a, 0.94).setOrigin(0).setInteractive();
    this.add.text(BASE_W / 2, 10, '수치 조정', { fontFamily: FONT, fontSize: '12px', color: COLORS.text }).setOrigin(0.5, 0);
    text(this, BASE_W / 2, 26, '바꾼 값은 이 기기에 저장돼요', COLORS.textDim).setOrigin(0.5, 0);

    const vals: Phaser.GameObjects.Text[] = [];
    const refresh = () => ROWS.forEach((r, i) => vals[i].setText(r.show(t)));
    ROWS.forEach((r, i) => {
      const y = 48 + i * 30;
      text(this, 8, y + 5, r.label);
      new Button(this, 74, y, 20, 20, '-', () => {
        r.dec(t);
        saveTuning(t);
        refresh();
      });
      vals.push(text(this, 127, y + 5, '').setOrigin(0.5, 0));
      new Button(this, 158, y, 20, 20, '+', () => {
        r.inc(t);
        saveTuning(t);
        refresh();
      });
    });
    refresh();

    new Button(this, 10, 268, 76, 24, '기본값', () => {
      Object.assign(t, DEFAULT_TUNING);
      saveTuning(t);
      refresh();
    });
    new Button(this, 94, 268, 76, 24, '닫기', () => {
      this.scene.stop();
      this.scene.resume(this.from);
    }, 0x2f3d8a);
  }
}
