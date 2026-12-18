// 프로토타입 조정값. 조정 화면에서 바꾸고 브라우저에 저장된다.

export interface Tuning {
  timeLimit: number; // 한 턴 입력 제한시간(초)
  failRule: 'skip' | 'retry'; // 틀리면: 그 주문 실패 / 그 주문 처음부터 다시
  comboStep: number; // 연타 보너스 (0.1 = 주문마다 +10%)
  orbRegen: number; // 턴마다 회복하는 구슬
  maxOrbs: number;
  slots: number; // 기억 슬롯 수
  randomKeys: boolean; // 주문 입력 순서를 매번 무작위로
}

export const DEFAULT_TUNING: Tuning = {
  timeLimit: 5,
  failRule: 'skip',
  comboStep: 0.1,
  orbRegen: 2,
  maxOrbs: 4,
  slots: 3,
  randomKeys: false,
};

const KEY = 'magic-school.tuning.v1';

export function loadTuning(): Tuning {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT_TUNING, ...JSON.parse(raw) };
  } catch {
    /* 저장소를 못 쓰면 기본값 */
  }
  return { ...DEFAULT_TUNING };
}

export function saveTuning(t: Tuning) {
  try {
    localStorage.setItem(KEY, JSON.stringify(t));
  } catch {
    /* 무시 */
  }
}
