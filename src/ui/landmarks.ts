/**
 * 福岡県12物件駅のオリジナル・ミニチュアSVGアイコンと地形デコレーション定義
 */

/** 駅IDごとのミニチュア名所・駅舎SVG */
export function getStationLandmarkSvg(nodeId: string): string {
  switch (nodeId) {
    case 'fk_mojiko': // 門司港：赤レンガ時計塔
      return `
        <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
          <ellipse cx="32" cy="57" rx="22" ry="5" fill="rgba(20,40,60,0.28)" />
          <rect x="14" y="34" width="36" height="22" rx="3" fill="#c95a42" stroke="#3a1c15" stroke-width="2.5" />
          <rect x="22" y="16" width="20" height="40" rx="2" fill="#e06e4d" stroke="#3a1c15" stroke-width="2.5" />
          <polygon points="18,18 32,4 46,18" fill="#2d6b6e" stroke="#18383a" stroke-width="2.5" stroke-linejoin="round" />
          <circle cx="32" cy="27" r="6.5" fill="#fffdf2" stroke="#3a1c15" stroke-width="2" />
          <path d="M32 23 v4.5 l3 2" fill="none" stroke="#3a1c15" stroke-width="2" stroke-linecap="round" />
          <rect x="17" y="40" width="5" height="8" rx="1" fill="#ffe9a6" />
          <rect x="42" y="40" width="5" height="8" rx="1" fill="#ffe9a6" />
          <rect x="28" y="45" width="8" height="11" rx="4" fill="#6b3424" />
        </svg>
      `;

    case 'fk_kokura': // 小倉：お城の天守閣
      return `
        <svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true">
          <ellipse cx="32" cy="57" rx="23" ry="5" fill="rgba(20,40,60,0.28)" />
          <polygon points="13,56 17,43 47,43 51,56" fill="#9ea8b8" stroke="#2c3545" stroke-width="2.4" stroke-linejoin="round" />
          <rect x="19" y="33" width="26" height="11" fill="#ffffff" stroke="#2c3545" stroke-width="2.2" />
          <path d="M10 34 Q32 28 54 34 L48 27 H16 Z" fill="#2f4159" stroke="#182230" stroke-width="2.2" stroke-linejoin="round" />
          <rect x="22" y="21" width="20" height="9" fill="#ffffff" stroke="#2c3545" stroke-width="2.2" />
          <path d="M14 22 Q32 16 50 22 L43 15 H21 Z" fill="#2f4159" stroke="#182230" stroke-width="2.2" stroke-linejoin="round" />
          <rect x="25" y="10" width="14" height="7" fill="#ffffff" stroke="#2c3545" stroke-width="2" />
          <path d="M20 11 Q32 2 44 11 Z" fill="#2f4159" stroke="#182230" stroke-width="2.2" stroke-linejoin="round" />
          <circle cx="23" cy="6" r="2" fill="#ffd23f" />
          <circle cx="41" cy="6" r="2" fill="#ffd23f" />
        </svg>
      `;

    case 'fk_yahata': // 八幡：レンガ工場と煙突
      return `
        <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
          <ellipse cx="32" cy="57" rx="24" ry="5" fill="rgba(20,40,60,0.28)" />
          <circle cx="47" cy="10" r="4.5" fill="rgba(255,255,255,0.9)" />
          <circle cx="53" cy="7" r="3.5" fill="rgba(255,255,255,0.78)" />
          <rect x="41" y="15" width="9" height="40" rx="1.5" fill="#9a4a3a" stroke="#2c1d1a" stroke-width="2.3" />
          <rect x="40" y="19" width="11" height="4" fill="#ffe5d9" />
          <polygon points="10,55 10,33 23,25 23,33 36,25 36,33 44,33 44,55" fill="#d97f59" stroke="#2f1f18" stroke-width="2.4" stroke-linejoin="round" />
          <rect x="15" y="40" width="7" height="7" rx="1" fill="#ffe98a" stroke="#2f1f18" stroke-width="1.6" />
          <rect x="27" y="40" width="7" height="7" rx="1" fill="#ffe98a" stroke="#2f1f18" stroke-width="1.6" />
        </svg>
      `;

    case 'fk_yukuhashi': // 行橋：海の鳥居とアーチ橋
      return `
        <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
          <ellipse cx="32" cy="57" rx="23" ry="5" fill="rgba(20,40,60,0.28)" />
          <path d="M12 52 Q32 32 52 52" fill="none" stroke="#3aa8ff" stroke-width="8" stroke-linecap="round" />
          <path d="M12 52 Q32 32 52 52" fill="none" stroke="#ffffff" stroke-width="3" stroke-dasharray="5 4" stroke-linecap="round" />
          <rect x="19" y="18" width="5.5" height="29" rx="1.5" fill="#ef3b4c" stroke="#5b1019" stroke-width="1.8" />
          <rect x="39.5" y="18" width="5.5" height="29" rx="1.5" fill="#ef3b4c" stroke="#5b1019" stroke-width="1.8" />
          <path d="M10 17 Q32 10 54 17 L52 22 Q32 16 12 22 Z" fill="#ef3b4c" stroke="#5b1019" stroke-width="2" stroke-linejoin="round" />
          <rect x="16" y="25" width="32" height="4.5" rx="1" fill="#ff6675" stroke="#5b1019" stroke-width="1.6" />
        </svg>
      `;

    case 'fk_iizuka': // 飯塚：緑のボタ山風＆やぐら
      return `
        <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
          <ellipse cx="32" cy="57" rx="24" ry="5" fill="rgba(20,40,60,0.28)" />
          <path d="M8 55 L28 19 L50 55 Z" fill="#519d56" stroke="#1e4925" stroke-width="2.4" stroke-linejoin="round" />
          <path d="M28 19 L40 55 L56 55 L42 30 Z" fill="#3a7f45" stroke="#1e4925" stroke-width="2.2" stroke-linejoin="round" />
          <line x1="28" y1="22" x2="21" y2="54" stroke="#2d3748" stroke-width="2.6" />
          <line x1="28" y1="22" x2="35" y2="54" stroke="#2d3748" stroke-width="2.6" />
          <circle cx="28" cy="20" r="6" fill="#ffd23f" stroke="#5e3a00" stroke-width="2" />
          <circle cx="28" cy="20" r="2.5" fill="#5e3a00" />
        </svg>
      `;

    case 'fk_hakata': // 博多：大きな都会の駅ビル＋提灯
      return `
        <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true">
          <ellipse cx="32" cy="58" rx="26" ry="5.5" fill="rgba(20,40,60,0.32)" />
          <!-- 左右ビル -->
          <rect x="9" y="24" width="17" height="32" rx="2" fill="#4f9eff" stroke="#19325c" stroke-width="2.4" />
          <rect x="38" y="20" width="17" height="36" rx="2" fill="#ffcf40" stroke="#5a3900" stroke-width="2.4" />
          <!-- 中央タワー -->
          <rect x="20" y="9" width="24" height="47" rx="3" fill="#ffffff" stroke="#19325c" stroke-width="2.6" />
          <rect x="20" y="9" width="24" height="9" rx="2" fill="#ff4d6d" stroke="#19325c" stroke-width="2.4" />
          <!-- 窓 -->
          <rect x="24" y="23" width="6" height="6" rx="1" fill="#7bd8ff" />
          <rect x="34" y="23" width="6" height="6" rx="1" fill="#7bd8ff" />
          <rect x="24" y="33" width="6" height="6" rx="1" fill="#7bd8ff" />
          <rect x="34" y="33" width="6" height="6" rx="1" fill="#7bd8ff" />
          <rect x="13" y="30" width="4" height="5" fill="#e8f7ff" />
          <rect x="44" y="27" width="5" height="5" fill="#fff7d6" />
          <rect x="44" y="36" width="5" height="5" fill="#fff7d6" />
          <!-- アーチ駅入口 -->
          <path d="M24 56 V47 A8 8 0 0 1 40 47 V56 Z" fill="#2c3e5e" stroke="#19325c" stroke-width="2" />
          <!-- 赤い提灯 -->
          <circle cx="13" cy="49" r="5" fill="#ff3e5e" stroke="#5e0d1a" stroke-width="1.8" />
        </svg>
      `;

    case 'fk_itoshima': // 糸島：白い鳥居＆夫婦岩
      return `
        <svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true">
          <ellipse cx="32" cy="57" rx="24" ry="5" fill="rgba(16,60,96,0.28)" />
          <path d="M8 53 Q20 48 32 53 T56 53" fill="none" stroke="#45c4ff" stroke-width="6" stroke-linecap="round" />
          <polygon points="10,52 19,30 29,52" fill="#8b7d72" stroke="#362e29" stroke-width="2.2" stroke-linejoin="round" />
          <polygon points="36,52 46,24 56,52" fill="#a09286" stroke="#362e29" stroke-width="2.2" stroke-linejoin="round" />
          <path d="M24 41 Q33 35 42 39" fill="none" stroke="#ffd23f" stroke-width="3.2" stroke-linecap="round" />
          <!-- 白い鳥居 -->
          <rect x="25" y="17" width="3.5" height="22" fill="#ffffff" stroke="#2c3e5e" stroke-width="1.6" />
          <rect x="35.5" y="17" width="3.5" height="22" fill="#ffffff" stroke="#2c3e5e" stroke-width="1.6" />
          <path d="M18 17 Q32 13 46 17" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" />
          <path d="M18 17 Q32 13 46 17" fill="none" stroke="#2c3e5e" stroke-width="1.6" stroke-linecap="round" />
        </svg>
      `;

    case 'fk_dazaifu': // 太宰府：朱塗り本殿＆梅の花
      return `
        <svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true">
          <ellipse cx="32" cy="57" rx="24" ry="5" fill="rgba(20,40,60,0.28)" />
          <rect x="15" y="34" width="34" height="22" rx="2" fill="#ff5447" stroke="#5b1510" stroke-width="2.4" />
          <path d="M6 35 Q32 16 58 35 L52 38 Q32 26 12 38 Z" fill="#4a3731" stroke="#221714" stroke-width="2.4" stroke-linejoin="round" />
          <rect x="25" y="42" width="14" height="14" fill="#ffe6a8" stroke="#5b1510" stroke-width="2" />
          <!-- 梅の花 -->
          <g transform="translate(50,18)">
            <circle cx="0" cy="-5" r="4" fill="#ff9ac4" />
            <circle cx="4.8" cy="-1.5" r="4" fill="#ff9ac4" />
            <circle cx="3" cy="4.2" r="4" fill="#ff9ac4" />
            <circle cx="-3" cy="4.2" r="4" fill="#ff9ac4" />
            <circle cx="-4.8" cy="-1.5" r="4" fill="#ff9ac4" />
            <circle cx="0" cy="0" r="3" fill="#ffe047" />
          </g>
        </svg>
      `;

    case 'fk_kurume': // 久留米：湯気立つ名物どんぶり
      return `
        <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
          <ellipse cx="32" cy="57" rx="22" ry="5" fill="rgba(20,40,60,0.28)" />
          <path d="M22 18 q-3 -5 0 -10" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.9" />
          <path d="M32 16 q-3 -5 0 -10" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.9" />
          <path d="M42 18 q-3 -5 0 -10" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.9" />
          <path d="M10 30 H54 C54 47, 45 55, 32 55 C19 55, 10 47, 10 30 Z" fill="#ff4757" stroke="#4f0f15" stroke-width="2.6" />
          <ellipse cx="32" cy="30" rx="22" ry="8" fill="#fff7d6" stroke="#4f0f15" stroke-width="2.4" />
          <ellipse cx="32" cy="30" rx="16" ry="5" fill="#ffd166" />
          <circle cx="24" cy="29" r="3" fill="#2ec4b6" />
          <circle cx="38" cy="28" r="4.2" fill="#e76f51" stroke="#fff" stroke-width="1" />
        </svg>
      `;

    case 'fk_yanagawa': // 柳川：川下りどんこ舟＆柳
      return `
        <svg viewBox="0 0 64 64" width="46" height="46" aria-hidden="true">
          <ellipse cx="32" cy="56" rx="25" ry="6" fill="rgba(18,120,196,0.34)" />
          <path d="M10 48 Q32 42 54 48" fill="none" stroke="#53c7ff" stroke-width="6" stroke-linecap="round" />
          <!-- 舟 -->
          <path d="M11 40 Q32 48 53 40 L48 50 Q32 55 16 50 Z" fill="#a86434" stroke="#3c220f" stroke-width="2.3" stroke-linejoin="round" />
          <!-- 傘 -->
          <polygon points="24,33 32,22 40,33" fill="#ffe066" stroke="#664500" stroke-width="2" />
          <circle cx="32" cy="36" r="4" fill="#ff6b6b" />
          <!-- 柳 -->
          <path d="M12 10 Q18 22 14 36" fill="none" stroke="#2d9e49" stroke-width="3" stroke-linecap="round" />
          <path d="M19 8 Q23 20 20 34" fill="none" stroke="#52c762" stroke-width="3" stroke-linecap="round" />
          <path d="M51 9 Q47 22 50 35" fill="none" stroke="#2d9e49" stroke-width="3" stroke-linecap="round" />
        </svg>
      `;

    case 'fk_yame': // 八女：茶畑の丘＆お茶の湯呑み
      return `
        <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
          <ellipse cx="32" cy="57" rx="24" ry="5" fill="rgba(20,40,60,0.28)" />
          <path d="M8 54 Q24 22 42 54 Z" fill="#32a852" stroke="#184e26" stroke-width="2.2" />
          <path d="M24 54 Q42 18 56 54 Z" fill="#5fd166" stroke="#184e26" stroke-width="2.2" />
          <path d="M17 44 Q26 40 33 44" fill="none" stroke="#a6f2a6" stroke-width="2.4" stroke-linecap="round" />
          <path d="M31 40 Q42 36 49 40" fill="none" stroke="#c3ffc3" stroke-width="2.4" stroke-linecap="round" />
          <!-- 急須・湯呑み -->
          <rect x="23" y="34" width="18" height="20" rx="4" fill="#fffdf2" stroke="#1c4a2b" stroke-width="2.3" />
          <ellipse cx="32" cy="36" rx="7" ry="2.8" fill="#5ec956" />
        </svg>
      `;

    case 'fk_omuta': // 大牟田：赤レンガ遺構
      return `
        <svg viewBox="0 0 64 64" width="44" height="44" aria-hidden="true">
          <ellipse cx="32" cy="57" rx="23" ry="5" fill="rgba(20,40,60,0.28)" />
          <rect x="13" y="22" width="38" height="33" rx="3" fill="#b84a39" stroke="#3c150f" stroke-width="2.5" />
          <rect x="13" y="22" width="38" height="7" fill="#d66350" stroke="#3c150f" stroke-width="2.2" />
          <path d="M24 55 V40 A8 8 0 0 1 40 40 V55 Z" fill="#2d3748" stroke="#3c150f" stroke-width="2" />
          <rect x="18" y="33" width="6" height="6" rx="1" fill="#ffe599" />
          <rect x="40" y="33" width="6" height="6" rx="1" fill="#ffe599" />
          <rect x="41" y="10" width="8" height="14" fill="#8f3628" stroke="#3c150f" stroke-width="2.2" />
        </svg>
      `;

    default:
      return '';
  }
}

/** カード売り場のミニチュアお店アイコン */
export function getCardShopSvg(): string {
  return `
    <svg viewBox="0 0 56 56" width="34" height="34" aria-hidden="true">
      <ellipse cx="28" cy="50" rx="19" ry="4.5" fill="rgba(40,18,75,0.28)" />
      <rect x="10" y="26" width="36" height="22" rx="3" fill="#f7eeff" stroke="#3b1273" stroke-width="2.4" />
      <path d="M6 27 L12 14 H44 L50 27 Z" fill="#9b59ff" stroke="#3b1273" stroke-width="2.4" stroke-linejoin="round" />
      <rect x="18" y="32" width="20" height="16" rx="2" fill="#ffe066" stroke="#3b1273" stroke-width="2" />
      <text x="28" y="44" text-anchor="middle" font-size="11" font-weight="900" fill="#52269e">札</text>
      <circle cx="15" cy="22" r="2.8" fill="#ffe066" />
      <circle cx="28" cy="22" r="2.8" fill="#ffffff" />
      <circle cx="41" cy="22" r="2.8" fill="#ffe066" />
    </svg>
  `;
}

/** 福岡の地形に散りばめる立体的な山・森・船・雲 */
export const SCENIC_MOUNTAINS = [
  // 英彦山・添田方面
  { x: 1470, y: 530, s: 1.15, snow: false },
  { x: 1385, y: 525, s: 0.9, snow: false },
  { x: 1555, y: 495, s: 0.85, snow: false },
  // 脊振山系（福岡〜佐賀境界側）
  { x: 760, y: 590, s: 1.05, snow: false },
  { x: 825, y: 620, s: 0.78, snow: false },
  // 三郡・宝満山系（太宰府・飯塚の間）
  { x: 1090, y: 585, s: 1.0, snow: false },
  { x: 1145, y: 625, s: 0.82, snow: false },
  // 耳納連山（久留米・八女の東）
  { x: 1135, y: 805, s: 1.05, snow: false },
  { x: 1215, y: 825, s: 0.88, snow: false },
  { x: 1265, y: 920, s: 0.84, snow: false },
  // 八女奥地
  { x: 1245, y: 1045, s: 0.9, snow: false },
  // 北九州・平尾台イメージ
  { x: 1405, y: 380, s: 0.85, snow: false },
];

export const SCENIC_TREES = [
  { x: 1355, y: 465, s: 1.0 },
  { x: 1435, y: 460, s: 0.85 },
  { x: 1510, y: 445, s: 0.9 },
  { x: 1045, y: 670, s: 0.95 },
  { x: 1085, y: 725, s: 1.05 },
  { x: 1165, y: 735, s: 0.85 },
  { x: 1035, y: 770, s: 0.8 },
  { x: 825, y: 705, s: 0.9 },
  { x: 865, y: 745, s: 0.82 },
  { x: 750, y: 530, s: 0.85 },
  { x: 1295, y: 670, s: 0.92 },
  { x: 1190, y: 1090, s: 0.95 },
  { x: 840, y: 1125, s: 0.8 },
  { x: 655, y: 390, s: 0.78 },
];

export const SCENIC_BOATS = [
  { x: 650, y: 245, dir: 1 },
  { x: 1060, y: 145, dir: -1 },
  { x: 1795, y: 270, dir: -1 },
  { x: 615, y: 1035, dir: 1 },
];

export const SCENIC_CLOUDS = [
  { x: 470, y: 210, s: 1.1, dur: 38 },
  { x: 1020, y: 85, s: 0.9, dur: 44 },
  { x: 1720, y: 185, s: 1.05, dur: 40 },
  { x: 560, y: 740, s: 0.95, dur: 46 },
  { x: 1520, y: 790, s: 1.15, dur: 42 },
  { x: 1380, y: 1150, s: 0.9, dur: 50 },
];
