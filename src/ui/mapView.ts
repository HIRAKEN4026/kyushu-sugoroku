import type { MapNode } from '../types';
import type { MapGraph } from '../engine/graph';

export type ViewMode = 'tilted' | 'overview';
export type FacingDir = 'right' | 'left' | 'up' | 'down';

export interface MapViewCallbacks {
  onSelectMoveNode: (nodeId: string) => void;
  onSelectBackNode?: () => void;
}

export interface OtherPlayerMarker {
  id: string;
  label: string;
  color: string;
  nodeId: string;
}

export interface MapRenderState {
  currentNodeId: string;
  goalNodeId: string;
  movableNodeIds: string[];
  backNodeId?: string | null;
  reachableNodeIds: string[];
  highlightReachable: boolean;
  facingLeft: boolean;
  otherPlayers?: OtherPlayerMarker[];
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const GRID = 88; // 1マスの間隔（px）
const ORIGIN_X = 1280;
const ORIGIN_Y = 460;

/** 全体マップ（広域ズームアウト）でも見やすく残す主要拠点・離島 */
const OVERVIEW_MAJOR_IDS = new Set<string>([
  'fk_mojiko',
  'fk_hakata',
  'fk_kurume',
  'sg_karatsu',
  'sg_saga',
  'ns_tsushima',
  'ns_iki',
  'ns_sasebo',
  'ns_nagasaki',
  'ns_shimabara',
  'ns_goto',
  'ot_kunisaki',
  'ot_beppu',
  'ot_oita',
  'ot_saiki',
  'km_kumamoto',
  'km_aso',
  'km_amakusa',
  'km_hitoyoshi',
  'mz_nobeoka',
  'mz_miyazaki',
  'mz_nichinan',
  'kg_kagoshima',
  'kg_ibusuki',
  'kg_kanoya',
  'kg_tanegashima',
  'kg_yakushima',
  'kg_amami',
  'ok_nago',
  'ok_naha',
  'ok_miyako',
  'ok_ishigaki',
]);

interface Point {
  x: number;
  y: number;
}

/**
 * 全48マスを100%水平・垂直の美しい直角グリッドへマッピング。
 * src/data/prefectures/fukuoka.json のデータ自体は一切書き換えない。
 */
const GRID_POS: Record<string, [number, number]> = {
  // 門司港・小倉・八幡・行橋
  fk_mojiko: [13, 1],
  fk_blue_01: [12, 1],
  fk_red_01: [11, 1],
  fk_kokura: [11, 2],
  fk_blue_02: [11, 3],
  fk_yellow_01: [11, 4],
  fk_red_02: [11, 5],
  fk_yukuhashi: [11, 6],
  fk_red_03: [10, 2],
  fk_blue_03: [9, 2],
  fk_yahata: [8, 2],

  // 八幡 〜 博多（北岸ルート）
  fk_blue_04: [6.5, 2],
  fk_yellow_02: [5, 2],
  fk_card_01: [5, 3],
  fk_red_04: [5, 4],

  // 八幡 〜 飯塚 〜 博多（筑豊ルート）
  fk_red_05: [8, 3],
  fk_blue_05: [8, 4],
  fk_yellow_03: [8, 5],
  fk_iizuka: [8, 6],
  fk_blue_06: [7, 6],
  fk_red_06: [6, 6],
  fk_blue_07: [6, 5],

  // 博多・糸島
  fk_hakata: [5, 5],
  fk_blue_08: [4, 5],
  fk_yellow_04: [3, 5],
  fk_red_07: [2, 5],
  fk_itoshima: [1, 5],

  // 博多 〜 太宰府 〜 久留米
  fk_blue_09: [5, 6],
  fk_red_08: [5, 7],
  fk_dazaifu: [5, 8],
  fk_yellow_05: [5, 9],
  fk_card_02: [5, 10],
  fk_blue_10: [5, 11],
  fk_kurume: [5, 12],

  // 久留米 〜 柳川 〜 大牟田（西側）
  fk_blue_11: [4, 12],
  fk_red_09: [3, 12],
  fk_yellow_06: [3, 13],
  fk_yanagawa: [3, 14],
  fk_blue_12: [3, 15],
  fk_red_10: [4, 15],

  // 久留米 〜 八女 〜 大牟田（東側）
  fk_red_11: [6, 12],
  fk_blue_13: [7, 12],
  fk_yellow_07: [8, 12],
  fk_yame: [8, 13],
  fk_blue_14: [8, 14],
  fk_card_03: [8, 15],
  fk_red_12: [6.5, 15],
  fk_omuta: [5, 15],

  // ===== 佐賀県（東松浦半島・有明海北岸〜西岸） =====
  sg_blue_01: [0, 5],
  sg_red_01: [-1, 5],
  sg_yellow_01: [-2, 5],
  sg_blue_06: [-3, 5],
  sg_karatsu: [-4, 5],
  sg_blue_02: [-4, 7],
  sg_red_02: [-4, 8],
  sg_imari: [-4, 9],
  sg_yellow_02: [-4, 10],
  sg_arita: [-4, 11],
  sg_blue_05: [-3, 11],
  sg_takeo: [-2, 11],
  sg_yellow_03: [-1, 11],
  sg_saga: [0, 11],
  sg_blue_04: [1, 11],
  sg_tosu: [2, 11],
  sg_red_03: [2, 12],
  sg_red_04: [-2, 12],
  sg_ureshino: [-2, 13],
  sg_blue_07: [-2, 14],
  sg_kashima: [-2, 15],
  sg_yellow_04: [-2, 9],
  sg_red_05: [0, 9],
  sg_card_01: [0, 10],
  sg_blue_08: [0, 13],
  sg_red_06: [1, 14],

  // ===== 長崎県（北松浦・佐世保・大村・長崎半島・島原半島・対馬・壱岐・五島＋海上航路） =====
  ns_tsushima: [-8, -3],
  ns_sea_04: [-7, -2],
  ns_sea_03: [-6, -1],
  ns_iki: [-4, -1],
  ns_sea_02: [-4, 1],
  ns_sea_01: [-4, 3],
  ns_sea_08: [0, 2],
  ns_sea_09: [-2, 0],
  ns_red_01: [-5, 9],
  ns_blue_01: [-6, 9],
  ns_yellow_01: [-7, 9],
  ns_sasebo: [-7, 11],
  ns_blue_02: [-5, 11],
  ns_red_02: [-6, 11],
  ns_blue_03: [-7, 13],
  ns_omura: [-7, 15],
  ns_isahaya: [-6, 15],
  ns_red_03: [-3, 15],
  ns_blue_04: [-4, 15],
  ns_yellow_02: [-5, 15],
  ns_blue_05: [-6, 17],
  ns_red_04: [-6, 18],
  ns_nagasaki: [-6, 19],
  ns_card_01: [-5, 17],
  ns_unzen: [-3, 17],
  ns_shimabara: [-2, 17],
  ns_sea_05: [-2, 19],
  ns_sea_06: [-8, 19],
  ns_sea_07: [-9.5, 19],
  ns_goto: [-11, 19],

  // ===== 大分県（国東半島・別府湾・佐賀関・由布院・日田・竹田・佐伯） =====
  ot_blue_01: [12.5, 6],
  ot_nakatsu: [14, 6],
  ot_red_01: [15, 6],
  ot_usa: [16, 6],
  ot_yellow_01: [16, 4],
  ot_kunisaki: [19, 4],
  ot_blue_08: [19, 6],
  ot_red_08: [17, 6],
  ot_kitsuki: [18, 6],
  ot_blue_02: [17, 7.5],
  ot_beppu: [17, 9],
  ot_red_02: [17, 10],
  ot_oita: [17, 11],
  ot_blue_03: [19.5, 11],
  ot_usuki: [19, 13],
  ot_yellow_02: [19, 14.5],
  ot_saiki: [19, 16],
  ot_blue_04: [15.5, 11],
  ot_yufuin: [14, 11],
  ot_red_04: [13, 11],
  ot_card_01: [12, 11],
  ot_hita: [11, 11],
  ot_yellow_03: [10, 11],
  ot_blue_05: [9, 11],
  ot_blue_06: [9, 12],
  ot_red_06: [11, 13],
  ot_blue_07: [11, 14.5],
  ot_taketa: [12, 15],
  ot_yellow_04: [14, 15],
  ot_card_02: [16, 15],
  ot_red_07: [17.5, 16],

  // ===== 熊本県（有明海東岸・宇土半島・独立天草・八代海・阿蘇・人吉） =====
  km_blue_01: [5, 16.5],
  km_tamana: [5, 18],
  km_red_01: [5, 19],
  km_kumamoto: [5, 20],
  km_blue_02: [7, 20],
  km_yellow_01: [9, 20],
  km_aso: [11, 20],
  km_red_02: [11, 18],
  km_blue_04: [12, 16.5],
  km_yellow_02: [3.5, 20],
  km_red_04: [2, 20],
  km_sea_02: [1, 21],
  km_amakusa: [0, 21],
  km_sea_01: [-2, 21],
  km_sea_03: [0, 23.5],
  km_blue_03: [5, 21.5],
  km_yatsushiro: [5, 23],
  km_red_03: [4, 24],
  km_minamata: [3, 25],
  km_card_01: [7, 23],
  km_blue_05: [8, 24],
  km_hitoyoshi: [9, 25],

  // ===== 宮崎県（日向灘カーブ・高千穂・延岡・日向・宮崎・日南・串間・都城・小林） =====
  mz_blue_01: [19, 17],
  mz_red_03: [19, 18],
  mz_nobeoka: [18, 19],
  mz_yellow_02: [16, 19],
  mz_takachiho: [14, 19],
  mz_blue_03: [12.5, 20],
  mz_red_01: [18, 20.5],
  mz_hyuga: [18, 22],
  mz_yellow_01: [17, 23.5],
  mz_blue_04: [17, 25],
  mz_miyazaki: [16, 26],
  mz_blue_02: [16, 27.5],
  mz_red_04: [15.5, 29],
  mz_nichinan: [15, 30],
  mz_yellow_03: [14, 31],
  mz_red_02: [14.5, 26.5],
  mz_miyakonojo: [13, 27],
  mz_card_01: [11.5, 26],
  mz_blue_05: [10, 25.5],

  // ===== 鹿児島県（薩摩半島・錦江湾・大隅半島・種子島・屋久島・奄美大島・東シナ海空路） =====
  kg_blue_01: [3, 26.5],
  kg_red_03: [3, 28],
  kg_sendai: [3, 29],
  kg_red_01: [4.5, 30],
  kg_kagoshima: [6, 30],
  kg_card_01: [8, 29],
  kg_kirishima: [10, 28],
  kg_yellow_01: [9, 26.5],
  kg_red_02: [11.5, 28],
  kg_blue_02: [6, 31.5],
  kg_yellow_03: [5.5, 33],
  kg_ibusuki: [5, 34],
  kg_sea_01: [8.5, 30.8],
  kg_blue_03: [11, 30],
  kg_kanoya: [11, 32],
  kg_yellow_02: [12.5, 32],
  kg_red_04: [11, 34],
  kg_sea_02: [11.5, 36],
  kg_tanegashima: [12, 38],
  kg_sea_03: [6, 36],
  kg_sea_04: [7, 37.5],
  kg_yakushima: [8, 39],
  kg_sea_05: [10, 38.5],
  kg_sea_06: [6.8, 41],
  kg_sea_07: [5.4, 42.5],
  kg_amami: [4, 44],
  kg_sea_08: [2, 46],
  kg_air_01: [-6, 40],

  // ===== 沖縄県（九州から海を隔て南西展開：本島東西＋宮古島＋石垣島＋海上航路） =====
  ok_sea_01: [0.5, 47],
  ok_motobu: [-1, 48],
  ok_red_01: [-2, 48],
  ok_nago: [-2, 49],
  ok_yellow_01: [-2, 50],
  ok_blue_02: [-2, 51],
  ok_chatan: [-2, 52],
  ok_blue_01: [-2, 53],
  ok_naha: [-3, 53],
  ok_card_01: [-3, 54],
  ok_itoman: [-3, 55],
  ok_blue_03: [0, 50],
  ok_red_02: [0, 52],
  ok_yellow_02: [-1, 53],
  ok_sea_02: [-5, 54],
  ok_sea_03: [-6.5, 55],
  ok_miyako: [-8, 55],
  ok_sea_04: [-10, 55.5],
  ok_ishigaki: [-12, 56],
};

/** 駅名白看板の相対配置（他の線路・マスと重ならないよう調整） */
const PLATE_OFFSET: Record<string, { dx: number; dy: number; anchor: 'left' | 'right' | 'center' }> = {
  // 福岡
  fk_mojiko: { dx: 0, dy: -46, anchor: 'center' },
  fk_kokura: { dx: 36, dy: -16, anchor: 'left' },
  fk_yukuhashi: { dx: 0, dy: 42, anchor: 'center' },
  fk_yahata: { dx: 0, dy: -46, anchor: 'center' },
  fk_iizuka: { dx: 36, dy: -12, anchor: 'left' },
  fk_hakata: { dx: -36, dy: -46, anchor: 'right' },
  fk_itoshima: { dx: 0, dy: -46, anchor: 'center' },
  fk_dazaifu: { dx: 36, dy: -12, anchor: 'left' },
  fk_kurume: { dx: 0, dy: -46, anchor: 'center' },
  fk_yanagawa: { dx: -36, dy: -12, anchor: 'right' },
  fk_yame: { dx: 36, dy: -12, anchor: 'left' },
  fk_omuta: { dx: 36, dy: -12, anchor: 'left' },
  // 佐賀
  sg_karatsu: { dx: -36, dy: -12, anchor: 'right' },
  sg_imari: { dx: 0, dy: -42, anchor: 'center' },
  sg_arita: { dx: 0, dy: 42, anchor: 'center' },
  sg_takeo: { dx: 0, dy: -46, anchor: 'center' },
  sg_ureshino: { dx: -36, dy: 0, anchor: 'right' },
  sg_kashima: { dx: 36, dy: 0, anchor: 'left' },
  sg_saga: { dx: 0, dy: -46, anchor: 'center' },
  sg_tosu: { dx: 0, dy: -46, anchor: 'center' },
  // 長崎・離島
  ns_tsushima: { dx: 0, dy: -46, anchor: 'center' },
  ns_iki: { dx: 0, dy: -46, anchor: 'center' },
  ns_sasebo: { dx: -36, dy: 0, anchor: 'right' },
  ns_omura: { dx: -36, dy: 0, anchor: 'right' },
  ns_isahaya: { dx: 0, dy: -46, anchor: 'center' },
  ns_nagasaki: { dx: 0, dy: 42, anchor: 'center' },
  ns_unzen: { dx: 0, dy: -46, anchor: 'center' },
  ns_shimabara: { dx: 36, dy: 0, anchor: 'left' },
  ns_goto: { dx: 0, dy: -46, anchor: 'center' },
  // 大分
  ot_nakatsu: { dx: 0, dy: 42, anchor: 'center' },
  ot_usa: { dx: 0, dy: 42, anchor: 'center' },
  ot_kunisaki: { dx: 0, dy: -46, anchor: 'center' },
  ot_kitsuki: { dx: 36, dy: 0, anchor: 'left' },
  ot_beppu: { dx: 36, dy: 0, anchor: 'left' },
  ot_oita: { dx: 0, dy: 42, anchor: 'center' },
  ot_usuki: { dx: 36, dy: 0, anchor: 'left' },
  ot_saiki: { dx: 36, dy: 0, anchor: 'left' },
  ot_yufuin: { dx: 0, dy: -46, anchor: 'center' },
  ot_hita: { dx: 0, dy: -46, anchor: 'center' },
  ot_taketa: { dx: 0, dy: 42, anchor: 'center' },
  // 熊本・天草
  km_tamana: { dx: 36, dy: 0, anchor: 'left' },
  km_kumamoto: { dx: 36, dy: -22, anchor: 'left' },
  km_aso: { dx: 0, dy: -46, anchor: 'center' },
  km_amakusa: { dx: 0, dy: 42, anchor: 'center' },
  km_yatsushiro: { dx: 0, dy: 42, anchor: 'center' },
  km_hitoyoshi: { dx: 0, dy: 42, anchor: 'center' },
  km_minamata: { dx: -36, dy: 0, anchor: 'right' },
  // 宮崎
  mz_takachiho: { dx: 0, dy: -46, anchor: 'center' },
  mz_nobeoka: { dx: 36, dy: 0, anchor: 'left' },
  mz_hyuga: { dx: 36, dy: 0, anchor: 'left' },
  mz_miyazaki: { dx: 36, dy: 0, anchor: 'left' },
  mz_nichinan: { dx: 36, dy: 0, anchor: 'left' },
  mz_miyakonojo: { dx: 0, dy: 42, anchor: 'center' },
  // 鹿児島・離島
  kg_sendai: { dx: -36, dy: 0, anchor: 'right' },
  kg_kagoshima: { dx: -36, dy: -16, anchor: 'right' },
  kg_kirishima: { dx: 0, dy: -46, anchor: 'center' },
  kg_ibusuki: { dx: -36, dy: 12, anchor: 'right' },
  kg_kanoya: { dx: 36, dy: 0, anchor: 'left' },
  kg_tanegashima: { dx: 36, dy: 0, anchor: 'left' },
  kg_yakushima: { dx: 0, dy: 42, anchor: 'center' },
  kg_amami: { dx: 36, dy: 0, anchor: 'left' },
  // 沖縄・離島
  ok_motobu: { dx: 36, dy: 0, anchor: 'left' },
  ok_nago: { dx: -36, dy: 0, anchor: 'right' },
  ok_chatan: { dx: -36, dy: 0, anchor: 'right' },
  ok_naha: { dx: -36, dy: -16, anchor: 'right' },
  ok_itoman: { dx: 0, dy: 42, anchor: 'center' },
  ok_miyako: { dx: 0, dy: -46, anchor: 'center' },
  ok_ishigaki: { dx: 0, dy: -46, anchor: 'center' },
};

/**
 * 国土地理院地図を参考にした九州本土の輪郭（グリッド単位）
 * 国東半島・別府湾・佐賀関・日向灘・大隅半島・鹿児島湾（錦江湾）・薩摩半島・
 * 八代海・宇土半島・有明海・島原半島・長崎半島・佐世保（北松浦）を忠実に再現。
 */
const LAND_POLYGON_G: Array<[number, number]> = [
  // 北岸：東松浦半島（唐津）〜糸島〜博多湾〜宗像〜関門海峡（門司港）
  [-4.7, 4.3],
  [-2.2, 4.2],
  [0.5, 4.1],
  [3.6, 3.8],
  [4.3, 1.3],
  [9.5, 0.9],
  [10.5, 0.2],
  [13.8, 0.2],
  [14.1, 2.0],
  [12.3, 2.6],
  [12.0, 5.1],
  // 大分：周防灘〜国東半島（丸く北東へ突出）
  [15.0, 5.1],
  [15.3, 3.3],
  [18.7, 3.1],
  [19.9, 4.1],
  [19.9, 6.7],
  // 別府湾（深く西へ切れ込む）
  [18.1, 7.6],
  [16.3, 8.6],
  [16.3, 10.3],
  [18.5, 10.3],
  // 佐賀関半島〜豊後水道（臼杵・佐伯）
  [20.4, 10.8],
  [20.2, 12.1],
  [20.0, 14.3],
  [20.0, 16.8],
  // 宮崎：日向灘の緩やかな南西カーブ（延岡〜日向〜宮崎〜日南〜串間）
  [19.1, 19.6],
  [18.9, 22.8],
  [17.4, 26.8],
  [16.2, 30.2],
  [14.7, 32.0],
  // 鹿児島：志布志湾〜大隅半島（佐多岬）
  [13.4, 33.1],
  [12.0, 34.8],
  [10.2, 34.8],
  // 鹿児島湾（錦江湾）の深い湾入！
  [10.0, 31.1],
  [9.5, 29.4],
  [7.4, 29.4],
  [6.9, 31.3],
  // 薩摩半島（指宿〜開聞岳）〜東シナ海北上（薩摩川内〜出水）
  [6.3, 34.7],
  [4.2, 34.7],
  [3.6, 32.1],
  [2.1, 29.5],
  [2.1, 26.1],
  // 熊本西岸：八代海（不知火海）東岸〜宇土半島（細く西へ突出）
  [2.3, 24.4],
  [4.1, 22.8],
  [4.1, 20.8],
  [1.4, 20.6],
  [1.4, 19.4],
  [4.1, 19.3],
  // 有明海東岸（玉名〜大牟田〜柳川）〜有明海奥（佐賀干潟）
  [4.1, 16.0],
  [2.5, 14.9],
  [2.2, 14.3],
  [0.2, 13.8],
  [-1.1, 13.9],
  // 有明海西岸（鹿島〜多良）〜島原半島（雲仙・島原が東南へ大きく突出！）
  [-1.2, 15.6],
  [-1.0, 17.7],
  [-3.5, 17.8],
  [-4.9, 17.6],
  // 橘湾〜長崎半島（南西へ突出）
  [-5.2, 19.6],
  [-6.8, 19.7],
  [-7.0, 16.9],
  // 大村・西彼杵〜佐世保〜平戸口（北松浦半島）〜伊万里湾
  [-7.8, 15.6],
  [-7.9, 10.6],
  [-7.8, 8.3],
  [-4.9, 8.2],
  [-4.8, 5.2],
];

/** 離島・沖縄諸島のシルエット（実地形を意識した独立島＋デフォルメ距離） */
const ISLAND_POLYGONS_G: Array<Array<[number, number]>> = [
  // 対馬（北東〜南西に細長い島）
  [[-7.5, -4.1], [-6.8, -3.5], [-8.4, -1.8], [-9.1, -2.4]],
  // 壱岐（玄界灘に浮かぶ丸い島）
  [[-4.9, -1.8], [-3.1, -1.8], [-3.1, -0.2], [-4.9, -0.2]],
  // 五島列島（福江島・西の東シナ海）
  [[-12.0, 18.2], [-10.2, 18.1], [-10.1, 19.8], [-11.9, 19.9]],
  // 天草諸島（有明海と東シナ海の間に独立！）
  [[-0.9, 20.3], [0.8, 20.1], [0.9, 21.8], [-0.8, 22.0]],
  // 種子島（南北に細長い島）
  [[11.3, 36.8], [12.7, 36.8], [12.6, 39.2], [11.2, 39.2]],
  // 屋久島（丸みのある山岳島）
  [[7.1, 38.2], [8.9, 38.2], [9.0, 39.8], [7.0, 39.8]],
  // 奄美大島（南西に斜めに伸びる島）
  [[3.8, 43.0], [5.2, 43.3], [4.2, 45.2], [2.9, 44.8]],
  // 沖縄本島（本部半島と南北に伸びる実地形シルエット）
  [[-0.2, 47.3], [0.8, 49.6], [0.9, 52.6], [-2.0, 55.8], [-3.9, 55.8], [-3.8, 52.5], [-2.8, 48.8], [-2.8, 47.4]],
  // 宮古島（先島諸島）
  [[-8.9, 54.2], [-7.1, 54.2], [-7.2, 55.8], [-8.8, 55.8]],
  // 石垣島（八重山諸島）
  [[-12.9, 55.2], [-11.1, 55.2], [-11.2, 56.8], [-12.8, 56.8]],
];

/** 福岡の各地にポコポコ並べるオリジナル特産品＆景観デコレーション（グリッド座標） */
const DECOR_ITEMS: Array<{
  type: 'tree' | 'pine' | 'hill' | 'castle' | 'shrine' | 'torii' | 'clock' | 'tea' | 'ramen' | 'boat' | 'plum' | 'berry' | 'factory';
  gx: number;
  gy: number;
  s?: number;
}> = [
  // 北東・門司港（赤レンガ時計塔）
  { type: 'clock', gx: 13.0, gy: 0.35, s: 1.0 },
  { type: 'pine', gx: 12.0, gy: 1.8, s: 0.9 },
  // 小倉（お城）
  { type: 'castle', gx: 11.8, gy: 1.95, s: 1.0 },
  { type: 'tree', gx: 10.2, gy: 3.1, s: 0.95 },
  { type: 'pine', gx: 9.7, gy: 3.7, s: 0.9 },
  // 八幡（近代工場イメージ）
  { type: 'factory', gx: 9.0, gy: 1.35, s: 0.95 },
  { type: 'tree', gx: 7.0, gy: 3.4, s: 0.95 },
  { type: 'pine', gx: 6.2, gy: 3.6, s: 0.9 },
  // 北の海岸・宗像〜福津
  { type: 'pine', gx: 4.3, gy: 1.6, s: 0.85 },
  { type: 'tree', gx: 4.3, gy: 3.2, s: 0.88 },
  { type: 'berry', gx: 6.1, gy: 4.0, s: 0.9 },
  { type: 'berry', gx: 7.0, gy: 4.1, s: 0.85 },
  // 糸島（白い鳥居＆苺）
  { type: 'torii', gx: 0.8, gy: 4.3, s: 0.95 },
  { type: 'berry', gx: 2.2, gy: 4.3, s: 0.9 },
  { type: 'berry', gx: 3.1, gy: 4.3, s: 0.9 },
  { type: 'pine', gx: 1.2, gy: 5.65, s: 0.85 },
  // 行橋・山側
  { type: 'hill', gx: 10.0, gy: 5.3, s: 1.1 },
  { type: 'hill', gx: 10.1, gy: 6.5, s: 0.95 },
  { type: 'pine', gx: 9.4, gy: 4.8, s: 0.9 },
  { type: 'tree', gx: 11.7, gy: 6.6, s: 0.88 },
  // 飯塚・筑豊
  { type: 'hill', gx: 7.2, gy: 7.3, s: 1.0 },
  { type: 'tree', gx: 6.8, gy: 4.7, s: 0.92 },
  // 太宰府（赤い神社＆梅）
  { type: 'shrine', gx: 6.4, gy: 7.9, s: 1.0 },
  { type: 'plum', gx: 4.1, gy: 7.7, s: 0.95 },
  { type: 'plum', gx: 4.1, gy: 8.5, s: 0.9 },
  { type: 'plum', gx: 6.2, gy: 8.9, s: 0.88 },
  // 博多周辺
  { type: 'ramen', gx: 3.7, gy: 6.2, s: 0.95 },
  { type: 'ramen', gx: 4.3, gy: 6.5, s: 0.9 },
  { type: 'tree', gx: 6.3, gy: 9.8, s: 0.95 },
  { type: 'hill', gx: 7.6, gy: 9.3, s: 1.05 },
  { type: 'pine', gx: 7.0, gy: 10.6, s: 0.9 },
  { type: 'tree', gx: 4.2, gy: 10.0, s: 0.9 },
  { type: 'tree', gx: 4.1, gy: 11.0, s: 0.88 },
  // 久留米（ラーメン・筑後）
  { type: 'ramen', gx: 5.9, gy: 11.2, s: 0.95 },
  { type: 'ramen', gx: 6.7, gy: 11.2, s: 0.9 },
  // 柳川（どんこ舟）
  { type: 'boat', gx: 2.35, gy: 14.0, s: 1.0 },
  { type: 'tree', gx: 2.3, gy: 12.6, s: 0.85 },
  // 八女（茶畑・湯呑み）
  { type: 'tea', gx: 6.1, gy: 13.3, s: 1.0 },
  { type: 'tea', gx: 7.0, gy: 13.3, s: 0.95 },
  { type: 'tea', gx: 6.0, gy: 14.2, s: 0.95 },
  { type: 'tea', gx: 7.0, gy: 14.2, s: 0.92 },
  // 久留米〜柳川の間の森
  { type: 'tree', gx: 4.2, gy: 13.2, s: 0.92 },
  { type: 'pine', gx: 4.8, gy: 13.8, s: 0.92 },
  { type: 'tree', gx: 4.2, gy: 14.3, s: 0.88 },
  // 大牟田（南）
  { type: 'factory', gx: 5.0, gy: 15.65, s: 0.85 },
  // 佐賀県デコレーション
  { type: 'castle', gx: -2.0, gy: 6.2, s: 0.92 },
  { type: 'pine', gx: -1.3, gy: 4.3, s: 0.85 },
  { type: 'pine', gx: -0.4, gy: 4.3, s: 0.82 },
  { type: 'hill', gx: -1.8, gy: 7.5, s: 1.0 },
  { type: 'tea', gx: -2.0, gy: 12.0, s: 0.95 },
  { type: 'tree', gx: -0.1, gy: 8.6, s: 0.9 },
  { type: 'hill', gx: 0.6, gy: 7.8, s: 0.95 },
  { type: 'boat', gx: 0.0, gy: 14.3, s: 0.9 },
  // 大分県デコレーション
  { type: 'shrine', gx: 15.0, gy: 7.3, s: 0.92 },
  { type: 'castle', gx: 13.1, gy: 7.3, s: 0.88 },
  { type: 'hill', gx: 14.2, gy: 8.5, s: 1.05 },
  { type: 'pine', gx: 16.2, gy: 7.6, s: 0.88 },
  { type: 'hill', gx: 14.8, gy: 12.0, s: 1.1 },
  { type: 'tree', gx: 13.6, gy: 11.8, s: 0.92 },
  { type: 'pine', gx: 13.2, gy: 13.0, s: 0.9 },
  { type: 'boat', gx: 18.2, gy: 13.8, s: 0.92 },
  // 熊本・阿蘇・長崎・宮崎・鹿児島・沖縄デコレーション
  { type: 'castle', gx: 6.2, gy: 19.2, s: 0.95 },
  { type: 'hill', gx: 10.0, gy: 19.0, s: 1.15 },
  { type: 'hill', gx: 12.6, gy: 19.0, s: 1.05 },
  { type: 'tree', gx: 7.4, gy: 21.4, s: 0.9 },
  { type: 'hill', gx: 13.5, gy: 22.8, s: 1.05 },
  { type: 'pine', gx: 15.2, gy: 24.4, s: 0.92 },
  { type: 'shrine', gx: 16.5, gy: 28.0, s: 0.9 },
  { type: 'hill', gx: 8.6, gy: 30.2, s: 1.05 },
  { type: 'hill', gx: 7.8, gy: 27.6, s: 0.95 },
  { type: 'tree', gx: 12.2, gy: 30.4, s: 0.9 },
  { type: 'tree', gx: -0.9, gy: 51.0, s: 0.85 },
  { type: 'shrine', gx: -1.8, gy: 54.0, s: 0.85 },
];

/** 海の波ライン */
const SEA_WAVES: Array<[number, number]> = [
  [-0.4, 2.2],
  [1.2, 1.8],
  [2.5, 2.7],
  [0.6, 3.3],
  [7.8, 0.2],
  [14.9, 3.2],
  [14.2, 5.1],
  [13.4, 7.6],
  [0.5, 8.2],
  [1.4, 10.6],
  [0.4, 13.5],
  [0.9, 15.6],
  [10.8, 11.4],
  [10.6, 14.8],
];

function gridToCanvas(gx: number, gy: number): Point {
  return { x: ORIGIN_X + gx * GRID, y: ORIGIN_Y + gy * GRID };
}

function createSvgElement<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  return el;
}

/** 物件駅用の紫×白屋根のミニチュア駅舎アイコン（四角パネルに収まるサイズ） */
function createStationHouseSvg(isGoal: boolean): string {
  const roof = isGoal ? '#ff2565' : '#6c42b8';
  const roofDark = isGoal ? '#a80f3c' : '#3d2273';
  return `
    <svg viewBox="0 0 48 40" width="46" height="38" aria-hidden="true">
      <rect x="3" y="13" width="42" height="24" rx="4" fill="#fffdf7" stroke="#2c2438" stroke-width="2.5" />
      <path d="M1 15 L8 4 H40 L47 15 Z" fill="${roof}" stroke="${roofDark}" stroke-width="2.4" stroke-linejoin="round" />
      <rect x="9" y="19" width="11" height="10" rx="2" fill="#9de5ff" stroke="#2c2438" stroke-width="1.8" />
      <rect x="28" y="19" width="11" height="10" rx="2" fill="#9de5ff" stroke="#2c2438" stroke-width="1.8" />
      <rect x="20" y="23" width="8" height="14" rx="2" fill="#ffd166" stroke="#2c2438" stroke-width="1.8" />
      <line x1="11" y1="9" x2="37" y2="9" stroke="rgba(255,255,255,0.55)" stroke-width="2" stroke-linecap="round" />
    </svg>
  `;
}

/** レール幅（白枠34px）にピタッと収まる、オリジナル4方向列車SVG */
function createTrainSvg(dir: FacingDir): string {
  if (dir === 'right' || dir === 'left') {
    const tx = dir === 'left' ? 'transform="translate(76, 0) scale(-1, 1)"' : '';
    return `
      <svg viewBox="0 0 76 38" width="99" height="49" style="width:99px;height:49px;" aria-hidden="true">
        <g ${tx}>
          <rect x="3" y="29" width="70" height="7" rx="3.5" fill="rgba(16,28,24,0.34)" />
          <!-- 客車 -->
          <rect x="3" y="9" width="29" height="22" rx="4" fill="#1d6fd6" stroke="#14223d" stroke-width="2.2" />
          <rect x="5" y="11" width="25" height="6" rx="2" fill="#5fb4ff" />
          <rect x="7" y="19" width="6" height="6" rx="1.2" fill="#e6f7ff" stroke="#14223d" stroke-width="1.3" />
          <rect x="16" y="19" width="6" height="6" rx="1.2" fill="#e6f7ff" stroke="#14223d" stroke-width="1.3" />
          <rect x="25" y="19" width="5" height="6" rx="1.2" fill="#e6f7ff" stroke="#14223d" stroke-width="1.3" />
          <rect x="3" y="27" width="29" height="3" fill="#ffd21f" />
          <!-- 連結器 -->
          <rect x="32" y="21" width="5" height="5" fill="#232c3d" />
          <!-- 機関車 -->
          <rect x="36" y="7" width="19" height="24" rx="4" fill="#e63946" stroke="#3b0c12" stroke-width="2.2" />
          <rect x="39" y="11" width="13" height="8" rx="1.8" fill="#c7f3ff" stroke="#3b0c12" stroke-width="1.4" />
          <rect x="51" y="12" width="20" height="17" rx="4" fill="#e63946" stroke="#3b0c12" stroke-width="2.2" />
          <rect x="58" y="12" width="3.5" height="17" fill="#ffbe0b" />
          <rect x="64" y="4" width="6" height="10" rx="1.8" fill="#2f3747" stroke="#141a24" stroke-width="1.6" />
          <rect x="62" y="2" width="10" height="3.5" rx="1.5" fill="#ffbe0b" stroke="#141a24" stroke-width="1.4" />
          <circle cx="70" cy="20.5" r="3.2" fill="#fff07a" stroke="#3b0c12" stroke-width="1.4" />
          <polygon points="69,26 75,31 67,31" fill="#334155" stroke="#141a24" stroke-width="1.4" stroke-linejoin="round" />
          <circle cx="11" cy="31" r="4" fill="#232c3d" stroke="#cbd5e1" stroke-width="1.5" />
          <circle cx="24" cy="31" r="4" fill="#232c3d" stroke="#cbd5e1" stroke-width="1.5" />
          <circle cx="44" cy="31" r="4.2" fill="#232c3d" stroke="#cbd5e1" stroke-width="1.5" />
          <circle cx="59" cy="31" r="4.2" fill="#232c3d" stroke="#cbd5e1" stroke-width="1.5" />
        </g>
      </svg>
    `;
  }

  if (dir === 'down') {
    return `
      <svg viewBox="0 0 38 72" width="49" height="94" style="width:49px;height:94px;" aria-hidden="true">
        <rect x="5" y="7" width="28" height="62" rx="9" fill="rgba(16,28,24,0.34)" />
        <rect x="6" y="3" width="26" height="25" rx="6" fill="#1d6fd6" stroke="#14223d" stroke-width="2.2" />
        <rect x="9" y="6" width="20" height="17" rx="3.5" fill="#5fb4ff" />
        <rect x="9" y="21" width="20" height="3" fill="#ffd21f" />
        <rect x="14" y="27" width="10" height="5" fill="#232c3d" />
        <rect x="5" y="31" width="28" height="34" rx="8" fill="#e63946" stroke="#3b0c12" stroke-width="2.2" />
        <rect x="8" y="34" width="22" height="12" rx="3.5" fill="#ff5d6d" stroke="#3b0c12" stroke-width="1.6" />
        <rect x="9" y="44" width="20" height="6.5" rx="2" fill="#c7f3ff" stroke="#3b0c12" stroke-width="1.4" />
        <ellipse cx="19" cy="55" rx="9" ry="6" fill="#cc2936" stroke="#3b0c12" stroke-width="1.6" />
        <circle cx="19" cy="54" r="4.5" fill="#2f3747" stroke="#ffbe0b" stroke-width="1.8" />
        <circle cx="19" cy="63" r="3.5" fill="#fff07a" stroke="#3b0c12" stroke-width="1.4" />
        <path d="M9 65 L19 70 L29 65 Z" fill="#334155" stroke="#141a24" stroke-width="1.4" stroke-linejoin="round" />
      </svg>
    `;
  }

  return `
    <svg viewBox="0 0 38 72" width="49" height="94" style="width:49px;height:94px;" aria-hidden="true">
      <rect x="5" y="7" width="28" height="62" rx="9" fill="rgba(16,28,24,0.34)" />
      <path d="M9 9 L19 2 L29 9 Z" fill="#334155" stroke="#141a24" stroke-width="1.4" stroke-linejoin="round" />
      <rect x="5" y="7" width="28" height="34" rx="8" fill="#e63946" stroke="#3b0c12" stroke-width="2.2" />
      <ellipse cx="19" cy="16" rx="9" ry="6" fill="#cc2936" stroke="#3b0c12" stroke-width="1.6" />
      <circle cx="19" cy="15" r="4.5" fill="#2f3747" stroke="#ffbe0b" stroke-width="1.8" />
      <rect x="8" y="24" width="22" height="13" rx="3.5" fill="#ff5d6d" stroke="#3b0c12" stroke-width="1.6" />
      <rect x="14" y="40" width="10" height="5" fill="#232c3d" />
      <rect x="6" y="44" width="26" height="25" rx="6" fill="#1d6fd6" stroke="#14223d" stroke-width="2.2" />
      <rect x="9" y="47" width="20" height="17" rx="3.5" fill="#5fb4ff" />
      <rect x="9" y="61" width="20" height="3" fill="#ffd21f" />
    </svg>
  `;
}

/** 進行方向（右=0deg / 下=90deg / 左=180deg / 上=-90deg）を向く立体矢印（前進:ピンク / 引き返し:水色） */
function createDirectionalArrowSvg(angleDeg: number, isBack = false): string {
  const gradId = isBack ? 'dirBackArrowGrad' : 'dirArrowGrad';
  const c0 = isBack ? '#5be3ff' : '#ff6cb8';
  const c1 = isBack ? '#0e8ec9' : '#e81578';
  return `
    <svg viewBox="0 0 46 46" width="40" height="40" style="transform: rotate(${angleDeg}deg);" aria-hidden="true">
      <defs>
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${c0}" />
          <stop offset="100%" stop-color="${c1}" />
        </linearGradient>
      </defs>
      <path d="M5 16 H25 V6 L43 23 L25 40 V30 H5 Z" fill="url(#${gradId})" stroke="#ffffff" stroke-width="3.6" stroke-linejoin="round" />
      <path d="M9 19 H26 V14 L35 23" fill="none" stroke="rgba(255,255,255,0.42)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  `;
}

/** オリジナル特産品＆名所モチーフSVG */
function createDecorSvg(type: string): string {
  switch (type) {
    case 'tree':
      return `<svg viewBox="0 0 44 48" width="44" height="48"><ellipse cx="22" cy="43" rx="13" ry="4" fill="rgba(16,52,24,0.28)"/><rect x="19" y="30" width="6" height="12" rx="1.5" fill="#7a4e2a"/><circle cx="15" cy="24" r="10" fill="#2ea843" stroke="#185426" stroke-width="2"/><circle cx="29" cy="24" r="10" fill="#238a37" stroke="#185426" stroke-width="2"/><circle cx="22" cy="16" r="12" fill="#46cc52" stroke="#185426" stroke-width="2"/><circle cx="18" cy="12" r="4" fill="#9cf598" opacity="0.7"/></svg>`;
    case 'pine':
      return `<svg viewBox="0 0 40 48" width="40" height="48"><ellipse cx="20" cy="43" rx="12" ry="4" fill="rgba(16,52,24,0.28)"/><rect x="17" y="33" width="6" height="10" fill="#6b4423"/><polygon points="20,4 5,26 35,26" fill="#1e8a52" stroke="#0d4a2b" stroke-width="2" stroke-linejoin="round"/><polygon points="20,14 4,35 36,35" fill="#28a15e" stroke="#0d4a2b" stroke-width="2" stroke-linejoin="round"/></svg>`;
    case 'hill':
      return `<svg viewBox="0 0 68 50" width="68" height="50"><ellipse cx="34" cy="44" rx="28" ry="6" fill="rgba(16,52,24,0.24)"/><path d="M6 43 Q34 -8 62 43 Z" fill="#50c94f" stroke="#226e27" stroke-width="2.4" stroke-linejoin="round"/><path d="M34 17 Q48 27 62 43 H34 Z" fill="#32a841" opacity="0.5"/></svg>`;
    case 'castle':
      return `<svg viewBox="0 0 56 56" width="56" height="56"><ellipse cx="28" cy="50" rx="20" ry="5" fill="rgba(20,40,30,0.3)"/><polygon points="10,49 14,36 42,36 46,49" fill="#98a2b3" stroke="#2a3240" stroke-width="2"/><rect x="16" y="27" width="24" height="10" fill="#fff" stroke="#2a3240" stroke-width="2"/><path d="M8 28 Q28 22 48 28 L42 22 H14 Z" fill="#2f4159" stroke="#182230" stroke-width="2"/><rect x="19" y="15" width="18" height="8" fill="#fff" stroke="#2a3240" stroke-width="2"/><path d="M12 16 Q28 9 44 16 L38 10 H18 Z" fill="#2f4159" stroke="#182230" stroke-width="2"/><path d="M17 10 Q28 1 39 10 Z" fill="#2f4159" stroke="#182230" stroke-width="2"/></svg>`;
    case 'shrine':
      return `<svg viewBox="0 0 56 50" width="56" height="50"><ellipse cx="28" cy="45" rx="21" ry="5" fill="rgba(20,40,30,0.28)"/><rect x="12" y="25" width="32" height="19" rx="2" fill="#ff4c42" stroke="#5c130e" stroke-width="2.2"/><path d="M4 26 Q28 10 52 26 L46 29 Q28 18 10 29 Z" fill="#47332e" stroke="#211613" stroke-width="2.2" stroke-linejoin="round"/><rect x="22" y="31" width="12" height="13" fill="#ffe6a3" stroke="#5c130e" stroke-width="1.8"/></svg>`;
    case 'torii':
      return `<svg viewBox="0 0 48 46" width="48" height="46"><ellipse cx="24" cy="41" rx="16" ry="4" fill="rgba(18,72,110,0.28)"/><rect x="13" y="14" width="5" height="27" rx="1" fill="#fff" stroke="#29384f" stroke-width="2"/><rect x="30" y="14" width="5" height="27" rx="1" fill="#fff" stroke="#29384f" stroke-width="2"/><path d="M5 13 Q24 8 43 13 L41 18 Q24 13 7 18 Z" fill="#fff" stroke="#29384f" stroke-width="2"/><rect x="11" y="21" width="26" height="4" fill="#fff" stroke="#29384f" stroke-width="1.8"/></svg>`;
    case 'clock':
      return `<svg viewBox="0 0 52 54" width="52" height="54"><ellipse cx="26" cy="49" rx="18" ry="5" fill="rgba(20,40,30,0.28)"/><rect x="10" y="29" width="32" height="19" rx="2" fill="#c7593e" stroke="#3c1b13" stroke-width="2"/><rect x="17" y="14" width="18" height="34" fill="#e06e4d" stroke="#3c1b13" stroke-width="2"/><polygon points="14,15 26,3 38,15" fill="#2c6b6e" stroke="#16383a" stroke-width="2"/><circle cx="26" cy="24" r="5.5" fill="#fffdf2" stroke="#3c1b13" stroke-width="1.8"/><path d="M26 21 v3.5 l2.5 1.5" fill="none" stroke="#3c1b13" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    case 'tea':
      return `<svg viewBox="0 0 48 44" width="48" height="44"><ellipse cx="24" cy="39" rx="16" ry="4" fill="rgba(16,52,24,0.26)"/><rect x="11" y="14" width="26" height="24" rx="5" fill="#fffdf5" stroke="#1c4a2b" stroke-width="2.2"/><ellipse cx="24" cy="17" rx="10" ry="4" fill="#52c752" stroke="#1c4a2b" stroke-width="1.6"/><path d="M19 10 q-2 -4 0 -7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="M28 10 q-2 -4 0 -7" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    case 'ramen':
      return `<svg viewBox="0 0 48 44" width="48" height="44"><ellipse cx="24" cy="39" rx="16" ry="4" fill="rgba(16,52,24,0.26)"/><path d="M6 20 H42 C42 33, 35 38, 24 38 C13 38, 6 33, 6 20 Z" fill="#ff4757" stroke="#571016" stroke-width="2.2"/><ellipse cx="24" cy="20" rx="18" ry="6.5" fill="#fff5cc" stroke="#571016" stroke-width="2"/><ellipse cx="24" cy="20" rx="13" ry="4" fill="#ffd166"/><circle cx="19" cy="19" r="2.5" fill="#2ec4b6"/><circle cx="29" cy="19" r="3.4" fill="#e76f51"/></svg>`;
    case 'boat':
      return `<svg viewBox="0 0 54 44" width="54" height="44"><ellipse cx="27" cy="37" rx="22" ry="5.5" fill="rgba(36,154,224,0.36)"/><path d="M6 27 Q27 33 48 27 L43 36 Q27 40 11 36 Z" fill="#b56c35" stroke="#42220d" stroke-width="2.2"/><polygon points="20,22 27,10 34,22" fill="#ffe066" stroke="#694600" stroke-width="2"/><circle cx="27" cy="25" r="3.6" fill="#ff5d78"/></svg>`;
    case 'plum':
      return `<svg viewBox="0 0 42 42" width="42" height="42"><ellipse cx="21" cy="37" rx="12" ry="3.5" fill="rgba(16,52,24,0.2)"/><g transform="translate(21,19)"><circle cx="0" cy="-9" r="7" fill="#ff94c2" stroke="#992858" stroke-width="1.6"/><circle cx="8.5" cy="-2.8" r="7" fill="#ff94c2" stroke="#992858" stroke-width="1.6"/><circle cx="5.2" cy="7.2" r="7" fill="#ff94c2" stroke="#992858" stroke-width="1.6"/><circle cx="-5.2" cy="7.2" r="7" fill="#ff94c2" stroke="#992858" stroke-width="1.6"/><circle cx="-8.5" cy="-2.8" r="7" fill="#ff94c2" stroke="#992858" stroke-width="1.6"/><circle cx="0" cy="0" r="5" fill="#ffe14a"/></g></svg>`;
    case 'berry':
      return `<svg viewBox="0 0 40 42" width="40" height="42"><ellipse cx="20" cy="37" rx="11" ry="3.5" fill="rgba(16,52,24,0.22)"/><path d="M20 35 C8 30, 6 14, 20 12 C34 14, 32 30, 20 35 Z" fill="#ff3b5c" stroke="#690e1f" stroke-width="2"/><path d="M12 13 Q20 7 28 13 Q20 16 12 13 Z" fill="#32b84f" stroke="#155724" stroke-width="1.6"/><circle cx="15" cy="21" r="1.4" fill="#ffe699"/><circle cx="24" cy="20" r="1.4" fill="#ffe699"/><circle cx="20" cy="27" r="1.4" fill="#ffe699"/></svg>`;
    case 'factory':
      return `<svg viewBox="0 0 54 48" width="54" height="48"><ellipse cx="27" cy="43" rx="21" ry="4.5" fill="rgba(20,40,30,0.26)"/><circle cx="41" cy="7" r="4" fill="#fff" opacity="0.9"/><rect x="36" y="12" width="8" height="30" fill="#9a4a3a" stroke="#2e1813" stroke-width="2"/><polygon points="8,42 8,24 20,17 20,24 32,17 32,24 38,24 38,42" fill="#d97b55" stroke="#2e1813" stroke-width="2"/><rect x="13" y="30" width="6" height="6" fill="#ffe899"/><rect x="24" y="30" width="6" height="6" fill="#ffe899"/></svg>`;
    default:
      return '';
  }
}

export class MapView {
  private readonly stage: HTMLDivElement;
  private readonly plane: HTMLDivElement;
  private readonly svg: SVGSVGElement;
  private readonly fxSvgLayer: SVGGElement;
  private readonly overlayLayer: HTMLDivElement;
  private readonly arrowLayer: HTMLDivElement;
  private readonly fxOverlay: HTMLDivElement;
  private readonly graph: MapGraph;
  private readonly callbacks: MapViewCallbacks;

  private readonly displayPositions = new Map<string, Point>();
  private readonly nodeGroups = new Map<string, SVGGElement>();
  private readonly stationBoxes = new Map<string, SVGGElement>();
  private readonly labelNodes = new Map<string, HTMLDivElement>();
  private readonly arrowItems = new Map<string, HTMLDivElement>();
  private readonly goalFlagEl: HTMLDivElement;
  private goalNodeId = '';

  // 4方向ピッタリ列車
  private readonly trainEl: HTMLDivElement;
  private trainPos: Point = { x: 800, y: 680 };
  private trainDir: FacingDir = 'right';
  private moveRafId: number | null = null;
  private camRafId: number | null = null;
  private brakeTimer: number | null = null;
  private isMoving = false;

  private viewMode: ViewMode = 'tilted';
  private camX = 800;
  private camY = 680;
  private zoom = 0.96;
  private bounds = { minX: 260, maxX: 1680, minY: 160, maxY: 1740 };

  // ドラッグ・2本指ピンチズーム
  private isPointerDown = false;
  private hasDragged = false;
  private activePointerId: number | null = null;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private activeTouches = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private lastPinchMid: { x: number; y: number } | null = null;
  private currentMovableIds = new Set<string>();
  private currentBackNodeId: string | null = null;
  private otherPlayersLayer!: HTMLDivElement;
  private otherPlayerItems = new Map<string, HTMLDivElement>();
  private otherPlayerMarkers: OtherPlayerMarker[] = [];

  constructor(
    container: HTMLElement,
    graph: MapGraph,
    callbacks: MapViewCallbacks,
    initialNodeId: string,
  ) {
    this.graph = graph;
    this.callbacks = callbacks;

    this.computeDisplayPositions();
    this.trainPos = { ...this.getPos(initialNodeId) };

    this.stage = document.createElement('div');
    this.stage.className = 'map-stage';

    this.plane = document.createElement('div');
    this.plane.className = 'map-plane';

    this.svg = createSvgElement('svg', {
      class: 'map-svg',
      viewBox: '0 0 3300 5650',
    });
    this.fxSvgLayer = createSvgElement('g');

    // スクリーン空間オーバーレイ（常にクッキリ正面向き）
    this.overlayLayer = document.createElement('div');
    this.overlayLayer.className = 'screen-overlay';
    this.fxOverlay = document.createElement('div');
    this.fxOverlay.className = 'screen-overlay screen-overlay--fx';
    this.arrowLayer = document.createElement('div');
    this.arrowLayer.className = 'screen-overlay screen-overlay--arrows';

    // 目的地フラッグ
    this.goalFlagEl = document.createElement('div');
    this.goalFlagEl.className = 'screen-item goal-flag-item';
    this.goalFlagEl.innerHTML = `<div class="goal-flag">★ 目的地</div>`;

    // 列車本体（4方向対応SVGを動的に差し替え）
    this.trainEl = document.createElement('div');
    this.trainEl.className = 'screen-item train-item is-idle';
    this.trainEl.innerHTML = createTrainSvg(this.trainDir);

    this.plane.appendChild(this.svg);
    this.stage.appendChild(this.plane);
    this.stage.appendChild(this.overlayLayer);
    this.otherPlayersLayer = document.createElement('div');
    this.otherPlayersLayer.className = 'screen-overlay screen-overlay--others';
    this.stage.appendChild(this.otherPlayersLayer);
    this.stage.appendChild(this.fxOverlay);
    this.stage.appendChild(this.arrowLayer);
    this.overlayLayer.appendChild(this.goalFlagEl);
    this.overlayLayer.appendChild(this.trainEl);
    container.appendChild(this.stage);

    this.buildBoard();
    this.bindCameraEvents();
    this.applyCameraImmediate();
  }

  private computeDisplayPositions(): void {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const node of this.graph.getAllNodes()) {
      const g = GRID_POS[node.id];
      const pos = g ? gridToCanvas(g[0], g[1]) : { x: node.x, y: node.y };
      this.displayPositions.set(node.id, pos);
      if (pos.x < minX) minX = pos.x;
      if (pos.x > maxX) maxX = pos.x;
      if (pos.y < minY) minY = pos.y;
      if (pos.y > maxY) maxY = pos.y;
    }

    this.bounds = {
      minX: minX - 180,
      maxX: maxX + 180,
      minY: minY - 140,
      maxY: maxY + 140,
    };
  }

  private getPos(nodeId: string): Point {
    return this.displayPositions.get(nodeId) ?? { x: 800, y: 680 };
  }

  private projectToScreen(wx: number, wy: number): { sx: number; sy: number } {
    const rect = this.stage.getBoundingClientRect();
    const vw = rect.width || window.innerWidth;
    const vh = rect.height || window.innerHeight;
    return {
      sx: vw / 2 + (wx - this.camX) * this.zoom,
      sy: vh / 2 + (wy - this.camY) * this.zoom,
    };
  }

  private syncScreenOverlays(): void {
    const isOverview = this.viewMode === 'overview' || this.zoom < 0.45;
    this.stage.classList.toggle('is-overview', isOverview);
    const labelScale = isOverview
      ? Math.max(0.56, Math.min(0.76, this.zoom * 2.1))
      : Math.max(0.7, Math.min(1.08, this.zoom * 1.02));

    // 1. 白看板駅名プレート
    for (const [id, el] of this.labelNodes.entries()) {
      const pos = this.getPos(id);
      const { sx, sy } = this.projectToScreen(pos.x, pos.y);
      el.style.transform = `translate3d(${sx}px, ${sy}px, 0) scale(${labelScale})`;
    }

    // 2. 目的地フラッグ
    if (this.goalNodeId && this.graph.getNode(this.goalNodeId)) {
      const pos = this.getPos(this.goalNodeId);
      const { sx, sy } = this.projectToScreen(pos.x, pos.y);
      this.goalFlagEl.style.display = 'block';
      this.goalFlagEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) scale(${labelScale})`;
    } else {
      this.goalFlagEl.style.display = 'none';
    }

    // 3. 列車（レール幅にピタッと同期スケール！）
    {
      const { sx, sy } = this.projectToScreen(this.trainPos.x, this.trainPos.y);
      this.trainEl.style.transform = `translate3d(${sx}px, ${sy}px, 0) scale(${this.zoom})`;
    }

    // 3b. 他プレイヤーのミニマーカー（最大8人プレイ対応）
    for (const marker of this.otherPlayerMarkers) {
      const el = this.otherPlayerItems.get(marker.id);
      if (!el) continue;
      const pos = this.getPos(marker.nodeId);
      const { sx, sy } = this.projectToScreen(pos.x, pos.y);
      const scale = Math.max(0.7, Math.min(1.05, this.zoom));
      el.style.transform = `translate3d(${sx}px, ${sy}px, 0) scale(${scale})`;
    }

    // 4. 進行方向ピンク矢印
    for (const [nextId, el] of this.arrowItems.entries()) {
      const pos = this.getPos(nextId);
      const { sx, sy } = this.projectToScreen(pos.x, pos.y);
      const arrowScale = isOverview
        ? Math.max(0.42, Math.min(0.7, this.zoom * 1.8))
        : Math.max(0.75, Math.min(1.08, this.zoom));
      el.style.transform = `translate3d(${sx}px, ${sy}px, 0) scale(${arrowScale})`;
    }
  }

  private buildBoard(): void {
    const defs = createSvgElement('defs');
    defs.innerHTML = `
      <linearGradient id="landTop" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" style="stop-color: var(--land-top, #86e04c); transition: stop-color 0.6s ease;" />
        <stop offset="50%" style="stop-color: var(--land-mid, #69cc3d); transition: stop-color 0.6s ease;" />
        <stop offset="100%" style="stop-color: var(--land-bottom, #53b832); transition: stop-color 0.6s ease;" />
      </linearGradient>
      <pattern id="seaWaves" width="90" height="44" patternUnits="userSpaceOnUse">
        <path d="M8 22 q 14 -9 28 0 t 28 0" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M44 8 q 10 -6 20 0" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="2.5" stroke-linecap="round"/>
      </pattern>
      <pattern id="grassPattern" width="64" height="64" patternUnits="userSpaceOnUse">
        <circle cx="14" cy="18" r="2.2" fill="rgba(255,255,255,0.16)" />
        <circle cx="44" cy="48" r="2.5" fill="rgba(34,110,24,0.14)" />
        <path d="M30 20 l3 -5 l3 5" fill="none" stroke="rgba(34,110,24,0.18)" stroke-width="2" stroke-linecap="round"/>
      </pattern>
    `;
    this.svg.appendChild(defs);

    // 1. 海の波アクセント（全面パターンはCSS背景側で継ぎ目なく描画）
    for (const [wx, wy] of SEA_WAVES) {
      const p = gridToCanvas(wx, wy);
      this.svg.appendChild(
        createSvgElement('path', {
          d: `M ${p.x} ${p.y} q 18 -10 36 0 t 36 0`,
          fill: 'none',
          stroke: 'rgba(255,255,255,0.45)',
          'stroke-width': 4,
          'stroke-linecap': 'round',
        }),
      );
    }

    // 2. 九州本土＋離島・沖縄の大地（白い波打ち際 → 茶色の段差崖 → 鮮やかな黄緑大地）
    const allPolys = [LAND_POLYGON_G, ...ISLAND_POLYGONS_G];
    for (const poly of allPolys) {
      const pts = poly
        .map(([gx, gy]) => {
          const p = gridToCanvas(gx, gy);
          return `${p.x},${p.y}`;
        })
        .join(' ');
      this.svg.appendChild(
        createSvgElement('polygon', {
          points: pts,
          fill: 'rgba(195,248,255,0.65)',
          stroke: 'rgba(195,248,255,0.75)',
          'stroke-width': 46,
          'stroke-linejoin': 'round',
        }),
      );
      this.svg.appendChild(
        createSvgElement('polygon', {
          points: pts,
          transform: 'translate(0, 18)',
          fill: '#a67638',
          stroke: '#6b471e',
          'stroke-width': 22,
          'stroke-linejoin': 'round',
        }),
      );
      this.svg.appendChild(
        createSvgElement('polygon', {
          points: pts,
          fill: '#d9ae62',
          stroke: '#c29248',
          'stroke-width': 16,
          'stroke-linejoin': 'round',
        }),
      );
      this.svg.appendChild(
        createSvgElement('polygon', {
          points: pts,
          fill: 'url(#landTop)',
          stroke: '#3f9926',
          'stroke-width': 4,
          'stroke-linejoin': 'round',
        }),
      );
      this.svg.appendChild(
        createSvgElement('polygon', {
          points: pts,
          fill: 'url(#grassPattern)',
        }),
      );
    }

    // 3. オリジナル特産品＆名所モチーフ
    const decorLayer = createSvgElement('g');
    for (const item of DECOR_ITEMS) {
      const p = gridToCanvas(item.gx, item.gy);
      const s = item.s ?? 1;
      const g = createSvgElement('g', {
        transform: `translate(${p.x}, ${p.y}) scale(${s}) translate(-26, -28)`,
      });
      g.innerHTML = createDecorSvg(item.type);
      decorLayer.appendChild(g);
    }
    this.svg.appendChild(decorLayer);

    // 4. 鉄道・航路・空路ライン（空路は西側の東シナ海へ大きく迂回する曲線で陸地を横切らない）
    const railWhiteLayer = createSvgElement('g');
    const railDarkLayer = createSvgElement('g');
    const railLadderLayer = createSvgElement('g');
    for (const { from, to, edge } of this.graph.undirectedEdges) {
      const p0 = this.getPos(from.id);
      const p1 = this.getPos(to.id);
      if (edge.type === 'sea') {
        const d = `M ${p0.x} ${p0.y} L ${p1.x} ${p1.y}`;
        railDarkLayer.appendChild(createSvgElement('path', { d, class: 'route-sea-bg' }));
        railLadderLayer.appendChild(createSvgElement('path', { d, class: 'route-sea-dash' }));
      } else if (edge.type === 'air') {
        const mx = (p0.x + p1.x) / 2 - 220;
        const my = (p0.y + p1.y) / 2;
        const d = `M ${p0.x} ${p0.y} Q ${mx} ${my} ${p1.x} ${p1.y}`;
        railDarkLayer.appendChild(createSvgElement('path', { d, class: 'route-air-bg' }));
        railLadderLayer.appendChild(createSvgElement('path', { d, class: 'route-air-dash' }));
      } else {
        const d = `M ${p0.x} ${p0.y} L ${p1.x} ${p1.y}`;
        railWhiteLayer.appendChild(createSvgElement('path', { d, class: 'ladder-white' }));
        railDarkLayer.appendChild(createSvgElement('path', { d, class: 'ladder-dark' }));
        railLadderLayer.appendChild(createSvgElement('path', { d, class: 'ladder-steps' }));
      }
    }
    this.svg.appendChild(railWhiteLayer);
    this.svg.appendChild(railDarkLayer);
    this.svg.appendChild(railLadderLayer);

    // 5. 立体四角パネルのマス＆駅名白看板
    const nodesLayer = createSvgElement('g');
    for (const node of this.graph.getAllNodes()) {
      const g = this.createSquareNodeGroup(node);
      nodesLayer.appendChild(g);
      this.nodeGroups.set(node.id, g);
      this.createScreenLabel(node);
    }
    this.svg.appendChild(nodesLayer);
    this.svg.appendChild(this.fxSvgLayer);
  }

  private createSquareNodeGroup(node: MapNode): SVGGElement {
    const pos = this.getPos(node.id);
    const g = createSvgElement('g', {
      class: 'node-group',
      'data-node-id': node.id,
    });

    const isProperty = node.type === 'property';
    const isCard = node.type === 'card';
    const w = isProperty ? 52 : isCard ? 46 : 44;
    const h = isProperty ? 44 : isCard ? 38 : 36;
    const depth = isProperty ? 8 : 6;

    // 到達可能リング（いけるかな）
    g.appendChild(
      createSvgElement('rect', {
        x: pos.x - w / 2 - 9,
        y: pos.y - h / 2 - 9,
        width: w + 18,
        height: h + 18,
        rx: 10,
        class: 'node-reachable-ring',
      }),
    );

    // 目的地リング
    g.appendChild(
      createSvgElement('rect', {
        x: pos.x - w / 2 - 11,
        y: pos.y - h / 2 - 11,
        width: w + 22,
        height: h + 22,
        rx: 11,
        class: 'node-goal-ring',
      }),
    );

    // 接地影
    g.appendChild(
      createSvgElement('rect', {
        x: pos.x - w / 2 + 2,
        y: pos.y - h / 2 + depth + 4,
        width: w,
        height: h,
        rx: 6,
        fill: 'rgba(18,36,24,0.34)',
      }),
    );

    const colors =
      node.type === 'blue'
        ? { side: '#0b4ca8', top: '#2494ff', rim: '#ffffff', inner: '#6bc4ff' }
        : node.type === 'red'
          ? { side: '#991826', top: '#ff3d4f', rim: '#ffffff', inner: '#ff8a95' }
          : node.type === 'yellow'
            ? { side: '#a66b00', top: '#ffd21f', rim: '#ffffff', inner: '#fff08a' }
            : node.type === 'card'
              ? { side: '#4b1c8c', top: '#9b4dff', rim: '#ffffff', inner: '#d1a8ff' }
              : { side: '#4b2a7d', top: '#ede6ff', rim: '#ffffff', inner: '#ffffff' };

    // 厚み側面
    g.appendChild(
      createSvgElement('rect', {
        x: pos.x - w / 2,
        y: pos.y - h / 2 + depth,
        width: w,
        height: h,
        rx: 6,
        fill: colors.side,
        stroke: '#1e2433',
        'stroke-width': 2.2,
      }),
    );

    // 四角い天面パネル（白フチ）
    g.appendChild(
      createSvgElement('rect', {
        x: pos.x - w / 2,
        y: pos.y - h / 2,
        width: w,
        height: h,
        rx: 6,
        fill: colors.top,
        stroke: colors.rim,
        'stroke-width': 3.5,
        class: 'node-top-rect',
      }),
    );

    // 外側の引き締め黒線
    g.appendChild(
      createSvgElement('rect', {
        x: pos.x - w / 2 - 1.5,
        y: pos.y - h / 2 - 1.5,
        width: w + 3,
        height: h + 3,
        rx: 7,
        fill: 'none',
        stroke: '#1f2937',
        'stroke-width': 1.8,
        'pointer-events': 'none',
      }),
    );

    if (isProperty) {
      // 物件駅の紫×白屋根の駅舎SVGをパネル上に表示
      const stGroup = createSvgElement('g', {
        transform: `translate(${pos.x - 23}, ${pos.y - 24})`,
      });
      stGroup.innerHTML = createStationHouseSvg(false);
      g.appendChild(stGroup);
      this.stationBoxes.set(node.id, stGroup);
    } else {
      // 内側ハイライトベベル
      g.appendChild(
        createSvgElement('rect', {
          x: pos.x - w / 2 + 6,
          y: pos.y - h / 2 + 5,
          width: w - 12,
          height: (h - 10) * 0.45,
          rx: 3,
          fill: colors.inner,
          opacity: 0.55,
          'pointer-events': 'none',
        }),
      );
      if (isCard) {
        const label = createSvgElement('text', {
          x: pos.x,
          y: pos.y + 1,
          class: 'sq-symbol sq-symbol--card',
        });
        label.textContent = '札';
        g.appendChild(label);
      } else {
        const sym = createSvgElement('text', {
          x: pos.x,
          y: pos.y + 1,
          class: `sq-symbol sq-symbol--${node.type}`,
        });
        sym.textContent =
          node.type === 'blue' ? '＋' : node.type === 'red' ? '－' : '★';
        g.appendChild(sym);
      }
    }

    g.addEventListener('pointerenter', () => {
      this.labelNodes.get(node.id)?.classList.add('is-hovered');
    });
    g.addEventListener('pointerleave', () => {
      this.labelNodes.get(node.id)?.classList.remove('is-hovered');
    });
    g.addEventListener('click', () => {
      if (this.hasDragged) return;
      if (this.currentMovableIds.has(node.id)) {
        this.callbacks.onSelectMoveNode(node.id);
      } else if (this.currentBackNodeId === node.id) {
        this.callbacks.onSelectBackNode?.();
      }
    });

    return g;
  }

  private createScreenLabel(node: MapNode): void {
    const item = document.createElement('div');
    item.className = 'screen-item label-item';
    if (OVERVIEW_MAJOR_IDS.has(node.id)) {
      item.classList.add('is-major');
    }

    if (node.type === 'property') {
      const cfg = PLATE_OFFSET[node.id] ?? { dx: 0, dy: -46, anchor: 'center' };
      const plate = document.createElement('div');
      plate.className = `station-sign station-sign--${cfg.anchor}`;
      plate.style.left = `${cfg.dx}px`;
      plate.style.top = `${cfg.dy}px`;
      plate.textContent = node.name;
      item.appendChild(plate);
    } else {
      const plate = document.createElement('div');
      plate.className = node.type === 'card' ? 'card-sign' : 'minor-sign';
      plate.textContent = node.type === 'card' ? `${node.name}・札` : node.name;
      item.appendChild(plate);
    }

    this.overlayLayer.appendChild(item);
    this.labelNodes.set(node.id, item);
  }

  private bindCameraEvents(): void {
    const getPinchState = () => {
      const pts = [...this.activeTouches.values()];
      if (pts.length < 2) return null;
      const [a, b] = pts;
      return {
        dist: Math.hypot(b.x - a.x, b.y - a.y),
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      };
    };

    this.stage.addEventListener('pointerdown', (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.closest('.dir-arrow-btn')) {
        return;
      }
      this.stopCameraAnimation();

      if (e.pointerType === 'touch') {
        this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.activeTouches.size >= 2) {
          const pinch = getPinchState();
          this.lastPinchDist = pinch?.dist ?? null;
          this.lastPinchMid = pinch?.mid ?? null;
          this.hasDragged = true;
          this.isPointerDown = false;
          this.activePointerId = null;
          this.stage.classList.add('is-dragging');
          return;
        }
      }

      this.isPointerDown = true;
      this.hasDragged = false;
      this.activePointerId = e.pointerId;
      this.pointerDownX = e.clientX;
      this.pointerDownY = e.clientY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.stage.classList.add('is-dragging');
    });

    window.addEventListener('pointermove', (e: PointerEvent) => {
      if (e.pointerType === 'touch' && this.activeTouches.has(e.pointerId)) {
        this.activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.activeTouches.size >= 2) {
          const pinch = getPinchState();
          if (pinch && this.lastPinchDist && this.lastPinchMid && this.lastPinchDist > 8) {
            this.hasDragged = true;
            const scaleFactor = pinch.dist / this.lastPinchDist;
            const nextZoom = Math.min(1.9, Math.max(0.14, this.zoom * scaleFactor));
            // 指の中点を中心にズーム＆パン
            const rect = this.stage.getBoundingClientRect();
            const midOffsetX = pinch.mid.x - (rect.left + rect.width / 2);
            const midOffsetY = pinch.mid.y - (rect.top + rect.height / 2);
            const prevWorldX = this.camX + midOffsetX / this.zoom;
            const prevWorldY = this.camY + midOffsetY / this.zoom;

            this.zoom = nextZoom;
            this.camX = prevWorldX - midOffsetX / this.zoom;
            this.camY = prevWorldY - midOffsetY / this.zoom;

            // 中点移動分のパン
            const panDx = pinch.mid.x - this.lastPinchMid.x;
            const panDy = pinch.mid.y - this.lastPinchMid.y;
            this.camX -= panDx / this.zoom;
            this.camY -= panDy / this.zoom;
            this.clampCamera();
            this.applyCameraImmediate();
          }
          this.lastPinchDist = pinch?.dist ?? null;
          this.lastPinchMid = pinch?.mid ?? null;
          return;
        }
      }

      if (!this.isPointerDown || e.pointerId !== this.activePointerId) return;
      if (Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) > 5) {
        this.hasDragged = true;
      }
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;

      this.camX -= dx / this.zoom;
      this.camY -= dy / this.zoom;
      this.clampCamera();
      this.applyCameraImmediate();
    });

    const endDrag = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        this.activeTouches.delete(e.pointerId);
        if (this.activeTouches.size < 2) {
          this.lastPinchDist = null;
          this.lastPinchMid = null;
        }
        if (this.activeTouches.size === 1) {
          const [remId, remPos] = [...this.activeTouches.entries()][0];
          this.isPointerDown = true;
          this.activePointerId = remId;
          this.lastPointerX = remPos.x;
          this.lastPointerY = remPos.y;
          return;
        }
      }

      if (!this.isPointerDown || e.pointerId !== this.activePointerId) return;
      this.isPointerDown = false;
      this.activePointerId = null;
      this.stage.classList.remove('is-dragging');
      window.setTimeout(() => {
        this.hasDragged = false;
      }, 0);
    };
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    this.stage.addEventListener(
      'wheel',
      (e: WheelEvent) => {
        e.preventDefault();
        this.stopCameraAnimation();
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        this.zoom = Math.min(1.9, Math.max(0.14, this.zoom * factor));
        this.applyCameraImmediate();
      },
      { passive: false },
    );

    window.addEventListener('resize', () => {
      if (this.viewMode === 'overview') {
        this.fitOverview(false);
      } else {
        this.applyCameraImmediate();
      }
    });
  }

  private clampCamera(): void {
    this.camX = Math.min(this.bounds.maxX + 180, Math.max(this.bounds.minX - 180, this.camX));
    this.camY = Math.min(this.bounds.maxY + 180, Math.max(this.bounds.minY - 180, this.camY));
  }

  private stopCameraAnimation(): void {
    if (this.camRafId !== null) {
      window.cancelAnimationFrame(this.camRafId);
      this.camRafId = null;
    }
  }

  private animateCameraTo(
    targetX: number,
    targetY: number,
    targetZoom: number,
    duration = 420,
  ): void {
    this.stopCameraAnimation();
    const startX = this.camX;
    const startY = this.camY;
    const startZoom = this.zoom;
    const startTime = performance.now();
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    const step = (now: number) => {
      const rawT = Math.min(1, (now - startTime) / duration);
      const t = easeOutCubic(rawT);
      this.camX = startX + (targetX - startX) * t;
      this.camY = startY + (targetY - startY) * t;
      this.zoom = startZoom + (targetZoom - startZoom) * t;
      this.applyCameraImmediate();
      if (rawT < 1) {
        this.camRafId = window.requestAnimationFrame(step);
      } else {
        this.camRafId = null;
      }
    };
    this.camRafId = window.requestAnimationFrame(step);
  }

  private applyCameraImmediate(): void {
    const rect = this.stage.getBoundingClientRect();
    const vw = rect.width || window.innerWidth;
    const vh = rect.height || window.innerHeight;
    this.plane.style.transform =
      `translate3d(${vw / 2}px, ${vh / 2}px, 0) scale(${this.zoom}) translate3d(${-this.camX}px, ${-this.camY}px, 0)`;
    this.syncScreenOverlays();
  }

  private setTrainDirection(dir: FacingDir): void {
    if (this.trainDir === dir) return;
    this.trainDir = dir;
    this.trainEl.innerHTML = createTrainSvg(dir);
  }

  private directionBetween(from: Point, to: Point): FacingDir {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    if (Math.abs(dy) > Math.abs(dx)) {
      return dy > 0 ? 'down' : 'up';
    }
    return dx < 0 ? 'left' : 'right';
  }

  private spawnPuff(wx: number, wy: number): void {
    const { sx, sy } = this.projectToScreen(wx, wy);
    const puff = document.createElement('div');
    puff.className = 'train-puff';
    puff.style.left = `${sx}px`;
    puff.style.top = `${sy - 12}px`;
    const dx = this.trainDir === 'right' ? -18 : this.trainDir === 'left' ? 18 : (Math.random() - 0.5) * 14;
    puff.style.setProperty('--puff-dx', `${dx}px`);
    this.fxOverlay.appendChild(puff);
    window.setTimeout(() => puff.remove(), 620);
  }

  public playStopEffect(nodeId: string): void {
    const node = this.graph.getNode(nodeId);
    if (!node) return;
    const pos = this.getPos(nodeId);
    const color =
      node.type === 'red'
        ? '#ff3d4f'
        : node.type === 'yellow'
          ? '#ffd21f'
          : node.type === 'card'
            ? '#9b4dff'
            : node.type === 'property'
              ? '#ff9d00'
              : '#2494ff';

    const ring = createSvgElement('rect', {
      x: pos.x - 24,
      y: pos.y - 20,
      width: 48,
      height: 40,
      rx: 8,
      stroke: color,
      class: 'stop-ripple',
    });
    this.fxSvgLayer.appendChild(ring);
    window.setTimeout(() => ring.remove(), 680);

    const { sx, sy } = this.projectToScreen(pos.x, pos.y);
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8;
      const dot = document.createElement('div');
      dot.className = 'spark-dot';
      dot.style.left = `${sx}px`;
      dot.style.top = `${sy}px`;
      dot.style.background = i % 2 === 0 ? color : '#ffffff';
      dot.style.setProperty('--sx', `${Math.cos(angle) * 34}px`);
      dot.style.setProperty('--sy', `${Math.sin(angle) * 34}px`);
      this.fxOverlay.appendChild(dot);
      window.setTimeout(() => dot.remove(), 560);
    }
  }

  public animateTrainMove(
    fromNodeId: string,
    toNodeId: string,
    onComplete?: () => void,
  ): void {
    const from = this.getPos(fromNodeId);
    const to = this.getPos(toNodeId);

    if (this.moveRafId !== null) window.cancelAnimationFrame(this.moveRafId);
    if (this.brakeTimer !== null) window.clearTimeout(this.brakeTimer);

    this.setTrainDirection(this.directionBetween(from, to));

    const startPos = { ...this.trainPos };
    const duration = 300;
    const startTime = performance.now();
    let puffCount = 0;

    this.isMoving = true;
    this.trainEl.classList.remove('is-idle', 'is-braking');
    this.trainEl.classList.add('is-moving');

    const easeInOut = (t: number) =>
      t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    const tick = (now: number) => {
      const rawT = Math.min(1, (now - startTime) / duration);
      const t = easeInOut(rawT);
      this.trainPos.x = startPos.x + (to.x - startPos.x) * t;
      this.trainPos.y = startPos.y + (to.y - startPos.y) * t;
      this.syncScreenOverlays();

      const expected = Math.floor(rawT * 3);
      if (expected > puffCount && rawT < 0.9) {
        puffCount = expected;
        this.spawnPuff(this.trainPos.x, this.trainPos.y);
      }

      if (rawT < 1) {
        this.moveRafId = window.requestAnimationFrame(tick);
      } else {
        this.moveRafId = null;
        this.isMoving = false;
        this.trainPos = { ...to };
        this.syncScreenOverlays();

        this.trainEl.classList.remove('is-moving');
        this.trainEl.classList.add('is-braking');
        this.playStopEffect(toNodeId);

        this.brakeTimer = window.setTimeout(() => {
          this.trainEl.classList.remove('is-braking');
          this.trainEl.classList.add('is-idle');
        }, 220);
        onComplete?.();
      }
    };
    this.moveRafId = window.requestAnimationFrame(tick);
  }

  public getViewMode(): ViewMode {
    return this.viewMode;
  }

  public setViewMode(mode: ViewMode, focusNodeId?: string): void {
    this.viewMode = mode;
    if (mode === 'overview') {
      this.fitOverview(true);
    } else {
      const pos = focusNodeId ? this.getPos(focusNodeId) : { x: 800, y: 680 };
      this.animateCameraTo(pos.x, pos.y, 0.98);
    }
  }

  public focusOnNode(nodeId: string, zoom?: number, animate = true): void {
    const pos = this.getPos(nodeId);
    const targetZoom = zoom !== undefined ? zoom : this.zoom;
    const clampedX = Math.min(this.bounds.maxX + 180, Math.max(this.bounds.minX - 180, pos.x));
    const clampedY = Math.min(this.bounds.maxY + 180, Math.max(this.bounds.minY - 180, pos.y));
    if (animate) {
      this.animateCameraTo(clampedX, clampedY, targetZoom, 320);
    } else {
      this.stopCameraAnimation();
      this.camX = clampedX;
      this.camY = clampedY;
      this.zoom = targetZoom;
      this.applyCameraImmediate();
    }
  }

  private fitOverview(animate: boolean): void {
    const rect = this.stage.getBoundingClientRect();
    const vw = rect.width || window.innerWidth;
    const vh = rect.height || window.innerHeight;
    const bw = this.bounds.maxX - this.bounds.minX;
    const bh = this.bounds.maxY - this.bounds.minY;
    const topSafe = 115;
    const bottomSafe = 165;
    const availH = Math.max(220, vh - topSafe - bottomSafe);
    const availW = Math.max(260, vw - 80);
    const targetZoom = Math.min(availW / bw, availH / bh, 0.9);
    const cx = (this.bounds.minX + this.bounds.maxX) / 2;
    // 上部HUDと下部バーの間の空きスペース中央に全体マップを収める
    const verticalBiasPx = (bottomSafe - topSafe) / 2;
    const cy = (this.bounds.minY + this.bounds.maxY) / 2 + verticalBiasPx / targetZoom;
    if (animate) {
      this.animateCameraTo(cx, cy, targetZoom, 420);
    } else {
      this.stopCameraAnimation();
      this.camX = cx;
      this.camY = cy;
      this.zoom = targetZoom;
      this.applyCameraImmediate();
    }
  }

  public render(state: MapRenderState): void {
    this.goalNodeId = state.goalNodeId;
    this.currentMovableIds = new Set(state.movableNodeIds);
    this.currentBackNodeId = state.backNodeId ?? null;
    const reachableSet = new Set(state.reachableNodeIds);
    const currentPos = this.getPos(state.currentNodeId);

    for (const [id, group] of this.nodeGroups.entries()) {
      const isGoal = id === state.goalNodeId;
      const isMovable =
        this.currentMovableIds.has(id) || this.currentBackNodeId === id;
      const isReachable = state.highlightReachable && reachableSet.has(id);
      const isDimmed =
        state.highlightReachable &&
        !isReachable &&
        id !== state.currentNodeId &&
        !isGoal &&
        !isMovable;

      group.classList.toggle('is-goal', isGoal);
      group.classList.toggle('is-movable', isMovable);
      group.classList.toggle('is-reachable', isReachable);
      group.classList.toggle('is-dimmed', isDimmed);

      const stBox = this.stationBoxes.get(id);
      if (stBox) {
        stBox.innerHTML = createStationHouseSvg(isGoal);
      }

      const labelItem = this.labelNodes.get(id);
      if (labelItem) {
        labelItem.classList.toggle('is-goal', isGoal);
        labelItem.classList.toggle('is-highlighted', isReachable || isMovable);
      }
    }

    if (!this.isMoving) {
      this.trainPos = { ...currentPos };
    }

    // 他プレイヤーのミニマーカーを再構築（最大8人対応）
    this.otherPlayerMarkers = state.otherPlayers ?? [];
    this.otherPlayersLayer.innerHTML = '';
    this.otherPlayerItems.clear();
    const groupedOffset = new Map<string, number>();
    for (const marker of this.otherPlayerMarkers) {
      const count = groupedOffset.get(marker.nodeId) ?? 0;
      groupedOffset.set(marker.nodeId, count + 1);
      const wrap = document.createElement('div');
      wrap.className = 'screen-item other-player-item';
      const ox = ((count % 3) - 1) * 20;
      const oy = -28 - Math.floor(count / 3) * 20;
      wrap.innerHTML = `<span class="other-player-pin" style="background:${marker.color};left:${ox}px;top:${oy}px;">${marker.label}</span>`;
      this.otherPlayersLayer.appendChild(wrap);
      this.otherPlayerItems.set(marker.id, wrap);
    }

    // 進行方向を向くピンク立体矢印
    this.arrowLayer.innerHTML = '';
    this.arrowItems.clear();
    for (const nextId of state.movableNodeIds) {
      const nextNode = this.graph.getNode(nextId);
      if (!nextNode) continue;
      const nextPos = this.getPos(nextId);
      const angleDeg =
        (Math.atan2(nextPos.y - currentPos.y, nextPos.x - currentPos.x) * 180) /
        Math.PI;

      const wrap = document.createElement('div');
      wrap.className = 'screen-item arrow-item';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dir-arrow-btn';
      btn.title = `${nextNode.name} へ進む`;
      btn.setAttribute('aria-label', `${nextNode.name} へ進む`);
      btn.innerHTML = `
        <span class="dir-arrow-bob" style="--ang: ${angleDeg}deg;">
          ${createDirectionalArrowSvg(angleDeg)}
        </span>
      `;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onSelectMoveNode(nextId);
      });

      wrap.appendChild(btn);
      this.arrowLayer.appendChild(wrap);
      this.arrowItems.set(nextId, wrap);
    }

    // 引き返し（もどる）矢印（歩数を消費せず1マス戻る）
    if (
      this.currentBackNodeId &&
      !this.currentMovableIds.has(this.currentBackNodeId)
    ) {
      const backId = this.currentBackNodeId;
      const backNode = this.graph.getNode(backId);
      if (backNode) {
        const backPos = this.getPos(backId);
        const angleDeg =
          (Math.atan2(backPos.y - currentPos.y, backPos.x - currentPos.x) *
            180) /
          Math.PI;

        const wrap = document.createElement('div');
        wrap.className = 'screen-item arrow-item arrow-item--back';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dir-arrow-btn dir-arrow-btn--back';
        btn.title = `${backNode.name} へもどる（歩数は減りません）`;
        btn.setAttribute('aria-label', `${backNode.name} へもどる（歩数は減りません）`);
        btn.innerHTML = `
          <span class="dir-arrow-bob" style="--ang: ${angleDeg}deg;">
            ${createDirectionalArrowSvg(angleDeg, true)}
          </span>
          <span class="dir-arrow-back-tag">もどる</span>
        `;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.callbacks.onSelectBackNode?.();
        });

        wrap.appendChild(btn);
        this.arrowLayer.appendChild(wrap);
        this.arrowItems.set(backId, wrap);
      }
    }

    this.syncScreenOverlays();
  }
}
