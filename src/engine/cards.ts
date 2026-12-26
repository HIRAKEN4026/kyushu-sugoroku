import type { Card, CardCategory } from '../types';

/** カード効果の定義 */
export type CardEffect =
  | { kind: 'multi_dice'; diceCount: number }
  | { kind: 'exact_steps'; steps: number }
  | { kind: 'warp_station'; stationId: string }
  | { kind: 'warp_near_goal'; maxDistance: number }
  | { kind: 'gain_money'; amount: number }
  | { kind: 'next_dice_bonus'; bonus: number }
  | { kind: 'shuffle_goal' };

/** 効果情報付きのカード定義 */
export interface CardDefinition extends Card {
  effect: CardEffect;
}

/** src/data/cards.json の構造 */
export interface CardsData {
  maxHandSize: number;
  cards: CardDefinition[];
}

const CARD_CATEGORY_LABELS: Record<CardCategory, string> = {
  move: '進行',
  money: '資金',
  attack: '妨害',
  defense: '防御',
  event: '特殊',
};

/** カードカテゴリの日本語ラベルを返す */
export function getCardCategoryLabel(category: CardCategory): string {
  return CARD_CATEGORY_LABELS[category];
}

/** IDからカード定義を取得する */
export function getCardById(
  cardId: string,
  allCards: readonly CardDefinition[],
): CardDefinition | undefined {
  return allCards.find((card) => card.id === cardId);
}

/** レア度に応じた重み付きで黄色マスのカードを1枚抽選する */
export function drawRandomCard(
  allCards: readonly CardDefinition[],
  rng: () => number = Math.random,
): CardDefinition {
  const weights = allCards.map((card) => {
    const rarity = card.rarity ?? 1;
    // レア度が高いほど出にくい重み付け
    return Math.max(1, 6 - rarity);
  });
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  let pick = rng() * totalWeight;
  for (let i = 0; i < allCards.length; i++) {
    pick -= weights[i];
    if (pick <= 0) {
      return allCards[i];
    }
  }
  return allCards[0];
}
