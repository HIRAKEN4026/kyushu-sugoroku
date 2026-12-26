/** 仮想マップキャンバスのサイズ定義（GEMINI.md 準拠） */
export const MAP_CANVAS = {
  width: 2200,
  height: 2800,
} as const;

/** 九州・沖縄の県コード */
export type PrefectureCode =
  | 'fk' // 福岡
  | 'sg' // 佐賀
  | 'ns' // 長崎
  | 'km' // 熊本
  | 'ot' // 大分
  | 'mz' // 宮崎
  | 'kg' // 鹿児島
  | 'ok'; // 沖縄

/** マス（ノード）の種別 */
export type NodeType =
  | 'property' // 物件駅
  | 'blue' // 青マス（プラス駅）
  | 'red' // 赤マス（マイナス駅）
  | 'yellow' // 黄マス（カード駅）
  | 'card' // カード売り場駅
  | 'airport' // 空港
  | 'port' // 港・航路ターミナル
  | 'junction'; // 分岐・中継マス

/** 接続エッジの種別 */
export type EdgeType =
  | 'rail' // 鉄道
  | 'sea' // 航路
  | 'air'; // 空路

/** マップ上の1マス（駅・中継点） */
export interface MapNode {
  /** 一意ID（形式: {県コード}_{識別子}） */
  id: string;
  /** 表示名 */
  name: string;
  /** 所属する県コード */
  prefecture: PrefectureCode;
  /** マス種別 */
  type: NodeType;
  /** 仮想キャンバス上のX座標（0〜2200） */
  x: number;
  /** 仮想キャンバス上のY座標（0〜2800） */
  y: number;
  /** 物件駅に紐づく物件ID一覧（中身は別JSONで定義） */
  propertyIds?: string[];
  /** 任意の補足説明 */
  description?: string;
}

/** マス同士を結ぶ接続エッジ（有向） */
export interface MapEdge {
  /** 出発ノードID */
  from: string;
  /** 到着ノードID */
  to: string;
  /** 移動手段の種別 */
  type: EdgeType;
  /** 意図的な片方向リンクかどうか（未指定または false の場合は逆方向リンクが必須） */
  oneWay?: boolean;
  /** 移動コスト・運賃（任意） */
  cost?: number;
  /** 路線名・航路名などのラベル（任意） */
  label?: string;
}

/** 県別データJSON（src/data/prefectures/*.json）の構造 */
export interface PrefectureData {
  prefectureCode: PrefectureCode;
  prefectureName: string;
  nodes: MapNode[];
  edges: MapEdge[];
}

/** 県境・航路・空路リンクJSON（src/data/links_border.json）の構造 */
export interface BorderLinksData {
  edges: MapEdge[];
}

/** 物件カテゴリ */
export type PropertyCategory =
  | 'food' // 飲食・名物
  | 'tourism' // 観光
  | 'agriculture' // 農林・水産
  | 'industry' // 工業
  | 'commerce' // 商業
  | 'culture'; // 文化・レジャー

/** 物件定義 */
export interface Property {
  id: string;
  name: string;
  /** 所属する物件駅ノードID */
  stationId: string;
  category: PropertyCategory;
  /** 購入価格（万円など単位は統一して管理） */
  price: number;
  /** 基準収益率（例: 0.1 = 10%） */
  baseYieldRate: number;
  /** 最大増資レベル */
  maxLevel: number;
}

/** カードカテゴリ */
export type CardCategory =
  | 'move' // 進行・移動系
  | 'money' // 資金・収益系
  | 'attack' // 妨害・攻撃系
  | 'defense' // 防御・回復系
  | 'event'; // 特殊イベント系

/** カード定義 */
export interface Card {
  id: string;
  name: string;
  category: CardCategory;
  description: string;
  /** カード売り場での購入価格（非売品は省略） */
  price?: number;
  /** レア度（1〜5など） */
  rarity?: number;
}

/** プレイヤー状態 */
export interface PlayerState {
  id: string;
  name: string;
  /** 識別カラー（CSSカラー文字列） */
  color: string;
  /** 現在地のノードID */
  currentNodeId: string;
  /** 所持金 */
  money: number;
  /** 所有している物件ID一覧 */
  ownedPropertyIds: string[];
  /** 物件ごとの増資レベル（物件ID -> レベル） */
  propertyLevels: Record<string, number>;
  /** 所持カードID一覧 */
  handCardIds: string[];
  /** 残り休みターン数 */
  turnsSkipped: number;
  /** 残り追加サイコロ回数 */
  extraRolls: number;
}

/** 検証エラー・警告の種別 */
export type ValidationIssueType =
  | 'duplicate_id'
  | 'invalid_id_format'
  | 'out_of_bounds'
  | 'missing_node'
  | 'self_loop'
  | 'isolated_node'
  | 'disconnected_graph'
  | 'unintended_one_way';

/** 検証で見つかった問題1件 */
export interface ValidationIssue {
  type: ValidationIssueType;
  source: string;
  message: string;
  nodeId?: string;
  edge?: Pick<MapEdge, 'from' | 'to' | 'type'>;
}

/** グラフ検証結果 */
export interface ValidationResult {
  nodeCount: number;
  edgeCount: number;
  prefectureCount: number;
  issues: ValidationIssue[];
  isValid: boolean;
}
