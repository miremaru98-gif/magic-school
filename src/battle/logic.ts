// 전투 규칙. 화면과 분리해 두어 테스트하고 조정하기 쉽게 한다.
import {
  COMPANIONS,
  CompanionId,
  Dir,
  elementMult,
  Intent,
  Monster,
  PetId,
  PLAYER_BASE_HP,
  Spell,
} from './data';
import { Tuning } from './tuning';
import { josa } from '../josa';

export type CastResult = 'success' | 'fail' | 'skipped';

export interface QueuedCast {
  spell: Spell;
  keys: Dir[];
}

export interface BattleSetup {
  monster: Monster;
  pet: PetId | null;
  companion: CompanionId | null;
  tuning: Tuning;
}

export interface BattleState {
  setup: BattleSetup;
  turn: number; // 1부터
  playerHp: number;
  playerMaxHp: number;
  orbs: number;
  enemyHp: number;
  enemyMaxHp: number;
  burn: number; // 남은 불붙음 턴
  maxCombo: number;
  over: 'win' | 'lose' | null;
}

export type BattleEvent =
  | { kind: 'cast'; name: string; dmg: number; mult: number; combo: number; text: string }
  | { kind: 'shield'; text: string }
  | { kind: 'cleanse'; text: string }
  | { kind: 'fizzle'; name: string; text: string }
  | { kind: 'refund'; orbs: number; text: string }
  | { kind: 'ally'; who: string; dmg: number; text: string }
  | { kind: 'orb'; text: string }
  | { kind: 'enemy'; dmg: number; text: string }
  | { kind: 'block'; text: string }
  | { kind: 'burn'; dmg: number; text: string }
  | { kind: 'info'; text: string }
  | { kind: 'win'; text: string }
  | { kind: 'lose'; text: string };

export function createBattle(setup: BattleSetup): BattleState {
  return {
    setup,
    turn: 1,
    playerHp: PLAYER_BASE_HP,
    playerMaxHp: PLAYER_BASE_HP,
    orbs: setup.tuning.maxOrbs,
    enemyHp: setup.monster.hp,
    enemyMaxHp: setup.monster.hp,
    burn: 0,
    maxCombo: 0,
    over: null,
  };
}

export function currentIntent(s: BattleState): Intent {
  const p = s.setup.monster.pattern;
  return p[(s.turn - 1) % p.length];
}

export function queueCost(queue: QueuedCast[]): number {
  return queue.reduce((n, q) => n + q.spell.cost, 0);
}

export function canQueue(s: BattleState, queue: QueuedCast[], spell: Spell): boolean {
  return queueCost(queue) + spell.cost <= s.orbs;
}

export function timeLimit(s: BattleState): number {
  return s.setup.tuning.timeLimit + (s.setup.pet === 'butterfly' ? 1 : 0);
}

export function keysFor(spell: Spell, tuning: Tuning, rand: () => number = Math.random): Dir[] {
  if (!tuning.randomKeys) return [...spell.keys];
  const dirs: Dir[] = ['up', 'down', 'left', 'right'];
  return spell.keys.map(() => dirs[Math.floor(rand() * 4)]);
}

/**
 * 한 턴을 끝까지 처리한다: 주문 발동 → 펫 → 동료 → 적 → 턴 끝(불붙음, 구슬 회복).
 * results[i]는 queue[i]의 입력 결과. 'skipped'는 시간 안에 시작도 못 한 주문(구슬 반환).
 */
export function resolveTurn(
  s: BattleState,
  queue: QueuedCast[],
  results: CastResult[],
  rand: () => number = Math.random,
): BattleEvent[] {
  const ev: BattleEvent[] = [];
  const { monster, tuning, pet, companion } = s.setup;

  // 1) 구슬 정산
  const spent = queue.reduce((n, q, i) => n + (results[i] === 'skipped' ? 0 : q.spell.cost), 0);
  const refunded = queueCost(queue) - spent;
  s.orbs -= spent;
  if (refunded > 0) ev.push({ kind: 'refund', orbs: refunded, text: `시간 초과. 구슬 ${refunded}개를 돌려받았다.` });

  // 2) 주문 발동
  let combo = 0;
  let shield = false;
  for (let i = 0; i < queue.length; i++) {
    const { spell } = queue[i];
    const r = results[i];
    if (r === 'skipped') continue;
    if (r === 'fail') {
      combo = 0;
      ev.push({ kind: 'fizzle', name: spell.name, text: `${spell.name} 실패! 룬이 흩어졌다.` });
      continue;
    }
    combo += 1;
    s.maxCombo = Math.max(s.maxCombo, combo);
    if (spell.shield) {
      shield = true;
      ev.push({ kind: 'shield', text: `마나 방패! 이번 턴 받는 피해가 반으로.` });
    }
    if (spell.cleanse && s.burn > 0) {
      s.burn = 0;
      ev.push({ kind: 'cleanse', text: '물방울로 몸에 붙은 불을 껐다.' });
    }
    if (spell.power > 0 && s.enemyHp > 0) {
      const mult = elementMult(spell.element, monster.element);
      const bonus = 1 + tuning.comboStep * (combo - 1);
      const dmg = Math.max(1, Math.round(spell.power * mult * bonus));
      s.enemyHp = Math.max(0, s.enemyHp - dmg);
      const tag = mult > 1 ? ' 효과가 좋다!' : mult < 1 ? ' 잘 안 듣는다…' : '';
      const comboTag = combo > 1 ? ` (${combo}연타)` : '';
      ev.push({ kind: 'cast', name: spell.name, dmg, mult, combo, text: `${spell.name}! ${dmg} 피해${comboTag}.${tag}` });
    }
  }
  if (checkWin(s, ev)) return ev;

  // 3) 펫
  if (pet === 'fox') {
    const dmg = Math.round(3 * elementMult('fire', monster.element));
    s.enemyHp = Math.max(0, s.enemyHp - dmg);
    ev.push({ kind: 'ally', who: '불씨여우', dmg, text: `불씨여우가 불을 뿜었다. ${dmg} 피해.` });
  } else if (pet === 'butterfly' && s.turn % 2 === 0) {
    ev.push({ kind: 'orb', text: '이슬나비의 날갯짓. 다음 턴 구슬 +1.' });
  }
  if (checkWin(s, ev)) return ev;

  // 4) 동료
  const comp = COMPANIONS.find((c) => c.id === companion);
  if (comp) {
    const dmg = Math.round(comp.power * elementMult(comp.element, monster.element));
    s.enemyHp = Math.max(0, s.enemyHp - dmg);
    ev.push({ kind: 'ally', who: comp.name, dmg, text: `${comp.name}의 공격. ${dmg} 피해.` });
  }
  if (checkWin(s, ev)) return ev;

  // 5) 적
  const intent = currentIntent(s);
  if (intent.kind === 'idle') {
    ev.push({ kind: 'info', text: `${josa(monster.name, '은/는')} ${intent.label}.` });
  } else if (companion === 'senior' && s.turn === 1) {
    ev.push({ kind: 'block', text: `선배가 앞을 막아 대신 맞았다!` });
  } else if (pet === 'mole' && rand() < 0.25) {
    ev.push({ kind: 'block', text: '이끼두더지가 흙을 파 올려 공격을 막았다!' });
  } else {
    let dmg = intent.power;
    if (shield) dmg = Math.floor(dmg / 2);
    s.playerHp = Math.max(0, s.playerHp - dmg);
    ev.push({ kind: 'enemy', dmg, text: `${monster.name}의 ${intent.label}! ${dmg} 피해.` });
    if (intent.burn) {
      s.burn = intent.burn;
      ev.push({ kind: 'info', text: `몸에 불이 붙었다! (${intent.burn}턴)` });
    }
  }
  if (checkLose(s, ev)) return ev;

  // 6) 턴 끝
  if (s.burn > 0) {
    s.playerHp = Math.max(0, s.playerHp - 2);
    s.burn -= 1;
    ev.push({ kind: 'burn', dmg: 2, text: '불붙음으로 2 피해.' });
    if (checkLose(s, ev)) return ev;
  }
  const extra = pet === 'butterfly' && s.turn % 2 === 0 ? 1 : 0;
  s.orbs = Math.min(tuning.maxOrbs, s.orbs + tuning.orbRegen + extra);
  s.turn += 1;
  return ev;
}

function checkWin(s: BattleState, ev: BattleEvent[]): boolean {
  if (s.enemyHp > 0) return false;
  s.over = 'win';
  ev.push({ kind: 'win', text: `${josa(s.setup.monster.name, '을/를')} 쓰러뜨렸다!` });
  return true;
}

function checkLose(s: BattleState, ev: BattleEvent[]): boolean {
  if (s.playerHp > 0) return false;
  s.over = 'lose';
  ev.push({ kind: 'lose', text: '쓰러졌다…' });
  return true;
}
