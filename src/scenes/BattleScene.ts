import Phaser from 'phaser';
import { BASE_W, COLORS } from '../config';
import { COMPANIONS, CompanionId, Dir, ELEMENT_COLOR, ELEMENT_NAME, Monster, PETS, PetId, SPELLS, Spell } from '../battle/data';
import {
  BattleEvent,
  BattleState,
  CastResult,
  QueuedCast,
  canQueue,
  createBattle,
  currentIntent,
  keysFor,
  queueCost,
  resolveTurn,
  timeLimit,
} from '../battle/logic';
import { loadTuning } from '../battle/tuning';
import { makeSprites } from '../battle/sprites';
import { Button, DPad, bar, text, vibrate } from '../ui/widgets';

interface BattleInit {
  monster: Monster;
  pet: PetId | null;
  companion: CompanionId | null;
  memorized: string[];
}

const ANGLE: Record<Dir, number> = { up: 0, down: 180, left: -90, right: 90 };
type Phase = 'select' | 'ready' | 'input' | 'resolve' | 'end';

export class BattleScene extends Phaser.Scene {
  private init_!: BattleInit;
  private st!: BattleState;
  private phase: Phase = 'select';
  private queue: QueuedCast[] = [];
  private spells: Spell[] = [];

  // 입력 단계
  private castIdx = 0;
  private keyPos = 0;
  private results: CastResult[] = [];
  private timeLeft = 0;
  private timeTotal = 0;

  // 화면 요소
  private enemy!: Phaser.GameObjects.Image;
  private enemyHpBar!: ReturnType<typeof bar>;
  private enemyHpText!: Phaser.GameObjects.Text;
  private intentText!: Phaser.GameObjects.Text;
  private playerHpBar!: ReturnType<typeof bar>;
  private playerHpText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private orbIcons: Phaser.GameObjects.Image[] = [];
  private log!: Phaser.GameObjects.Text;
  private queueText!: Phaser.GameObjects.Text;
  private seqLayer!: Phaser.GameObjects.Container;
  private timerBar!: ReturnType<typeof bar>;
  private slotButtons: Button[] = [];
  private castBtn!: Button;
  private clearBtn!: Button;
  private dpad!: DPad;
  private shownEnemyHp = 0;
  private shownPlayerHp = 0;

  constructor() {
    super('Battle');
  }

  init(data: BattleInit) {
    this.init_ = data;
    this.queue = [];
    this.orbIcons = [];
    this.slotButtons = [];
    this.phase = 'select';
  }

  create() {
    makeSprites(this);
    const tuning = loadTuning();
    const { monster, pet, companion, memorized } = this.init_;
    this.st = createBattle({ monster, pet, companion, tuning });
    this.spells = memorized.map((id) => SPELLS.find((s) => s.id === id)!).filter(Boolean);
    this.shownEnemyHp = this.st.enemyHp;
    this.shownPlayerHp = this.st.playerHp;
    this.cameras.main.fadeIn(250, 11, 15, 36);

    // 배경: 숲 바닥 느낌
    const g = this.add.graphics();
    g.fillStyle(0x10203a).fillRect(0, 0, BASE_W, 110);
    g.fillStyle(0x1a2e2a).fillRect(0, 96, BASE_W, 16);
    g.fillStyle(0x0b0f24).fillRect(0, 112, BASE_W, 208);

    // 적
    text(this, 6, 4, monster.name);
    const probe = text(this, 0, 0, monster.name);
    const nameW = probe.width;
    probe.destroy();
    text(this, 10 + nameW, 4, ELEMENT_NAME[monster.element], '#0b0f24')
      .setBackgroundColor('#' + ELEMENT_COLOR[monster.element].toString(16).padStart(6, '0'))
      .setPadding(2, 0, 2, 0);
    this.enemyHpBar = bar(this, 6, 17, 130, 6, 0xd04a4a);
    this.enemyHpText = text(this, 174, 14, '', COLORS.text).setOrigin(1, 0);
    this.intentText = text(this, 6, 27, '', '#ffd27a');
    this.enemy = this.add.image(BASE_W / 2, 100, monster.sprite).setOrigin(0.5, 1).setScale(monster.scale);
    this.tweens.add({ targets: this.enemy, scaleY: monster.scale * 1.04, duration: 700, yoyo: true, repeat: -1 });

    // 아군 줄
    if (pet) {
      this.add.image(14, 120, pet).setScale(1);
      text(this, 22, 114, PETS.find((p) => p.id === pet)!.name, COLORS.textDim);
    }
    if (companion) {
      text(this, 174, 114, `동료: ${COMPANIONS.find((c) => c.id === companion)!.name}`, COLORS.textDim).setOrigin(1, 0);
    }

    // 기록
    this.add.rectangle(4, 128, 172, 26, 0x131838).setOrigin(0).setStrokeStyle(1, 0x2a3466);
    this.log = text(this, 8, 131, '', COLORS.text).setWordWrapWidth(166, true).setLineSpacing(1);

    // 플레이어
    text(this, 6, 158, 'HP');
    this.playerHpBar = bar(this, 22, 160, 80, 6, 0x5ac46a);
    this.playerHpText = text(this, 106, 158, '');
    this.statusText = text(this, 174, 158, '', '#ff9a5a').setOrigin(1, 0);
    text(this, 6, 171, '구슬');
    for (let i = 0; i < tuning.maxOrbs; i++) {
      this.orbIcons.push(this.add.image(34 + i * 12, 176, 'orb').setScale(2));
    }

    // 대기열 / 입력 영역
    this.queueText = text(this, 6, 186, '', COLORS.textDim).setWordWrapWidth(168, true);
    this.seqLayer = this.add.container(0, 0);
    this.timerBar = bar(this, 6, 209, 168, 4, 0xffd27a);
    this.timerBar.back.setVisible(false);
    this.timerBar.front.setVisible(false);

    // 주문 슬롯
    const n = this.spells.length;
    const w = Math.floor((172 - (n - 1) * 3) / n);
    this.spells.forEach((s, i) => {
      const b = new Button(this, 4 + i * (w + 3), 214, w, 28, `${s.name}\n${'●'.repeat(s.cost)}`, () => this.addToQueue(s));
      this.slotButtons.push(b);
    });

    // 아래: 방향 패드 + 버튼
    this.dpad = new DPad(this, BASE_W / 2, 284, 22, 2);
    this.dpad.onDir = (d) => this.onDir(d);
    this.clearBtn = new Button(this, 4, 252, 46, 22, '비우기', () => this.clearQueue());
    this.castBtn = new Button(this, 130, 252, 46, 30, '시전', () => this.startInput(), 0x2f3d8a);
    new Button(this, 4, 296, 46, 18, '메뉴', () => this.scene.start('PracticeMenu'));
    new Button(this, 130, 296, 46, 18, '조정', () => {
      this.scene.pause();
      this.scene.launch('Tuning', { from: 'Battle' });
    });
    this.events.on('resume', () => {
      // 조정값은 다음 전투부터 적용
      this.say('바꾼 값은 다음 전투부터 적용돼요.');
    });

    this.say(`${monster.name}${monster.boss ? '!!' : ''} 나타났다. 쓸 주문을 고르고 [시전].`);
    this.refresh();
  }

  update(_t: number, dtMs: number) {
    if (this.phase !== 'input') return;
    this.timeLeft -= dtMs / 1000;
    this.timerBar.set(this.timeLeft / this.timeTotal);
    if (this.timeLeft <= 0) this.timeOut();
  }

  // ───────── 고르기 단계

  private addToQueue(s: Spell) {
    if (this.phase !== 'select') return;
    if (!canQueue(this.st, this.queue, s)) {
      this.say('구슬이 모자라요.');
      vibrate(30);
      return;
    }
    this.queue.push({ spell: s, keys: keysFor(s, this.st.setup.tuning) });
    this.refresh();
  }

  private clearQueue() {
    if (this.phase !== 'select') return;
    this.queue = [];
    this.refresh();
  }

  private refresh() {
    const s = this.st;
    this.enemyHpBar.set(this.shownEnemyHp / s.enemyMaxHp);
    this.enemyHpText.setText(`${this.shownEnemyHp}/${s.enemyMaxHp}`);
    this.playerHpBar.set(this.shownPlayerHp / s.playerMaxHp);
    this.playerHpText.setText(`${this.shownPlayerHp}/${s.playerMaxHp}`);
    this.statusText.setText(s.burn > 0 ? `불붙음 ${s.burn}` : '');

    const intent = currentIntent(s);
    const warn = intent.kind === 'big' ? '!! ' : '';
    this.intentText.setText(intent.kind === 'idle' ? `다음: ${intent.label}` : `다음: ${warn}${intent.label} ${intent.power}`);
    this.intentText.setColor(intent.kind === 'big' ? '#ff6a5a' : '#ffd27a');

    const reserved = queueCost(this.queue);
    this.orbIcons.forEach((o, i) => {
      if (i < s.orbs - reserved) o.setTexture('orb').setAlpha(1);
      else if (i < s.orbs) o.setTexture('orb').setAlpha(0.35);
      else o.setTexture('orbEmpty').setAlpha(1);
    });

    if (this.phase === 'select') {
      this.queueText.setText(this.queue.length ? `대기열: ${this.queue.map((q) => q.spell.name).join(' · ')}` : '대기열: (주문을 눌러 쌓기)');
    }
    const selecting = this.phase === 'select';
    this.slotButtons.forEach((b, i) => b.setEnabled(selecting && canQueue(s, this.queue, this.spells[i])));
    this.castBtn.setEnabled(selecting);
    this.clearBtn.setEnabled(selecting && this.queue.length > 0);
    this.dpad.setActive(this.phase === 'input');
  }

  // ───────── 입력 단계

  private startInput() {
    if (this.phase !== 'select') return;
    if (this.queue.length === 0) {
      // 아무것도 안 하고 턴 넘기기 (구슬 모으기)
      this.resolve([]);
      return;
    }
    this.phase = 'ready';
    this.castIdx = 0;
    this.keyPos = 0;
    this.results = [];
    this.timeTotal = timeLimit(this.st);
    this.timeLeft = this.timeTotal;
    this.queueText.setText('');
    this.refresh();
    this.say('준비…');
    this.timerBar.back.setVisible(true);
    this.timerBar.front.setVisible(true);
    this.timerBar.set(1);
    this.drawSequence();
    this.time.delayedCall(600, () => {
      this.phase = 'input';
      this.say('지금! 방향을 순서대로.');
      this.refresh();
    });
  }

  private drawSequence(flashWrong = false) {
    this.seqLayer.removeAll(true);
    const cur = this.queue[this.castIdx];
    if (!cur) return;
    const nameT = text(this, 6, 186, `${this.castIdx + 1}/${this.queue.length} ${cur.spell.name}`, COLORS.text);
    this.seqLayer.add(nameT);
    const startX = 76;
    cur.keys.forEach((k, i) => {
      const done = i < this.keyPos;
      const img = this.add.image(startX + i * 13, 192, 'arrow').setAngle(ANGLE[k]);
      img.setTint(flashWrong ? 0xff5a5a : done ? 0x6ae07a : i === this.keyPos ? 0xffffff : 0x6a70a0);
      this.seqLayer.add(img);
    });
    const rest = this.queue.slice(this.castIdx + 1).map((q) => q.spell.name);
    if (rest.length) this.seqLayer.add(text(this, 6, 197, `다음: ${rest.join(' · ')}`, COLORS.textDim));
  }

  private onDir(d: Dir) {
    if (this.phase !== 'input') return;
    const cur = this.queue[this.castIdx];
    if (d === cur.keys[this.keyPos]) {
      this.keyPos += 1;
      if (this.keyPos >= cur.keys.length) {
        this.results.push('success');
        this.flashCast(cur.spell, true);
        this.nextCast();
      } else {
        this.drawSequence();
      }
      return;
    }
    vibrate(60);
    this.cameras.main.shake(80, 0.004);
    if (this.st.setup.tuning.failRule === 'retry') {
      this.keyPos = 0;
      this.drawSequence(true);
      this.time.delayedCall(120, () => this.phase === 'input' && this.drawSequence());
    } else {
      this.results.push('fail');
      this.flashCast(cur.spell, false);
      this.nextCast();
    }
  }

  private flashCast(s: Spell, ok: boolean) {
    const t = text(this, 90, 186, ok ? `${s.name}!` : '실패', ok ? '#6ae07a' : '#ff5a5a').setOrigin(0.5, 0).setDepth(5);
    t.setBackgroundColor('#0b0f24');
    this.tweens.add({ targets: t, y: 176, alpha: 0, duration: 450, onComplete: () => t.destroy() });
  }

  private nextCast() {
    this.castIdx += 1;
    this.keyPos = 0;
    if (this.castIdx >= this.queue.length) {
      this.finishInput();
    } else {
      this.drawSequence();
    }
  }

  private timeOut() {
    // 이미 시작한 주문은 실패, 시작 못 한 주문은 구슬 반환
    for (let i = this.castIdx; i < this.queue.length; i++) {
      this.results.push(i === this.castIdx && this.keyPos > 0 ? 'fail' : 'skipped');
    }
    this.finishInput();
  }

  private finishInput() {
    this.phase = 'resolve';
    this.seqLayer.removeAll(true);
    this.timerBar.back.setVisible(false);
    this.timerBar.front.setVisible(false);
    this.resolve(this.results);
  }

  // ───────── 결과 연출

  private resolve(results: CastResult[]) {
    this.phase = 'resolve';
    this.refresh();
    const events = resolveTurn(this.st, this.queue, results);
    this.queue = [];
    this.playEvents(events, 0);
  }

  private playEvents(events: BattleEvent[], i: number) {
    if (i >= events.length) {
      this.shownEnemyHp = this.st.enemyHp;
      this.shownPlayerHp = this.st.playerHp;
      if (this.st.over) {
        this.showResult();
        return;
      }
      this.phase = 'select';
      this.refresh();
      this.say(`${this.st.turn}턴. 쓸 주문을 고르세요.`);
      return;
    }
    const e = events[i];
    this.say(e.text);
    let wait = 650;
    switch (e.kind) {
      case 'cast':
      case 'ally':
        this.shownEnemyHp = Math.max(0, this.shownEnemyHp - e.dmg);
        this.hitEnemy(e.dmg, e.kind === 'cast' ? e.mult : 1);
        break;
      case 'enemy':
      case 'burn':
        this.shownPlayerHp = Math.max(0, this.shownPlayerHp - e.dmg);
        this.cameras.main.shake(140, 0.01);
        this.cameras.main.flash(120, 120, 20, 20);
        vibrate(80);
        break;
      case 'fizzle':
        wait = 450;
        break;
      case 'win':
        this.tweens.add({ targets: this.enemy, alpha: 0, y: this.enemy.y + 8, duration: 500 });
        break;
    }
    this.refresh();
    this.time.delayedCall(wait, () => this.playEvents(events, i + 1));
  }

  private hitEnemy(dmg: number, mult: number) {
    this.enemy.setAlpha(0.35);
    this.time.delayedCall(90, () => this.enemy.setAlpha(1));
    this.tweens.add({ targets: this.enemy, x: BASE_W / 2 + 3, duration: 40, yoyo: true, repeat: 1 });
    const color = mult > 1 ? '#ffd27a' : mult < 1 ? '#8a90b8' : '#ffffff';
    const t = text(this, BASE_W / 2 + Phaser.Math.Between(-16, 16), 56, `${dmg}`, color, mult > 1 ? 12 : 10).setOrigin(0.5).setDepth(5);
    this.tweens.add({ targets: t, y: 40, alpha: 0, duration: 700, onComplete: () => t.destroy() });
  }

  private showResult() {
    this.phase = 'end';
    this.refresh();
    const win = this.st.over === 'win';
    const m = this.init_.monster;
    const layer = this.add.container(0, 0).setDepth(10);
    layer.add(this.add.rectangle(10, 90, 160, 120, 0x0b0f24, 0.96).setOrigin(0).setStrokeStyle(1, 0x5a64a8));
    let title = win ? '승리!' : '패배…';
    const lines = [`걸린 턴: ${this.st.turn}`, `최대 연타: ${this.st.maxCombo}`];
    if (win) {
      const drops = [...m.drops];
      if (this.init_.pet === 'mole') drops.push('별풀');
      lines.push(`얻은 것: ${drops.length ? drops.join(', ') : '없음'}`);
    } else if (m.boss && this.init_.companion === 'senior') {
      title = '선배가 마무리했다';
      lines.push('(스토리에선 져도 이야기가 이어져요)');
    }
    layer.add(text(this, 90, 100, title, win ? '#ffd27a' : '#ff8a7a', 12).setOrigin(0.5, 0));
    layer.add(text(this, 18, 120, lines.join('\n'), COLORS.text).setWordWrapWidth(146, true).setLineSpacing(2));
    layer.add(new Button(this, 18, 182, 68, 20, '다시', () => this.scene.start('Battle', this.init_)));
    layer.add(new Button(this, 94, 182, 68, 20, '메뉴', () => this.scene.start('PracticeMenu')));
  }

  private say(s: string) {
    this.log.setText(s);
  }
}
