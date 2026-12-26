/** 季節識別子 */
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** src/data/game_config.json の構造 */
export interface GameConfig {
  /** 開始年（1年目 = 1） */
  startYear: number;
  /** 開始月（通常4月 = 4） */
  startMonth: number;
  /** 決算を行う月（通常3月 = 3） */
  settlementMonth: number;
  /** 初期所持金（万円） */
  initialMoney: number;
  /** 目的地到着時の援助金設定（万円） */
  goalBonus: {
    base: number;
    perYear: number;
  };
  /** 季節ごとの該当月 */
  seasonMonths: Record<Season, number[]>;
}

/** 月の進行結果 */
export interface AdvanceMonthResult {
  year: number;
  month: number;
  /** 決算月を終えて翌年へ切り替わった直後かどうか */
  isSettlement: boolean;
  /** 決算対象となった年（isSettlement が true のときに参照） */
  settledYear: number;
}

/** 3月決算の集計結果（将来の物件収益をそのまま差し込める構造） */
export interface SettlementSummary {
  year: number;
  cash: number;
  propertyIncome: number;
  propertyAssetValue: number;
  totalAsset: number;
  arrivalCount: number;
}

const SEASON_LABELS: Record<Season, string> = {
  spring: '春',
  summer: '夏',
  autumn: '秋',
  winter: '冬',
};

/** 月から季節を判定する */
export function getSeason(month: number, config: GameConfig): Season {
  const seasons: Season[] = ['spring', 'summer', 'autumn', 'winter'];
  for (const season of seasons) {
    if (config.seasonMonths[season].includes(month)) {
      return season;
    }
  }
  return 'spring';
}

/** 季節の日本語ラベルを返す */
export function getSeasonLabel(season: Season): string {
  return SEASON_LABELS[season];
}

/**
 * 1ヶ月進める。
 * 決算月（デフォルト3月）のターン終了時は isSettlement: true を返し、
 * 次の年月は翌年・開始月（デフォルト4月）になる。
 */
export function advanceMonth(
  year: number,
  month: number,
  config: GameConfig,
): AdvanceMonthResult {
  if (month === config.settlementMonth) {
    return {
      year: year + 1,
      month: config.startMonth,
      isSettlement: true,
      settledYear: year,
    };
  }
  const nextMonth = month === 12 ? 1 : month + 1;
  return {
    year,
    month: nextMonth,
    isSettlement: false,
    settledYear: year,
  };
}

/** 目的地到着時の援助金（万円）を算出する */
export function calcGoalBonus(year: number, config: GameConfig): number {
  const elapsedYears = Math.max(0, year - config.startYear);
  return config.goalBonus.base + elapsedYears * config.goalBonus.perYear;
}

/** 3月決算のサマリーを集計する */
export function calcSettlementSummary(params: {
  year: number;
  cash: number;
  arrivalCount: number;
  propertyIncome?: number;
  propertyAssetValue?: number;
}): SettlementSummary {
  const propertyIncome = params.propertyIncome ?? 0;
  const propertyAssetValue = params.propertyAssetValue ?? 0;
  const totalAsset = params.cash + propertyIncome + propertyAssetValue;
  return {
    year: params.year,
    cash: params.cash,
    propertyIncome,
    propertyAssetValue,
    totalAsset,
    arrivalCount: params.arrivalCount,
  };
}

/** 万円単位の数値を日本語の金額文字列へ整形する（例: 12500 -> 1億2,500万円） */
export function formatMoney(manYen: number): string {
  const sign = manYen < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(manYen));
  const oku = Math.floor(abs / 10000);
  const man = abs % 10000;

  if (oku > 0 && man > 0) {
    return `${sign}${oku.toLocaleString('ja-JP')}億${man.toLocaleString('ja-JP')}万円`;
  }
  if (oku > 0) {
    return `${sign}${oku.toLocaleString('ja-JP')}億円`;
  }
  return `${sign}${man.toLocaleString('ja-JP')}万円`;
}
