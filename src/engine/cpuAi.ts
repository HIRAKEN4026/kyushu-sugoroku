import type { Property } from '../types';
import type { MapGraph } from './graph';
import type { CardDefinition } from './cards';

/** プレイヤーの操作種別（人間 または CPU 3段階） */
export type PlayerControlType =
  | 'human'
  | 'cpu_beginner'
  | 'cpu_intermediate'
  | 'cpu_advanced';

export type CpuLevel = 'cpu_beginner' | 'cpu_intermediate' | 'cpu_advanced';

export const CONTROL_OPTIONS: Array<{
  value: PlayerControlType;
  label: string;
  shortLabel: string;
}> = [
  { value: 'human', label: '人間', shortLabel: '人間' },
  { value: 'cpu_beginner', label: 'CPU（初心者）', shortLabel: 'CPU初級' },
  { value: 'cpu_intermediate', label: 'CPU（中級者）', shortLabel: 'CPU中級' },
  { value: 'cpu_advanced', label: 'CPU（上級者）', shortLabel: 'CPU上級' },
];

export function isCpuControl(control: PlayerControlType): control is CpuLevel {
  return control !== 'human';
}

export function getControlShortLabel(control: PlayerControlType): string {
  return (
    CONTROL_OPTIONS.find((opt) => opt.value === control)?.shortLabel ?? '人間'
  );
}

/** サイコロを振る前に使う手持ちカードのインデックスを選ぶ（使わない場合は null） */
export function chooseCpuCardIndex(params: {
  level: CpuLevel;
  handCardIds: readonly string[];
  allCards: readonly CardDefinition[];
  currentNodeId: string;
  goalNodeId: string;
  graph: MapGraph;
  rng?: () => number;
}): number | null {
  const { level, handCardIds, allCards, currentNodeId, goalNodeId, graph } =
    params;
  const rng = params.rng ?? Math.random;
  if (handCardIds.length === 0) return null;

  const dist = graph.getShortestDistance(currentNodeId, goalNodeId) ?? 99;
  const cards = handCardIds.map((id, idx) => ({
    idx,
    card: allCards.find((c) => c.id === id),
  }));

  // 初心者：ときどき気まぐれに使うだけ
  if (level === 'cpu_beginner') {
    if (rng() > 0.25) return null;
    const valid = cards.filter((c) => c.card !== undefined);
    if (valid.length === 0) return null;
    return valid[Math.floor(rng() * valid.length)].idx;
  }

  // 上級者：ぴったりゴールできる「ぴたっと券」を最優先
  if (level === 'cpu_advanced') {
    for (const item of cards) {
      if (
        item.card?.effect.kind === 'exact_steps' &&
        item.card.effect.steps === dist
      ) {
        return item.idx;
      }
    }
  }

  // 中級者・上級者：資金カードはすぐ使う
  for (const item of cards) {
    if (item.card?.effect.kind === 'gain_money') {
      return item.idx;
    }
  }

  // 中級者も1〜3マス以内なら「ぴたっと券」を使う
  for (const item of cards) {
    if (
      item.card?.effect.kind === 'exact_steps' &&
      item.card.effect.steps === dist
    ) {
      return item.idx;
    }
  }

  // 目的地まで遠いときは移動・ワープ系カードを使う
  if (dist >= 10) {
    for (const item of cards) {
      if (item.card?.effect.kind === 'warp_near_goal') {
        return item.idx;
      }
    }
    for (const item of cards) {
      if (
        item.card?.effect.kind === 'multi_dice' &&
        item.card.effect.diceCount >= 3
      ) {
        return item.idx;
      }
    }
  }

  if (dist >= 7) {
    for (const item of cards) {
      if (item.card?.effect.kind === 'multi_dice') {
        return item.idx;
      }
    }
    for (const item of cards) {
      if (item.card?.effect.kind === 'next_dice_bonus') {
        return item.idx;
      }
    }
  }

  // 上級者：目的地が極端に遠く、手札に目的地チェンジ券があれば使う
  if (level === 'cpu_advanced' && dist >= 22) {
    for (const item of cards) {
      if (item.card?.effect.kind === 'shuffle_goal') {
        return item.idx;
      }
    }
  }

  return null;
}

/** 分岐で次に進むマスを選ぶ */
export function chooseCpuNextStep(params: {
  level: CpuLevel;
  candidates: readonly string[];
  currentNodeId: string;
  goalNodeId: string;
  stepsLeft: number;
  graph: MapGraph;
  rng?: () => number;
}): string {
  const { level, candidates, currentNodeId, goalNodeId, stepsLeft, graph } =
    params;
  const rng = params.rng ?? Math.random;

  if (candidates.length <= 1) {
    return candidates[0];
  }

  // 初心者：45%の確率でランダム寄り
  if (level === 'cpu_beginner' && rng() < 0.45) {
    return candidates[Math.floor(rng() * candidates.length)];
  }

  // 上級者：残り歩数でちょうど目的地に止まれる候補があれば即採用
  if (level === 'cpu_advanced') {
    for (const nextId of candidates) {
      if (stepsLeft === 1 && nextId === goalNodeId) {
        return nextId;
      }
      if (stepsLeft > 1) {
        const reachable = graph.getReachableExactNodes(
          nextId,
          stepsLeft - 1,
          currentNodeId,
        );
        if (reachable.includes(goalNodeId)) {
          return nextId;
        }
      }
    }
  }

  // スコア評価（距離短縮＋最終マスの良さ）
  let bestId = candidates[0];
  let bestScore = -Infinity;

  for (const nextId of candidates) {
    const distAfter = graph.getShortestDistance(nextId, goalNodeId) ?? 999;
    let score = -distAfter * 10;

    if (stepsLeft === 1) {
      const node = graph.getNode(nextId);
      if (nextId === goalNodeId) {
        score += 1000;
      } else if (node?.type === 'property') {
        score += level === 'cpu_advanced' ? 14 : 8;
      } else if (node?.type === 'blue') {
        score += 10;
      } else if (node?.type === 'yellow') {
        score += 9;
      } else if (node?.type === 'red') {
        score -= level === 'cpu_beginner' ? 2 : 12;
      }
    } else if (level === 'cpu_advanced') {
      // 上級者は1手先の止まれるマスに赤マスしかないルートを少し避ける
      const futureNodes = graph.getReachableExactNodes(
        nextId,
        stepsLeft - 1,
        currentNodeId,
      );
      const hasGoodStop = futureNodes.some((id) => {
        const t = graph.getNode(id)?.type;
        return t === 'property' || t === 'blue' || t === 'yellow';
      });
      if (hasGoodStop) score += 3;
    }

    // 同点時は少しだけランダム性を持たせる
    score += rng() * 0.5;
    if (score > bestScore) {
      bestScore = score;
      bestId = nextId;
    }
  }

  return bestId;
}

/** 物件駅に停車したときに購入する物件ID一覧を選ぶ */
export function chooseCpuPropertiesToBuy(params: {
  level: CpuLevel;
  stationProperties: readonly Property[];
  ownedIds: ReadonlySet<string>;
  money: number;
}): string[] {
  const { level, stationProperties, ownedIds, money } = params;
  const available = stationProperties.filter((p) => !ownedIds.has(p.id));
  if (available.length === 0) return [];

  const sorted = [...available].sort((a, b) => {
    if (level === 'cpu_beginner') {
      return a.price - b.price;
    }
    return b.baseYieldRate - a.baseYieldRate;
  });

  const reserve =
    level === 'cpu_beginner' ? 500 : level === 'cpu_intermediate' ? 300 : 100;
  const maxBuyCount =
    level === 'cpu_beginner' ? 1 : level === 'cpu_intermediate' ? 2 : 99;

  const picked: string[] = [];
  let remaining = money;
  for (const prop of sorted) {
    if (picked.length >= maxBuyCount) break;
    if (remaining - prop.price >= reserve) {
      picked.push(prop.id);
      remaining -= prop.price;
    }
  }
  return picked;
}

/** カード売り場に停車したときに買うカードIDを選ぶ（買わない場合は null） */
export function chooseCpuShopCardId(params: {
  level: CpuLevel;
  forSaleCards: readonly CardDefinition[];
  money: number;
  handCount: number;
  maxHandSize: number;
}): string | null {
  const { level, forSaleCards, money, handCount, maxHandSize } = params;
  if (handCount >= maxHandSize || level === 'cpu_beginner') return null;

  const preferredOrder =
    level === 'cpu_advanced'
      ? ['card_quick_3', 'card_step_1', 'card_step_2', 'card_quick_2', 'card_step_3']
      : ['card_quick_2', 'card_step_1', 'card_dice_plus'];

  const reserve = level === 'cpu_advanced' ? 400 : 800;
  for (const prefId of preferredOrder) {
    const card = forSaleCards.find((c) => c.id === prefId);
    if (card && typeof card.price === 'number' && money - card.price >= reserve) {
      return card.id;
    }
  }
  return null;
}
