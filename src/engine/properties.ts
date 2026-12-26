import type { Property, PropertyCategory } from '../types';

/** src/data/properties.json の構造 */
export interface PropertiesData {
  properties: Property[];
}

const CATEGORY_LABELS: Record<PropertyCategory, string> = {
  food: '飲食',
  tourism: '観光',
  agriculture: '農林水産',
  industry: '工業',
  commerce: '商業',
  culture: '文化',
};

/** 物件カテゴリの日本語ラベルを返す */
export function getCategoryLabel(category: PropertyCategory): string {
  return CATEGORY_LABELS[category];
}

/** 指定駅に所属する物件一覧を返す */
export function getStationProperties(
  stationId: string,
  allProperties: readonly Property[],
): Property[] {
  return allProperties.filter((prop) => prop.stationId === stationId);
}

/** 物件1件あたりの年間収益（万円）を算出する */
export function calcPropertyIncome(property: Property): number {
  return Math.round(property.price * property.baseYieldRate);
}

/** 所有物件の年間収益合計（万円）を算出する */
export function calcAnnualPropertyIncome(
  ownedIds: ReadonlySet<string>,
  allProperties: readonly Property[],
): number {
  let total = 0;
  for (const prop of allProperties) {
    if (ownedIds.has(prop.id)) {
      total += calcPropertyIncome(prop);
    }
  }
  return total;
}

/** 所有物件の資産価値合計（万円）を算出する */
export function calcPropertyAssetValue(
  ownedIds: ReadonlySet<string>,
  allProperties: readonly Property[],
): number {
  let total = 0;
  for (const prop of allProperties) {
    if (ownedIds.has(prop.id)) {
      total += prop.price;
    }
  }
  return total;
}
