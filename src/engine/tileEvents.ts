import type { Season } from './gameRules';

/** 年数に応じた金額倍率設定 */
export interface YearMultiplierEntry {
  minYear: number;
  multiplier: number;
}

/** 青・赤マスそれぞれの設定 */
export interface MoneyTileTable {
  title: string;
  messages: string[];
  amountsBySeason: Record<Season, number[]>;
}

/** src/data/tile_events.json の構造 */
export interface TileEventsConfig {
  yearMultipliers: YearMultiplierEntry[];
  blue: MoneyTileTable;
  red: MoneyTileTable;
}

/** 抽選されたマスイベントの結果 */
export interface TileEventResult {
  type: 'blue' | 'red';
  title: string;
  message: string;
  /** 増減額（万円・青は正、赤は負） */
  amount: number;
}

/** 年数に応じた倍率を返す */
export function getYearMultiplier(year: number, config: TileEventsConfig): number {
  let multiplier = 1.0;
  for (const entry of config.yearMultipliers) {
    if (year >= entry.minYear) {
      multiplier = entry.multiplier;
    }
  }
  return multiplier;
}

/** 10万円単位へ丸める（端数が出ないようにする） */
function roundToTen(value: number): number {
  return Math.round(value / 10) * 10;
}

/**
 * 青マス・赤マスに停車した時の増減イベントを抽選する。
 * 季節テーブルから基準額を選び、年数倍率を掛けて10万円単位で確定する。
 */
export function resolveMoneyTileEvent(
  type: 'blue' | 'red',
  year: number,
  season: Season,
  config: TileEventsConfig,
  rng: () => number = Math.random,
): TileEventResult {
  const table = config[type];
  const seasonPool = table.amountsBySeason[season];
  const baseAmount =
    seasonPool[Math.floor(rng() * seasonPool.length)] ?? (type === 'blue' ? 50 : -50);
  const multiplier = getYearMultiplier(year, config);
  const amount = roundToTen(baseAmount * multiplier);
  const message =
    table.messages[Math.floor(rng() * table.messages.length)] ??
    (type === 'blue' ? '臨時収入をゲット！' : '思わぬ出費が発生…');

  return {
    type,
    title: table.title,
    message,
    amount,
  };
}
