import Phaser from 'phaser';
import { BASE_W, COLORS } from '../config';
import { COMPANIONS, CompanionId, Dir, ELEMENT_COLOR, ELEMENT_NAME, Element, Monster, PETS, PetId, SPELLS, Spell } from '../battle/data';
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
import { josa } from '../josa';
import { makeUi, INK } from '../gfx/ui';
import { makeCreatures } from '../gfx/creatures';
import { makeBackgrounds } from '../gfx/backgrounds';
import { ANGLE, Button, DPad, bar, panel, text, vibrate } from '../ui/widgets';

interface BattleInit {
  monster: Monster;
  pet: PetId | null;
  companion: CompanionId | null;
  memorized: string[];
}

type Phase = 'select' | 'ready' | 'input' | 'resolve' | 'end';

const WIZ_X = 74;
const WIZ_Y = 292;
const ENEMY_X = 226;
const ENEMY_Y = 228;

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

export class BattleScene extends Phaser.Scene {
  private cfg!: BattleInit;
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

  // 무대
  private enemy!: Phaser.GameObjects.Image;
  private enemyShadow!: Phaser.GameObjects.Image;
  private enemyBreath!: Phaser.Tweens.Tween;
  private wizard!: Phaser.GameObjects.Image;
  private petImg?: Phaser.GameObjects.Image;
  private shieldBubble?: Phaser.GameObjects.Ellipse;
  private burnFx?: Phaser.GameObjects.Particles.ParticleEmitter;

  // 화면 요소
  private enemyHp!: ReturnType<typeof bar>;
  private enemyHpText!: Phaser.GameObjects.Text;
  private intentLabel!: Phaser.GameObjects.Text;
  private playerHp!: ReturnType<typeof bar>;
  private playerHpText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private orbIcons: Phaser.GameObjects.Image[] = [];
  private log!: Phaser.GameObjects.Text;
  private seqLayer!: Phaser.GameObjects.Container;
  private timer!: ReturnType<typeof bar>;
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
    this.cfg = data;
    this.queue = [];
    this.orbIcons = [];
    this.slotButtons = [];
    this.phase = 'select';
    this.shieldBubble = undefined;
    this.burnFx = undefined;
  }

  create() {
    makeUi(this);
    makeCreatures(this);
    makeBackgrounds(this);
    const tuning = loadTuning();
    const { monster, pet, companion, memorized } = this.cfg;
    this.st = createBattle({ monster, pet, companion, tuning });
    this.spells = memorized.map((id) => SPELLS.find((s) => s.id === id)!).filter(Boolean);
    this.shownEnemyHp = this.st.enemyHp;
    this.shownPlayerHp = this.st.playerHp;
    this.cameras.main.fadeIn(300, 0, 0, 0);

    // ── 무대
    this.add.image(0, 0, monster.bg).setOrigin(0);
    this.enemyShadow = this.add.image(ENEMY_X, ENEMY_Y - 2, 'shadow').setScale(monster.boss ? 2.2 : 1.1, 1);
    this.enemy = this.add.image(ENEMY_X, ENEMY_Y, monster.sprite).setOrigin(0.5, 1);
    this.enemyBreath = this.tweens.add({ targets: this.enemy, scaleY: 1.04, scaleX: 0.98, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.add.image(WIZ_X, WIZ_Y - 2, 'shadow').setScale(0.8, 1);
    this.wizard = this.add.image(WIZ_X, WIZ_Y, 'wizard').setOrigin(0.5, 1);
    this.tweens.add({ targets: this.wizard, y: WIZ_Y - 1, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    if (pet) {
      this.add.image(WIZ_X + 40, WIZ_Y - 1, 'shadow').setScale(0.4, 0.6);
      this.petImg = this.add.image(WIZ_X + 40, WIZ_Y, pet).setOrigin(0.5, 1);
      this.tweens.add({ targets: this.petImg, y: WIZ_Y - (pet === 'butterfly' ? 10 : 2), duration: pet === 'butterfly' ? 500 : 400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }

    // ── 적 이름표
    panel(this, 8, 8, 214, 46, 'ui_ink');
    const nameT = text(this, 18, 15, monster.name, COLORS.text);
    text(this, 24 + nameT.width, 15, ELEMENT_NAME[monster.element], '#120a04', 'small')
      .setBackgroundColor(hex(ELEMENT_COLOR[monster.element]))
      .setPadding(3, 1, 3, 1);
    this.enemyHp = bar(this, 16, 34, 150, 12, 0xc8403a, 0x4a1410);
    this.enemyHpText = text(this, 214, 34, '', COLORS.text, 'small').setOrigin(1, 0);

    panel(this, 228, 8, 124, 46, 'ui_ink');
    text(this, 238, 14, '다음 행동', COLORS.textDim, 'small');
    this.intentLabel = text(this, 238, 30, '', COLORS.gold);

    // ── 플레이어 이름표
    panel(this, 180, 246, 172, 48, 'ui_ink');
    text(this, 190, 254, '체력', COLORS.textDim, 'small');
    this.playerHp = bar(this, 222, 254, 84, 10, 0x58b85a, 0x143a18);
    this.playerHpText = text(this, 344, 252, '', COLORS.text, 'small').setOrigin(1, 0);
    text(this, 190, 274, '구슬', COLORS.textDim, 'small');
    for (let i = 0; i < tuning.maxOrbs; i++) this.orbIcons.push(this.add.image(230 + i * 15, 280, 'orb'));
    this.statusText = text(this, 190, 230, '', '#ff9a5a', 'small');
    if (companion) {
      const comp = COMPANIONS.find((c) => c.id === companion)!;
      text(this, 10, 230, `함께: ${comp.name}`, COLORS.text, 'small').setBackgroundColor('#00000080').setPadding(3, 1, 3, 1);
    }

    // ── 기록 (양피지)
    panel(this, 8, 304, 344, 58, 'ui_parch');
    this.log = text(this, 20, 314, '', INK).setWordWrapWidth(320, true).setLineSpacing(3);

    // ── 주문 입력 줄
    panel(this, 8, 368, 344, 66, 'ui_ink');
    this.seqLayer = this.add.container(0, 0);
    this.timer = bar(this, 18, 418, 324, 8, 0xe8b840, 0x2a1e08);
    this.timer.setVisible(false);

    // ── 주문 슬롯
    const n = this.spells.length;
    const w = Math.floor((344 - (n - 1) * 6) / n);
    this.spells.forEach((s, i) => {
      const b = new Button(this, 8 + i * (w + 6), 440, w, 50, `${s.name}\n${'●'.repeat(s.cost)}`, () => this.addToQueue(s));
      this.slotButtons.push(b);
    });

    // ── 아래: 룬 돌 + 버튼
    this.dpad = new DPad(this, BASE_W / 2, 568, 48);
    this.dpad.onDir = (d) => this.onDir(d);
    this.clearBtn = new Button(this, 10, 508, 92, 40, '비우기', () => this.clearQueue());
    this.castBtn = new Button(this, 258, 502, 92, 52, '시 전', () => this.startInput(), 'title');
    new Button(this, 10, 596, 92, 34, '메뉴', () => this.scene.start('PracticeMenu'));
    new Button(this, 258, 596, 92, 34, '조정', () => {
      this.scene.pause();
      this.scene.launch('Tuning', { from: 'Battle' });
    });
    this.events.on('resume', () => this.say('바꾼 값은 다음 전투부터 적용돼요.'));

    this.say(`${josa(monster.name, '이/가')} ${monster.boss ? '앞을 막아섰다!' : '나타났다.'}\n쓸 주문을 눌러 쌓고 [시전].`);
    this.refresh();
  }

  update(_t: number, dtMs: number) {
    if (this.phase !== 'input') return;
    this.timeLeft -= dtMs / 1000;
    this.timer.set(this.timeLeft / this.timeTotal);
    if (this.timeLeft <= 0) this.timeOut();
  }

  // ───────── 고르기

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
    this.enemyHp.set(this.shownEnemyHp / s.enemyMaxHp, true);
    this.enemyHpText.setText(`${this.shownEnemyHp}/${s.enemyMaxHp}`);
    this.playerHp.set(this.shownPlayerHp / s.playerMaxHp, true);
    this.playerHpText.setText(`${this.shownPlayerHp}/${s.playerMaxHp}`);
    this.statusText.setText(s.burn > 0 ? `불붙음 ${s.burn}턴` : '');

    const intent = currentIntent(s);
    const big = intent.kind === 'big';
    this.intentLabel.setText(intent.kind === 'idle' ? intent.label : `${big ? '!! ' : ''}${intent.label} ${intent.power}`);
    this.intentLabel.setColor(big ? COLORS.red : COLORS.gold);

    const reserved = queueCost(this.queue);
    this.orbIcons.forEach((o, i) => {
      if (i < s.orbs - reserved) o.setTexture('orb').setAlpha(1);
      else if (i < s.orbs) o.setTexture('orb').setAlpha(0.3);
      else o.setTexture('orb_empty').setAlpha(1);
    });

    if (this.phase === 'select') this.drawQueue();
    const selecting = this.phase === 'select';
    this.slotButtons.forEach((b, i) => b.setEnabled(selecting && canQueue(s, this.queue, this.spells[i])));
    this.castBtn.setEnabled(selecting);
    this.clearBtn.setEnabled(selecting && this.queue.length > 0);
    this.dpad.setActive(this.phase === 'input');
  }

  private drawQueue() {
    this.seqLayer.removeAll(true);
    this.seqLayer.add(text(this, 18, 376, '대기열', COLORS.textDim, 'small'));
    if (!this.queue.length) {
      this.seqLayer.add(text(this, 18, 396, '아래 주문을 눌러 쌓으세요. 비워 두고 시전하면 구슬을 모아요.', COLORS.textDim, 'small').setWordWrapWidth(320));
      return;
    }
    let x = 18;
    this.queue.forEach((q) => {
      const t = text(this, x, 394, q.spell.name, COLORS.gold).setBackgroundColor('#2a1e3a').setPadding(4, 2, 4, 2);
      this.seqLayer.add(t);
      x += t.width + 6;
    });
  }

  // ───────── 입력

  private startInput() {
    if (this.phase !== 'select') return;
    if (this.queue.length === 0) {
      this.resolve([]);
      return;
    }
    this.phase = 'ready';
    this.castIdx = 0;
    this.keyPos = 0;
    this.results = [];
    this.timeTotal = timeLimit(this.st);
    this.timeLeft = this.timeTotal;
    this.refresh();
    this.say('지팡이를 들어 올린다…');
    this.timer.setVisible(true);
    this.timer.set(1);
    this.drawSequence();
    // 시전 준비: 발밑 마법진
    const ring = this.add.image(WIZ_X, WIZ_Y - 2, 'magic_ring').setAlpha(0).setScale(0.6);
    this.tweens.add({ targets: ring, alpha: 0.9, scale: 1, duration: 300 });
    this.tweens.add({ targets: ring, alpha: 0, duration: 300, delay: 500, onComplete: () => ring.destroy() });
    this.time.delayedCall(550, () => {
      this.phase = 'input';
      this.say('지금! 룬을 순서대로.');
      this.refresh();
    });
  }

  private drawSequence(flashWrong = false) {
    this.seqLayer.removeAll(true);
    const cur = this.queue[this.castIdx];
    if (!cur) return;
    this.seqLayer.add(text(this, 18, 376, `${this.castIdx + 1}/${this.queue.length}  ${cur.spell.name}`, COLORS.text));
    const rest = this.queue.slice(this.castIdx + 1).map((q) => q.spell.name);
    if (rest.length) this.seqLayer.add(text(this, 342, 378, `다음: ${rest.join('·')}`, COLORS.textDim, 'small').setOrigin(1, 0));
    const total = cur.keys.length;
    const startX = BASE_W / 2 - ((total - 1) * 30) / 2;
    cur.keys.forEach((k, i) => {
      const done = i < this.keyPos;
      const tex = flashWrong ? 'arrow_red' : done ? 'arrow_gold' : 'arrow_carved';
      const img = this.add.image(startX + i * 30, 402, tex).setAngle(ANGLE[k]).setScale(2);
      if (!flashWrong && i === this.keyPos) {
        img.setTexture('arrow_ink').setTint(0xf4ead0);
        this.tweens.add({ targets: img, scale: 2.3, duration: 260, yoyo: true, repeat: -1 });
      }
      this.seqLayer.add(img);
    });
  }

  private onDir(d: Dir) {
    if (this.phase !== 'input') return;
    const cur = this.queue[this.castIdx];
    if (d === cur.keys[this.keyPos]) {
      this.keyPos += 1;
      if (this.keyPos >= cur.keys.length) {
        this.results.push('success');
        this.castFlash(cur.spell, true);
        this.nextCast();
      } else {
        this.drawSequence();
      }
      return;
    }
    vibrate(60);
    this.cameras.main.shake(90, 0.006);
    if (this.st.setup.tuning.failRule === 'retry') {
      this.keyPos = 0;
      this.drawSequence(true);
      this.time.delayedCall(140, () => this.phase === 'input' && this.drawSequence());
    } else {
      this.results.push('fail');
      this.drawSequence(true);
      this.castFlash(cur.spell, false);
      this.time.delayedCall(120, () => this.nextCast());
      this.phase = 'ready';
      this.time.delayedCall(120, () => {
        if (this.phase === 'ready') this.phase = 'input';
      });
    }
  }

  private castFlash(s: Spell, ok: boolean) {
    // 지팡이 끝 반짝임
    const tip = this.staffTip();
    const burst = this.add.particles(tip.x, tip.y, 'spark', {
      speed: { min: 20, max: ok ? 70 : 30 },
      lifespan: 350,
      scale: { start: 1, end: 0 },
      tint: ok ? ELEMENT_COLOR[s.element] : 0x8a8a8a,
      emitting: false,
    });
    burst.explode(ok ? 10 : 6);
    this.time.delayedCall(500, () => burst.destroy());
    const t = text(this, BASE_W / 2, 368, ok ? `${s.name} 완성!` : `${s.name} 실패`, ok ? COLORS.green : COLORS.red).setOrigin(0.5, 1).setDepth(20);
    this.tweens.add({ targets: t, y: 356, alpha: 0, duration: 600, onComplete: () => t.destroy() });
  }

  private nextCast() {
    this.castIdx += 1;
    this.keyPos = 0;
    if (this.castIdx >= this.queue.length) this.finishInput();
    else this.drawSequence();
  }

  private timeOut() {
    for (let i = this.castIdx; i < this.queue.length; i++) this.results.push(i === this.castIdx && this.keyPos > 0 ? 'fail' : 'skipped');
    this.finishInput();
  }

  private finishInput() {
    if (this.phase === 'resolve') return;
    this.phase = 'resolve';
    this.seqLayer.removeAll(true);
    this.timer.setVisible(false);
    this.resolve(this.results);
  }

  // ───────── 결과 연출

  private resolve(results: CastResult[]) {
    this.phase = 'resolve';
    const queue = this.queue;
    this.refresh();
    const events = resolveTurn(this.st, queue, results);
    this.queue = [];
    this.playEvents(events);
  }

  private async playEvents(events: BattleEvent[]) {
    for (const e of events) {
      this.say(e.text);
      await this.animate(e);
    }
    this.shownEnemyHp = this.st.enemyHp;
    this.shownPlayerHp = this.st.playerHp;
    this.clearShield();
    if (this.st.over) {
      this.refresh();
      this.showResult();
      return;
    }
    this.phase = 'select';
    this.refresh();
    this.say(`${this.st.turn}턴. 쓸 주문을 고르세요.`);
  }

  private async animate(e: BattleEvent) {
    switch (e.kind) {
      case 'cast': {
        const spell = SPELLS.find((s) => s.name === e.name)!;
        await this.wizardCast();
        await this.projectile(this.staffTip(), spell.element, 260);
        this.shownEnemyHp = Math.max(0, this.shownEnemyHp - e.dmg);
        this.hitEnemy(e.dmg, e.mult, spell.element, e.combo);
        this.refresh();
        await this.wait(380);
        return;
      }
      case 'shield':
        await this.wizardCast();
        this.raiseShield();
        await this.wait(400);
        return;
      case 'cleanse':
        this.burnFx?.destroy();
        this.burnFx = undefined;
        this.puff(WIZ_X, WIZ_Y - 30, 0x9ad8ff, 14);
        await this.wait(400);
        return;
      case 'fizzle':
        await this.wizardFizzle();
        return;
      case 'refund':
        await this.wait(500);
        return;
      case 'ally': {
        if (e.who === '불씨여우' && this.petImg) {
          await this.tweenP({ targets: this.petImg, x: this.petImg.x + 6, duration: 90, yoyo: true });
          await this.projectile({ x: this.petImg.x + 8, y: this.petImg.y - 8 }, 'fire', 240, 0.6);
        } else {
          const comp = COMPANIONS.find((c) => c.name === e.who);
          await this.projectile({ x: -10, y: 200 }, comp?.element ?? 'air', 320);
        }
        this.shownEnemyHp = Math.max(0, this.shownEnemyHp - e.dmg);
        this.hitEnemy(e.dmg, 1, 'none', 0, true);
        this.refresh();
        await this.wait(320);
        return;
      }
      case 'orb':
        if (this.petImg) this.puff(this.petImg.x, this.petImg.y - 10, 0x9ad8ff, 12);
        await this.wait(450);
        return;
      case 'enemy':
        await this.enemyAttack(e.dmg, currentIntentBefore(this.st).kind === 'big');
        return;
      case 'block':
        await this.enemyAttack(0, false, true);
        return;
      case 'burn':
        this.shownPlayerHp = Math.max(0, this.shownPlayerHp - e.dmg);
        this.hitWizard(e.dmg, 0xff8a3a);
        this.refresh();
        await this.wait(450);
        return;
      case 'info':
        if (e.text.includes('불이 붙')) this.startBurnFx();
        this.refresh();
        await this.wait(550);
        return;
      case 'win':
        await this.enemyDie();
        return;
      case 'lose':
        await this.tweenP({ targets: this.wizard, angle: -80, y: WIZ_Y + 4, duration: 500, ease: 'Quad.in' });
        return;
    }
  }

  // ───────── 모션 조각

  private staffTip() {
    return { x: this.wizard.x + 13, y: this.wizard.y - 53 };
  }

  private async wizardCast() {
    // 지팡이를 들어 올렸다 내리치는 동작
    await this.tweenP({ targets: this.wizard, y: WIZ_Y - 6, scaleY: 1.04, duration: 90, ease: 'Quad.out' });
    const ring = this.add.image(WIZ_X, WIZ_Y - 2, 'magic_ring').setAlpha(0.9).setScale(0.7);
    this.tweens.add({ targets: ring, scale: 1.15, alpha: 0, duration: 380, onComplete: () => ring.destroy() });
    await this.tweenP({ targets: this.wizard, y: WIZ_Y, scaleY: 1, duration: 80, ease: 'Quad.in' });
  }

  private async wizardFizzle() {
    const tip = this.staffTip();
    this.puff(tip.x, tip.y, 0x6a6a6a, 10);
    await this.tweenP({ targets: this.wizard, x: WIZ_X - 2, duration: 40, yoyo: true, repeat: 2 });
    await this.wait(250);
  }

  private async projectile(from: { x: number; y: number }, element: Element, ms: number, scale = 1) {
    const key = element === 'fire' ? 'proj_fire' : element === 'water' ? 'proj_water' : 'proj_air';
    const p = this.add.image(from.x, from.y, key).setScale(scale).setDepth(5);
    const trail = this.add.particles(0, 0, 'spark', {
      follow: p,
      frequency: 18,
      lifespan: 260,
      speed: { min: 2, max: 12 },
      scale: { start: 0.9 * scale, end: 0 },
      tint: ELEMENT_COLOR[element === 'none' ? 'air' : element],
    }).setDepth(4);
    const tx = this.enemy.x;
    const ty = this.enemy.y - this.enemy.height * 0.5;
    const peak = Math.min(from.y, ty) - 30;
    const t = { k: 0 };
    await this.tweenP({
      targets: t,
      k: 1,
      duration: ms,
      ease: 'Sine.in',
      onUpdate: () => {
        const k = t.k;
        p.x = from.x + (tx - from.x) * k;
        p.y = (1 - k) * (1 - k) * from.y + 2 * (1 - k) * k * peak + k * k * ty;
        p.rotation += 0.3;
      },
    });
    p.destroy();
    trail.stop();
    this.time.delayedCall(300, () => trail.destroy());
  }

  private hitEnemy(dmg: number, mult: number, element: Element, combo: number, small = false) {
    // 히트스톱 + 흰 번쩍임 + 넉백 + 찌그러짐 + 파편
    this.enemyBreath.pause();
    this.enemy.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(small ? 50 : 80, () => this.enemy.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
    const push = small ? 4 : mult > 1 ? 12 : 8;
    this.enemy.setScale(1.12, 0.88);
    this.tweens.add({
      targets: this.enemy,
      x: ENEMY_X + push,
      duration: 60,
      ease: 'Quad.out',
      onComplete: () => {
        this.tweens.add({ targets: this.enemy, x: ENEMY_X, scaleX: 1, scaleY: 1, duration: 260, ease: 'Back.out', onComplete: () => this.enemyBreath.resume() });
      },
    });
    const cx = this.enemy.x;
    const cy = this.enemy.y - this.enemy.height * 0.5;
    const color = ELEMENT_COLOR[element === 'none' ? 'air' : element];
    const burst = this.add.particles(cx - 6, cy, 'spark', {
      speed: { min: 40, max: mult > 1 ? 160 : 110 },
      angle: { min: 120, max: 240 },
      lifespan: 420,
      gravityY: 220,
      scale: { start: 1.2, end: 0 },
      tint: [color, 0xffffff],
      emitting: false,
    }).setDepth(6);
    burst.explode(small ? 8 : mult > 1 ? 26 : 16);
    this.time.delayedCall(600, () => burst.destroy());
    this.cameras.main.shake(small ? 60 : mult > 1 ? 160 : 110, small ? 0.003 : mult > 1 ? 0.012 : 0.007);
    if (!small) vibrate(mult > 1 ? 40 : 20);

    // 데미지 숫자: 튀어 올랐다 떨어진다
    const col = mult > 1 ? COLORS.gold : mult < 1 ? '#9a9aa8' : COLORS.text;
    const num = text(this, cx + Phaser.Math.Between(-14, 14), cy - 10, `${dmg}`, col, mult > 1 ? 'title' : 'body')
      .setOrigin(0.5)
      .setStroke('#120a04', 3)
      .setDepth(10)
      .setScale(mult > 1 ? 2.4 : 1.8);
    this.tweens.add({ targets: num, scale: mult > 1 ? 1.6 : 1.2, duration: 160, ease: 'Back.out' });
    this.tweens.add({ targets: num, y: num.y - 26, alpha: 0, delay: 380, duration: 450, onComplete: () => num.destroy() });
    if (mult > 1) this.popLabel(cx, cy - 46, '효과 굉장!', COLORS.gold);
    else if (mult < 1) this.popLabel(cx, cy - 46, '잘 안 듣는다', '#9a9aa8');
    if (combo > 1) this.popLabel(cx + 40, cy - 22, `${combo}연타`, '#ffb070');
  }

  private popLabel(x: number, y: number, s: string, color: string) {
    const t = text(this, x, y, s, color, 'small').setOrigin(0.5).setStroke('#120a04', 3).setDepth(11);
    this.tweens.add({ targets: t, y: y - 14, alpha: 0, delay: 350, duration: 500, onComplete: () => t.destroy() });
  }

  private async enemyAttack(dmg: number, big: boolean, blocked = false) {
    this.enemyBreath.pause();
    if (big) {
      // 큰 공격 전 붉게 두 번 번쩍
      for (let i = 0; i < 2; i++) {
        this.enemy.setTint(0xff4a3a).setTintMode(Phaser.TintModes.FILL);
        await this.wait(90);
        this.enemy.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
        await this.wait(90);
      }
    }
    // 뒤로 움츠렸다가
    await this.tweenP({ targets: this.enemy, x: ENEMY_X + 10, scaleY: 0.9, scaleX: 1.08, duration: 160, ease: 'Quad.out' });
    // 덤벼든다
    const reach = blocked ? 0.45 : 0.62;
    await this.tweenP({
      targets: this.enemy,
      x: ENEMY_X + (WIZ_X + 30 - ENEMY_X) * reach,
      y: ENEMY_Y + (WIZ_Y - 10 - ENEMY_Y) * reach,
      scaleX: 0.95,
      scaleY: 1.08,
      duration: big ? 120 : 150,
      ease: 'Quad.in',
    });
    if (blocked) {
      this.puff(WIZ_X + 40, WIZ_Y - 20, 0xb08a4a, 18);
      this.cameras.main.shake(80, 0.004);
    } else {
      this.shownPlayerHp = Math.max(0, this.shownPlayerHp - dmg);
      this.hitWizard(dmg, 0xff3a2a, big);
      this.refresh();
    }
    await this.wait(big ? 140 : 90);
    await this.tweenP({ targets: this.enemy, x: ENEMY_X, y: ENEMY_Y, scaleX: 1, scaleY: 1, duration: 260, ease: 'Quad.out' });
    this.enemyBreath.resume();
    await this.wait(150);
  }

  private hitWizard(dmg: number, color: number, big = false) {
    this.wizard.setTint(color).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(90, () => this.wizard.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
    this.tweens.add({ targets: this.wizard, x: WIZ_X - (big ? 10 : 6), angle: -6, duration: 70, yoyo: true, ease: 'Quad.out' });
    this.cameras.main.shake(big ? 220 : 140, big ? 0.016 : 0.01);
    if (big) this.cameras.main.flash(140, 160, 30, 20);
    vibrate(big ? 120 : 70);
    const num = text(this, WIZ_X + 4, WIZ_Y - 66, `-${dmg}`, COLORS.red, 'title').setOrigin(0.5).setStroke('#120a04', 3).setDepth(10).setScale(1.6);
    this.tweens.add({ targets: num, y: num.y - 22, alpha: 0, delay: 350, duration: 450, onComplete: () => num.destroy() });
    // 방패가 있었으면 깨진다
    if (this.shieldBubble) {
      this.puff(WIZ_X, WIZ_Y - 30, 0xc8b8f0, 16);
      this.clearShield();
    }
  }

  private raiseShield() {
    this.clearShield();
    this.shieldBubble = this.add.ellipse(WIZ_X, WIZ_Y - 28, 70, 76).setStrokeStyle(2, 0xc8b8f0, 0.9).setFillStyle(0xc8b8f0, 0.12).setDepth(3).setScale(0.3);
    this.tweens.add({ targets: this.shieldBubble, scale: 1, duration: 220, ease: 'Back.out' });
    this.tweens.add({ targets: this.shieldBubble, alpha: 0.6, duration: 500, yoyo: true, repeat: -1, delay: 220 });
  }

  private clearShield() {
    this.shieldBubble?.destroy();
    this.shieldBubble = undefined;
  }

  private startBurnFx() {
    if (this.burnFx) return;
    this.burnFx = this.add.particles(WIZ_X, WIZ_Y - 20, 'spark', {
      x: { min: -12, max: 12 },
      speedY: { min: -40, max: -20 },
      lifespan: 400,
      frequency: 60,
      scale: { start: 1, end: 0 },
      tint: [0xffa030, 0xe85020, 0xffe070],
    }).setDepth(4);
  }

  private puff(x: number, y: number, color: number, count: number) {
    const p = this.add.particles(x, y, 'spark', { speed: { min: 15, max: 60 }, lifespan: 380, scale: { start: 1.2, end: 0 }, tint: color, emitting: false }).setDepth(6);
    p.explode(count);
    this.time.delayedCall(500, () => p.destroy());
  }

  private async enemyDie() {
    this.enemyBreath.stop();
    for (let i = 0; i < 3; i++) {
      this.enemy.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      await this.wait(70);
      this.enemy.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      await this.wait(70);
    }
    const cx = this.enemy.x;
    const cy = this.enemy.y - this.enemy.height * 0.5;
    const p = this.add.particles(cx, cy, 'spark', {
      x: { min: -this.enemy.width / 2, max: this.enemy.width / 2 },
      y: { min: -this.enemy.height / 2, max: this.enemy.height / 2 },
      speedY: { min: -60, max: -10 },
      speedX: { min: -20, max: 20 },
      lifespan: 700,
      scale: { start: 1.2, end: 0 },
      tint: [0xfff2c0, 0xffffff, 0xc8e8a0],
      emitting: false,
    });
    p.explode(50);
    this.tweens.add({ targets: [this.enemy, this.enemyShadow], alpha: 0, duration: 500 });
    await this.tweenP({ targets: this.enemy, scaleY: 0.2, scaleX: 1.3, duration: 500, ease: 'Quad.in' });
    await this.wait(300);
  }

  private showResult() {
    this.phase = 'end';
    this.refresh();
    const win = this.st.over === 'win';
    const m = this.cfg.monster;
    const layer = this.add.container(0, 0).setDepth(30);
    layer.add(this.add.rectangle(0, 0, BASE_W, 640, 0x000000, 0.45).setOrigin(0).setInteractive());
    layer.add(panel(this, 40, 150, 280, 220, 'ui_parch'));
    let title = win ? '승리!' : '패배…';
    const lines = [`걸린 턴  ${this.st.turn}`, `최대 연타  ${this.st.maxCombo}`];
    if (win) {
      const drops = [...m.drops];
      if (this.cfg.pet === 'mole') drops.push('별풀');
      lines.push(`얻은 것  ${drops.length ? drops.join(', ') : '없음'}`);
    } else if (m.boss && this.cfg.companion === 'senior') {
      title = '선배가 마무리했다';
      lines.push('(스토리에선 져도 이야기가 이어져요)');
    }
    layer.add(text(this, BASE_W / 2, 172, title, win ? '#8a5a10' : '#8a2a1a', 'title').setOrigin(0.5, 0).setScale(1.4));
    layer.add(text(this, 64, 214, lines.join('\n'), INK).setWordWrapWidth(232, true).setLineSpacing(6));
    layer.add(new Button(this, 60, 310, 112, 40, '다시', () => this.scene.start('Battle', this.cfg)));
    layer.add(new Button(this, 188, 310, 112, 40, '메뉴', () => this.scene.start('PracticeMenu')));
    layer.setAlpha(0);
    this.tweens.add({ targets: layer, alpha: 1, duration: 250 });
  }

  // ───────── 도우미

  private say(s: string) {
    this.log.setText(s);
  }

  private wait(ms: number) {
    return new Promise<void>((res) => this.time.delayedCall(ms, () => res()));
  }

  private tweenP(cfg: Phaser.Types.Tweens.TweenBuilderConfig) {
    return new Promise<void>((res) => {
      const done = cfg.onComplete;
      this.tweens.add({
        ...cfg,
        onComplete: (...args: unknown[]) => {
          if (typeof done === 'function') (done as (...a: unknown[]) => void)(...args);
          res();
        },
      });
    });
  }
}

/** 적 행동은 턴 증가 전 시점의 의도를 쓴다 (resolveTurn이 이미 turn을 올렸을 수 있음) */
function currentIntentBefore(s: BattleState) {
  const p = s.setup.monster.pattern;
  const turnAtAttack = s.over ? s.turn : s.turn - 1;
  return p[(Math.max(1, turnAtAttack) - 1) % p.length];
}
