// 전투 데이터. M3에서 YAML로 옮길 예정. 숫자는 전부 초안.

export type Dir = 'up' | 'down' | 'left' | 'right';
export type Element = 'water' | 'fire' | 'plant' | 'earth' | 'air' | 'none';

export const ELEMENT_NAME: Record<Element, string> = {
  water: '물',
  fire: '불',
  plant: '식물',
  earth: '흙',
  air: '공기',
  none: '무',
};

export const ELEMENT_COLOR: Record<Element, number> = {
  water: 0x4fa3e0,
  fire: 0xe8643c,
  plant: 0x6cbf4a,
  earth: 0xb08a4a,
  air: 0xb8d8e8,
  none: 0xc8b8f0,
};

// 물 → 불 → 식물 → 흙 → 공기 → 물 (앞이 뒤를 이긴다)
const BEATS: Partial<Record<Element, Element>> = {
  water: 'fire',
  fire: 'plant',
  plant: 'earth',
  earth: 'air',
  air: 'water',
};

export function elementMult(attack: Element, defend: Element): number {
  if (BEATS[attack] === defend) return 1.5;
  if (BEATS[defend] === attack) return 0.5;
  return 1;
}

export interface Spell {
  id: string;
  name: string;
  element: Element;
  cost: number; // 구슬 개수
  keys: Dir[];
  power: number; // 0이면 공격 아님
  shield?: boolean; // 이번 턴 받는 피해 반감
  cleanse?: boolean; // 불붙음 해제
}

export const SPELLS: Spell[] = [
  { id: 'spark', name: '불씨', element: 'fire', cost: 1, keys: ['up', 'right'], power: 8 },
  { id: 'droplet', name: '물방울', element: 'water', cost: 1, keys: ['down', 'left'], power: 8, cleanse: true },
  { id: 'shield', name: '마나 방패', element: 'none', cost: 2, keys: ['up', 'down', 'up'], power: 0, shield: true },
  { id: 'firearrow', name: '불꽃 화살', element: 'fire', cost: 3, keys: ['up', 'right', 'up', 'down', 'right'], power: 30 },
];

export type IntentKind = 'idle' | 'attack' | 'big';

export interface Intent {
  kind: IntentKind;
  label: string;
  power: number;
  burn?: number; // 불붙음 턴 수
}

export interface Monster {
  id: string;
  name: string;
  element: Element;
  hp: number;
  sprite: string;
  bg: string; // 전투 배경
  boss?: boolean;
  pattern: Intent[];
  drops: string[];
}

export const MONSTERS: Monster[] = [
  {
    id: 'scarecrow',
    name: '허수아비',
    element: 'none',
    hp: 60,
    sprite: 'scarecrow',
    bg: 'bg_yard',
    pattern: [{ kind: 'idle', label: '가만히 있다', power: 0 }],
    drops: [],
  },
  {
    id: 'mossjelly',
    name: '이끼 젤리',
    element: 'plant',
    hp: 40,
    sprite: 'slime',
    bg: 'bg_forest',
    pattern: [
      { kind: 'attack', label: '몸통 박치기', power: 3 },
      { kind: 'attack', label: '몸통 박치기', power: 3 },
      { kind: 'attack', label: '끈적 튀기기', power: 4 },
    ],
    drops: ['젤리 조각'],
  },
  {
    id: 'firelizard',
    name: '불씨 도마뱀',
    element: 'fire',
    hp: 45,
    sprite: 'lizard',
    bg: 'bg_forest',
    pattern: [
      { kind: 'attack', label: '할퀴기', power: 4 },
      { kind: 'attack', label: '할퀴기', power: 4 },
      { kind: 'big', label: '불 뿜기', power: 8, burn: 2 },
    ],
    drops: ['도마뱀 비늘'],
  },
  {
    id: 'bigjelly',
    name: '큰 이끼 젤리',
    element: 'plant',
    hp: 120,
    sprite: 'bigslime',
    bg: 'bg_forest_dusk',
    boss: true,
    pattern: [
      { kind: 'attack', label: '몸통 박치기', power: 5 },
      { kind: 'attack', label: '몸통 박치기', power: 5 },
      { kind: 'big', label: '내려찍기', power: 12 },
    ],
    drops: ['젤리 조각', '젤리 조각', '이끼 핵'],
  },
];

export type PetId = 'fox' | 'butterfly' | 'mole';

export interface Pet {
  id: PetId;
  name: string;
  type: string;
  desc: string;
}

export const PETS: Pet[] = [
  { id: 'fox', name: '불씨여우', type: '전투형', desc: '매 턴 불 3 피해' },
  { id: 'butterfly', name: '이슬나비', type: '버프형', desc: '2턴마다 구슬+1, 시간+1초' },
  { id: 'mole', name: '이끼두더지', type: '유틸형', desc: '25%로 공격 막기, 채집+1' },
];

export type CompanionId = 'harin' | 'senior';

export interface Companion {
  id: CompanionId;
  name: string;
  element: Element;
  power: number;
  desc: string;
}

export const COMPANIONS: Companion[] = [
  { id: 'harin', name: '하린', element: 'water', power: 4, desc: '매 턴 물 공격' },
  { id: 'senior', name: '선배', element: 'air', power: 5, desc: '매 턴 공기 공격, 첫 턴 대신 맞음' },
];

export const PLAYER_BASE_HP = 30;
