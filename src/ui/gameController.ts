import type { MapNode } from '../types';
import type { MapGraph } from '../engine/graph';
import gameConfigJson from '../data/game_config.json';
import tileEventsJson from '../data/tile_events.json';
import propertiesJson from '../data/properties.json';
import cardsJson from '../data/cards.json';
import playersJson from '../data/players.json';
import {
  advanceMonth,
  calcGoalBonus,
  calcSettlementSummary,
  formatMoney,
  getSeason,
  getSeasonLabel,
  type GameConfig,
} from '../engine/gameRules';
import {
  resolveMoneyTileEvent,
  type TileEventResult,
  type TileEventsConfig,
} from '../engine/tileEvents';
import {
  calcAnnualPropertyIncome,
  calcPropertyAssetValue,
  calcPropertyIncome,
  getCategoryLabel,
  getStationProperties,
  type PropertiesData,
} from '../engine/properties';
import {
  drawRandomCard,
  getCardById,
  getCardCategoryLabel,
  type CardDefinition,
  type CardsData,
} from '../engine/cards';
import {
  CONTROL_OPTIONS,
  chooseCpuCardIndex,
  chooseCpuNextStep,
  chooseCpuPropertiesToBuy,
  chooseCpuShopCardId,
  getControlShortLabel,
  isCpuControl,
  type PlayerControlType,
} from '../engine/cpuAi';
import { MapView } from './mapView';
import { sound } from './sound';

const START_NODE_ID = 'fk_hakata';
const GAME_CONFIG = gameConfigJson as GameConfig;
const TILE_EVENTS_CONFIG = tileEventsJson as TileEventsConfig;
const ALL_PROPERTIES = (propertiesJson as PropertiesData).properties;
const CARDS_DATA = cardsJson as CardsData;
const ALL_CARDS = CARDS_DATA.cards;
const MAX_HAND_SIZE = CARDS_DATA.maxHandSize;

interface PlayerSlot {
  id: string;
  label: string;
  name: string;
  color: string;
}

interface PlayersConfig {
  maxPlayers: number;
  slots: PlayerSlot[];
}

interface ActivePlayer extends PlayerSlot {
  control: PlayerControlType;
  currentNodeId: string;
  money: number;
  ownedPropertyIds: Set<string>;
  handCardIds: string[];
  nextDiceBonus: number;
  arrivalCount: number;
  turnHistory: string[];
}

interface SetupPlayerDraft {
  name: string;
  control: PlayerControlType;
}

const PLAYERS_CONFIG = playersJson as PlayersConfig;

const CONFETTI_COLORS = [
  '#ff258d',
  '#ffd21f',
  '#249aff',
  '#00d69b',
  '#9b59ff',
  '#ff6b35',
];

/** 3Dサイコロの各出目を正面に向ける回転角 */
const DICE_FACE_ROTATION: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: -90 },
  3: { x: -90, y: 0 },
  4: { x: 90, y: 0 },
  5: { x: 0, y: 90 },
  6: { x: 0, y: 180 },
};

/** 3Dサイコロの1面分の目（pip）HTMLを生成 */
function createDiceFaceHtml(value: number): string {
  const layouts: Record<number, number[]> = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  };
  const active = new Set(layouts[value] ?? []);
  let cells = '';
  for (let i = 0; i < 9; i++) {
    if (active.has(i)) {
      const pipClass = value === 1 ? 'pip pip--red' : 'pip';
      cells += `<span class="${pipClass}"></span>`;
    } else {
      cells += '<span></span>';
    }
  }
  return `<div class="dice-face dice-face--${value}">${cells}</div>`;
}

/** 1〜8人プレイの進行状態・演出・UIを管理するコントローラー */
export class GameController {
  private readonly graph: MapGraph;
  private readonly mapView: MapView;
  private readonly root: HTMLElement;

  // ゲーム状態
  private readonly startNodeId: string;
  private players: ActivePlayer[] = [];
  private activePlayerIndex = 0;
  private selectedPlayerCount = 2;
  private setupDrafts: SetupPlayerDraft[] = PLAYERS_CONFIG.slots.map(
    (slot, idx) => ({
      name: slot.name,
      control: idx === 0 ? 'human' : 'cpu_intermediate',
    }),
  );
  private cpuTimerId: number | null = null;
  private isSetupOpen = true;
  private goalNodeId: string;
  private stepsLeft = 0;
  private lastDiceRoll: number | null = null;
  private isRolling = false;
  private isTrainAnimating = false;
  private isGoalCelebrationOpen = false;
  private isSettlementOpen = false;
  private isTileEventOpen = false;
  private isPropertyModalOpen = false;
  private isCardGainModalOpen = false;
  private isCardHandOpen = false;
  private isCardShopOpen = false;
  private propertyModalStationId: string | null = null;
  private highlightReachable = false;
  private facingLeft = false;
  private year = GAME_CONFIG.startYear;
  private month = GAME_CONFIG.startMonth;
  private pendingYearAfterSettlement: number | null = null;
  private pendingMonthAfterSettlement: number | null = null;
  private diceBaseSpin = { x: 0, y: 0 };

  private get activePlayer(): ActivePlayer {
    return this.players[this.activePlayerIndex];
  }

  private get currentNodeId(): string {
    return this.activePlayer.currentNodeId;
  }
  private set currentNodeId(val: string) {
    this.activePlayer.currentNodeId = val;
  }

  private get money(): number {
    return this.activePlayer.money;
  }
  private set money(val: number) {
    this.activePlayer.money = val;
  }

  private get ownedPropertyIds(): Set<string> {
    return this.activePlayer.ownedPropertyIds;
  }

  private get handCardIds(): string[] {
    return this.activePlayer.handCardIds;
  }

  private get nextDiceBonus(): number {
    return this.activePlayer.nextDiceBonus;
  }
  private set nextDiceBonus(val: number) {
    this.activePlayer.nextDiceBonus = val;
  }

  private get arrivalCount(): number {
    return this.activePlayer.arrivalCount;
  }
  private set arrivalCount(val: number) {
    this.activePlayer.arrivalCount = val;
  }

  private get turnHistory(): string[] {
    return this.activePlayer.turnHistory;
  }
  private set turnHistory(val: string[]) {
    this.activePlayer.turnHistory = val;
  }

  // UI要素
  private shellEl!: HTMLDivElement;
  private stepsPanel!: HTMLDivElement;
  private stepsNum!: HTMLSpanElement;
  private stepsHint!: HTMLDivElement;
  private goalStationEl!: HTMLSpanElement;
  private goalDistanceEl!: HTMLElement;
  private currentStationEl!: HTMLDivElement;
  private arrivalBadgeEl!: HTMLSpanElement;
  private dateBadgeEl!: HTMLSpanElement;
  private seasonBadgeEl!: HTMLSpanElement;
  private moneyBadgeEl!: HTMLSpanElement;
  private playerBadgeEl!: HTMLSpanElement;
  private setupBackdrop!: HTMLDivElement;
  private setupCountGridEl!: HTMLDivElement;
  private setupPlayerListEl!: HTMLDivElement;
  private setupStartBtn!: HTMLButtonElement;
  private soundBtn!: HTMLButtonElement;
  private diceBtn!: HTMLButtonElement;
  private backBtn!: HTMLButtonElement;
  private checkBtn!: HTMLButtonElement;
  private cardBtn!: HTMLButtonElement;
  private viewBtn!: HTMLButtonElement;
  private reachToastEl!: HTMLDivElement;
  private diceStageEl!: HTMLDivElement;
  private diceCubeEl!: HTMLDivElement;
  private diceBadgeEl!: HTMLDivElement;
  private modalBackdrop!: HTMLDivElement;
  private modalTitleEl!: HTMLHeadingElement;
  private modalDescEl!: HTMLParagraphElement;
  private modalNextBtn!: HTMLButtonElement;
  private settlementBackdrop!: HTMLDivElement;
  private settlementTitleEl!: HTMLHeadingElement;
  private settlementBodyEl!: HTMLDivElement;
  private settlementNextBtn!: HTMLButtonElement;
  private tileEventBackdrop!: HTMLDivElement;
  private tileEventCardEl!: HTMLDivElement;
  private tileEventRibbonEl!: HTMLSpanElement;
  private tileEventAmountEl!: HTMLDivElement;
  private tileEventMsgEl!: HTMLParagraphElement;
  private tileEventOkBtn!: HTMLButtonElement;
  private moneyBadgeWrapEl!: HTMLDivElement;
  private propertyBackdrop!: HTMLDivElement;
  private propertyTitleEl!: HTMLHeadingElement;
  private propertyMoneyEl!: HTMLSpanElement;
  private propertyListEl!: HTMLDivElement;
  private propertyCloseBtn!: HTMLButtonElement;
  private cardGainBackdrop!: HTMLDivElement;
  private cardGainTitleEl!: HTMLHeadingElement;
  private cardGainCatEl!: HTMLSpanElement;
  private cardGainDescEl!: HTMLParagraphElement;
  private cardGainNoteEl!: HTMLDivElement;
  private cardGainOkBtn!: HTMLButtonElement;
  private cardHandBackdrop!: HTMLDivElement;
  private cardHandCountEl!: HTMLSpanElement;
  private cardHandListEl!: HTMLDivElement;
  private cardHandCloseBtn!: HTMLButtonElement;
  private cardShopBackdrop!: HTMLDivElement;
  private cardShopMoneyEl!: HTMLSpanElement;
  private cardShopListEl!: HTMLDivElement;
  private cardShopCloseBtn!: HTMLButtonElement;

  constructor(root: HTMLElement, graph: MapGraph) {
    this.root = root;
    this.graph = graph;

    this.startNodeId = this.graph.getNode(START_NODE_ID)
      ? START_NODE_ID
      : this.graph.getAllNodes()[0].id;
    this.initPlayers(1);
    this.goalNodeId = this.pickRandomGoal(this.startNodeId);

    const shell = this.buildLayout();
    this.shellEl = shell;
    this.root.innerHTML = '';
    this.root.appendChild(shell);

    const mapMount = shell.querySelector('.map-mount') as HTMLElement;
    this.mapView = new MapView(
      mapMount,
      this.graph,
      {
        onSelectMoveNode: (nextId) => this.handleMoveTo(nextId),
        onSelectBackNode: () => this.stepBack(),
      },
      this.startNodeId,
    );

    this.mapView.focusOnNode(this.startNodeId, 0.96, false);

    this.bindEvents();
    this.renderSetupButtons();
    this.syncUI();
  }

  private initPlayers(count: number): void {
    const safeCount = Math.max(1, Math.min(PLAYERS_CONFIG.maxPlayers, count));
    this.players = PLAYERS_CONFIG.slots.slice(0, safeCount).map((slot, idx) => {
      const draft = this.setupDrafts[idx];
      const customName = draft?.name.trim();
      return {
        ...slot,
        name: customName || slot.name,
        control: draft?.control ?? (idx === 0 ? 'human' : 'cpu_intermediate'),
        currentNodeId: this.startNodeId,
        money: GAME_CONFIG.initialMoney,
        ownedPropertyIds: new Set<string>(),
        handCardIds: [],
        nextDiceBonus: 0,
        arrivalCount: 0,
        turnHistory: [this.startNodeId],
      };
    });
    this.activePlayerIndex = 0;
  }

  private isActivePlayerCpu(): boolean {
    return isCpuControl(this.activePlayer.control);
  }

  private clearCpuTimer(): void {
    if (this.cpuTimerId !== null) {
      window.clearTimeout(this.cpuTimerId);
      this.cpuTimerId = null;
    }
  }

  private scheduleCpu(delayMs: number, fn: () => void): void {
    this.clearCpuTimer();
    this.cpuTimerId = window.setTimeout(() => {
      this.cpuTimerId = null;
      fn();
    }, delayMs);
  }

  private buildLayout(): HTMLDivElement {
    const shell = document.createElement('div');
    shell.className = 'game-shell';
    shell.innerHTML = `
      <div class="map-mount" style="width:100%;height:100%;"></div>

      <!-- 左上：タイトル・年月・所持金・音ボタン -->
      <div class="hud-top-left">
        <div class="title-badge">
          <span class="title-badge__name">九州・沖縄 鉄道すごろく</span>
          <span class="title-badge__sub" data-role="arrival-count">到着 0回</span>
        </div>
        <span class="player-turn-pill" data-role="player-badge">P1 あか</span>
        <div class="status-badge status-badge--date">
          <span data-role="date-badge">1年目 4月</span>
          <span class="season-pill season-pill--spring" data-role="season-badge">春</span>
        </div>
        <div class="status-badge status-badge--money" data-role="money-badge-wrap">
          <span data-role="money-badge">1,000万円</span>
        </div>
        <button type="button" class="sound-btn" data-role="btn-sound" aria-label="効果音の切替">
          音 ON
        </button>
      </div>

      <!-- 右上：あと◯マス -->
      <div class="hud-top-right">
        <div class="steps-panel" data-role="steps-panel">
          <div class="steps-panel__label">あと</div>
          <div class="steps-panel__value">
            <span class="steps-panel__num" data-role="steps-num">0</span>
            <span class="steps-panel__unit">マス</span>
          </div>
          <div class="steps-panel__hint" data-role="steps-hint">サイコロを振ろう！</div>
        </div>
      </div>

      <!-- 左下：目的地 ◯◯ まで ◯マス -->
      <div class="hud-bottom-left">
        <div class="goal-panel">
          <div class="goal-panel__icon">★</div>
          <div class="goal-panel__body">
            <div class="goal-panel__row">
              <span class="goal-panel__label">目的地</span>
              <span class="goal-panel__station" data-role="goal-station">---</span>
              <span class="goal-panel__distance">まで <strong data-role="goal-distance">-</strong> マス</span>
            </div>
            <div class="goal-panel__current" data-role="current-station">現在地：---</div>
          </div>
        </div>
      </div>

      <!-- 3Dサイコロオーバーレイ -->
      <div class="dice-stage" data-role="dice-stage" aria-hidden="true">
        <div class="dice-shadow"></div>
        <div class="dice-bounce">
          <div class="dice-cube" data-role="dice-cube">
            ${createDiceFaceHtml(1)}
            ${createDiceFaceHtml(2)}
            ${createDiceFaceHtml(3)}
            ${createDiceFaceHtml(4)}
            ${createDiceFaceHtml(5)}
            ${createDiceFaceHtml(6)}
          </div>
        </div>
        <div class="dice-badge-num" data-role="dice-badge"></div>
      </div>

      <!-- いけるかな件数表示 -->
      <div class="reach-toast" data-role="reach-toast"></div>

      <!-- 下部ガイドバー -->
      <nav class="hud-bottom-bar" aria-label="操作バー">
        <button type="button" class="action-btn action-btn--dice" data-role="btn-dice">
          <span>サイコロを振る</span>
        </button>
        <button type="button" class="action-btn action-btn--back" data-role="btn-back" disabled>
          <span>1マスもどる</span>
        </button>
        <button type="button" class="action-btn action-btn--check" data-role="btn-check" disabled>
          <span>いけるかな</span>
        </button>
        <button type="button" class="action-btn action-btn--card" data-role="btn-card">
          <span>カード 0</span>
        </button>
        <button type="button" class="action-btn action-btn--view" data-role="btn-view">
          <span>全体マップ</span>
        </button>
      </nav>

      <div class="controls-hint">ドラッグ：移動 ／ ホイール：拡大・縮小</div>

      <!-- 目的地到着モーダル -->
      <div class="goal-modal-backdrop" data-role="goal-modal" role="dialog" aria-modal="true">
        <div class="goal-modal">
          <span class="goal-modal__ribbon">GOAL!</span>
          <h2 class="goal-modal__title" data-role="modal-title">とうちゃく！</h2>
          <p class="goal-modal__desc" data-role="modal-desc"></p>
          <button type="button" class="goal-modal__btn" data-role="modal-next">
            つぎの目的地へ！
          </button>
        </div>
      </div>

      <!-- 3月決算モーダル -->
      <div class="goal-modal-backdrop" data-role="settlement-modal" role="dialog" aria-modal="true">
        <div class="goal-modal settlement-modal">
          <span class="goal-modal__ribbon settlement-modal__ribbon">決算報告</span>
          <h2 class="goal-modal__title settlement-modal__title" data-role="settlement-title">1年目 3月決算</h2>
          <div class="settlement-list" data-role="settlement-body"></div>
          <button type="button" class="goal-modal__btn settlement-modal__btn" data-role="settlement-next">
            つぎの年へすすむ！
          </button>
        </div>
      </div>

      <!-- 青・赤マス 金額イベントモーダル -->
      <div class="goal-modal-backdrop" data-role="tile-event-modal" role="dialog" aria-modal="true">
        <div class="goal-modal tile-event-modal" data-role="tile-event-card">
          <span class="goal-modal__ribbon tile-event-modal__ribbon" data-role="tile-event-ribbon">プラス駅</span>
          <div class="tile-event-modal__amount" data-role="tile-event-amount">+100万円</div>
          <p class="goal-modal__desc tile-event-modal__msg" data-role="tile-event-msg"></p>
          <button type="button" class="goal-modal__btn tile-event-modal__btn" data-role="tile-event-ok">
            OK
          </button>
        </div>
      </div>

      <!-- 停車駅の物件購入モーダル -->
      <div class="goal-modal-backdrop" data-role="property-modal" role="dialog" aria-modal="true">
        <div class="goal-modal property-modal">
          <span class="goal-modal__ribbon property-modal__ribbon">物件駅</span>
          <h2 class="goal-modal__title property-modal__title" data-role="property-title">---駅</h2>
          <div class="property-modal__wallet">所持金：<strong data-role="property-money">0万円</strong></div>
          <div class="property-list" data-role="property-list"></div>
          <button type="button" class="goal-modal__btn property-modal__close-btn" data-role="property-close">
            とじてつぎの月へ
          </button>
        </div>
      </div>

      <!-- 黄色マス カード獲得モーダル -->
      <div class="goal-modal-backdrop" data-role="card-gain-modal" role="dialog" aria-modal="true">
        <div class="goal-modal card-gain-modal">
          <span class="goal-modal__ribbon card-gain-modal__ribbon" data-role="card-gain-cat">カード</span>
          <h2 class="goal-modal__title card-gain-modal__title" data-role="card-gain-title">---</h2>
          <p class="goal-modal__desc" data-role="card-gain-desc"></p>
          <div class="card-gain-note" data-role="card-gain-note"></div>
          <button type="button" class="goal-modal__btn card-gain-modal__btn" data-role="card-gain-ok">
            OK
          </button>
        </div>
      </div>

      <!-- 手持ちカード一覧モーダル -->
      <div class="goal-modal-backdrop" data-role="card-hand-modal" role="dialog" aria-modal="true">
        <div class="goal-modal card-list-modal">
          <span class="goal-modal__ribbon card-gain-modal__ribbon">手持ちカード</span>
          <h2 class="goal-modal__title card-gain-modal__title">カード <span data-role="card-hand-count">0/8</span></h2>
          <div class="property-list" data-role="card-hand-list"></div>
          <button type="button" class="goal-modal__btn card-gain-modal__btn" data-role="card-hand-close">
            とじる
          </button>
        </div>
      </div>

      <!-- カード売り場モーダル -->
      <div class="goal-modal-backdrop" data-role="card-shop-modal" role="dialog" aria-modal="true">
        <div class="goal-modal card-list-modal">
          <span class="goal-modal__ribbon card-shop-modal__ribbon">カード売り場</span>
          <h2 class="goal-modal__title card-shop-modal__title">おすすめカード</h2>
          <div class="property-modal__wallet">所持金：<strong data-role="card-shop-money">0万円</strong></div>
          <div class="property-list" data-role="card-shop-list"></div>
          <button type="button" class="goal-modal__btn card-shop-modal__btn" data-role="card-shop-close">
            とじてつぎの月へ
          </button>
        </div>
      </div>

      <!-- スタート人数選択モーダル（1〜8人・人間/CPU3段階・TV＆スマホ対応） -->
      <div class="goal-modal-backdrop is-open setup-backdrop" data-role="setup-modal" role="dialog" aria-modal="true">
        <div class="goal-modal setup-modal">
          <span class="goal-modal__ribbon setup-modal__ribbon">九州・沖縄 全域対応</span>
          <h2 class="goal-modal__title setup-modal__title">九州・沖縄 鉄道すごろく</h2>
          <p class="goal-modal__desc setup-modal__desc">
            離島ふくむ全8県・最大8人で遊べます。<br />
            参加人数と人間／CPU（初心者・中級者・上級者）をえらんでスタート！
          </p>
          <div class="setup-count-grid" data-role="setup-count-grid"></div>
          <div class="setup-player-list" data-role="setup-player-list"></div>
          <button type="button" class="goal-modal__btn setup-start-btn" data-role="setup-start">
            2人でスタート！
          </button>
        </div>
      </div>
    `;

    this.stepsPanel = shell.querySelector('[data-role="steps-panel"]')!;
    this.stepsNum = shell.querySelector('[data-role="steps-num"]')!;
    this.stepsHint = shell.querySelector('[data-role="steps-hint"]')!;
    this.goalStationEl = shell.querySelector('[data-role="goal-station"]')!;
    this.goalDistanceEl = shell.querySelector('[data-role="goal-distance"]')!;
    this.currentStationEl = shell.querySelector('[data-role="current-station"]')!;
    this.arrivalBadgeEl = shell.querySelector('[data-role="arrival-count"]')!;
    this.dateBadgeEl = shell.querySelector('[data-role="date-badge"]')!;
    this.seasonBadgeEl = shell.querySelector('[data-role="season-badge"]')!;
    this.moneyBadgeEl = shell.querySelector('[data-role="money-badge"]')!;
    this.moneyBadgeWrapEl = shell.querySelector('[data-role="money-badge-wrap"]')!;
    this.playerBadgeEl = shell.querySelector('[data-role="player-badge"]')!;
    this.setupBackdrop = shell.querySelector('[data-role="setup-modal"]')!;
    this.setupCountGridEl = shell.querySelector('[data-role="setup-count-grid"]')!;
    this.setupPlayerListEl = shell.querySelector('[data-role="setup-player-list"]')!;
    this.setupStartBtn = shell.querySelector('[data-role="setup-start"]')!;
    this.soundBtn = shell.querySelector('[data-role="btn-sound"]')!;
    this.diceBtn = shell.querySelector('[data-role="btn-dice"]')!;
    this.backBtn = shell.querySelector('[data-role="btn-back"]')!;
    this.checkBtn = shell.querySelector('[data-role="btn-check"]')!;
    this.cardBtn = shell.querySelector('[data-role="btn-card"]')!;
    this.viewBtn = shell.querySelector('[data-role="btn-view"]')!;
    this.reachToastEl = shell.querySelector('[data-role="reach-toast"]')!;
    this.diceStageEl = shell.querySelector('[data-role="dice-stage"]')!;
    this.diceCubeEl = shell.querySelector('[data-role="dice-cube"]')!;
    this.diceBadgeEl = shell.querySelector('[data-role="dice-badge"]')!;
    this.modalBackdrop = shell.querySelector('[data-role="goal-modal"]')!;
    this.modalTitleEl = shell.querySelector('[data-role="modal-title"]')!;
    this.modalDescEl = shell.querySelector('[data-role="modal-desc"]')!;
    this.modalNextBtn = shell.querySelector('[data-role="modal-next"]')!;
    this.settlementBackdrop = shell.querySelector('[data-role="settlement-modal"]')!;
    this.settlementTitleEl = shell.querySelector('[data-role="settlement-title"]')!;
    this.settlementBodyEl = shell.querySelector('[data-role="settlement-body"]')!;
    this.settlementNextBtn = shell.querySelector('[data-role="settlement-next"]')!;
    this.tileEventBackdrop = shell.querySelector('[data-role="tile-event-modal"]')!;
    this.tileEventCardEl = shell.querySelector('[data-role="tile-event-card"]')!;
    this.tileEventRibbonEl = shell.querySelector('[data-role="tile-event-ribbon"]')!;
    this.tileEventAmountEl = shell.querySelector('[data-role="tile-event-amount"]')!;
    this.tileEventMsgEl = shell.querySelector('[data-role="tile-event-msg"]')!;
    this.tileEventOkBtn = shell.querySelector('[data-role="tile-event-ok"]')!;
    this.propertyBackdrop = shell.querySelector('[data-role="property-modal"]')!;
    this.propertyTitleEl = shell.querySelector('[data-role="property-title"]')!;
    this.propertyMoneyEl = shell.querySelector('[data-role="property-money"]')!;
    this.propertyListEl = shell.querySelector('[data-role="property-list"]')!;
    this.propertyCloseBtn = shell.querySelector('[data-role="property-close"]')!;
    this.cardGainBackdrop = shell.querySelector('[data-role="card-gain-modal"]')!;
    this.cardGainTitleEl = shell.querySelector('[data-role="card-gain-title"]')!;
    this.cardGainCatEl = shell.querySelector('[data-role="card-gain-cat"]')!;
    this.cardGainDescEl = shell.querySelector('[data-role="card-gain-desc"]')!;
    this.cardGainNoteEl = shell.querySelector('[data-role="card-gain-note"]')!;
    this.cardGainOkBtn = shell.querySelector('[data-role="card-gain-ok"]')!;
    this.cardHandBackdrop = shell.querySelector('[data-role="card-hand-modal"]')!;
    this.cardHandCountEl = shell.querySelector('[data-role="card-hand-count"]')!;
    this.cardHandListEl = shell.querySelector('[data-role="card-hand-list"]')!;
    this.cardHandCloseBtn = shell.querySelector('[data-role="card-hand-close"]')!;
    this.cardShopBackdrop = shell.querySelector('[data-role="card-shop-modal"]')!;
    this.cardShopMoneyEl = shell.querySelector('[data-role="card-shop-money"]')!;
    this.cardShopListEl = shell.querySelector('[data-role="card-shop-list"]')!;
    this.cardShopCloseBtn = shell.querySelector('[data-role="card-shop-close"]')!;

    return shell;
  }

  private bindEvents(): void {
    this.soundBtn.addEventListener('click', () => {
      const enabled = sound.toggle();
      this.soundBtn.textContent = enabled ? '音 ON' : '音 OFF';
      this.soundBtn.classList.toggle('is-muted', !enabled);
    });
    this.diceBtn.addEventListener('click', () => this.rollDice());
    this.backBtn.addEventListener('click', () => this.stepBack());
    this.checkBtn.addEventListener('click', () => this.toggleReachable());
    this.cardBtn.addEventListener('click', () => this.openCardHand());
    this.viewBtn.addEventListener('click', () => this.toggleViewMode());
    this.cardGainOkBtn.addEventListener('click', () => this.closeCardGain());
    this.cardHandCloseBtn.addEventListener('click', () => this.closeCardHand());
    this.cardShopCloseBtn.addEventListener('click', () => this.closeCardShop());
    this.setupStartBtn.addEventListener('click', () => this.startGame());
    this.setupCountGridEl.addEventListener('click', (e: MouseEvent) => {
      const btn = (e.target as HTMLElement).closest('[data-player-count]') as HTMLButtonElement | null;
      if (!btn || !btn.dataset.playerCount) return;
      this.selectedPlayerCount = Number(btn.dataset.playerCount);
      sound.playClick();
      this.renderSetupButtons();
    });
    this.setupPlayerListEl.addEventListener('change', (e: Event) => {
      const target = e.target as HTMLSelectElement | HTMLInputElement;
      const idxStr = target.dataset.slotIndex;
      if (idxStr === undefined) return;
      const idx = Number(idxStr);
      if (target instanceof HTMLSelectElement) {
        this.setupDrafts[idx].control = target.value as PlayerControlType;
        sound.playClick();
      } else if (target instanceof HTMLInputElement) {
        this.setupDrafts[idx].name = target.value;
      }
    });
    this.setupPlayerListEl.addEventListener('input', (e: Event) => {
      const target = e.target as HTMLInputElement;
      if (!(target instanceof HTMLInputElement)) return;
      const idxStr = target.dataset.slotIndex;
      if (idxStr === undefined) return;
      this.setupDrafts[Number(idxStr)].name = target.value;
    });
    this.cardHandListEl.addEventListener('click', (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const useBtn = target.closest('[data-use-card-index]') as HTMLButtonElement | null;
      if (useBtn && useBtn.dataset.useCardIndex !== undefined) {
        this.useCard(Number(useBtn.dataset.useCardIndex));
      }
    });
    this.cardShopListEl.addEventListener('click', (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const buyBtn = target.closest('[data-buy-card-id]') as HTMLButtonElement | null;
      if (buyBtn && buyBtn.dataset.buyCardId) {
        this.buyCard(buyBtn.dataset.buyCardId);
      }
    });
    this.modalNextBtn.addEventListener('click', () => this.advanceToNextGoal());
    this.settlementNextBtn.addEventListener('click', () => this.closeSettlement());
    this.tileEventOkBtn.addEventListener('click', () => this.closeTileEvent());
    this.propertyCloseBtn.addEventListener('click', () => this.closePropertyModal());
    this.propertyListEl.addEventListener('click', (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const buyBtn = target.closest('[data-buy-property-id]') as HTMLButtonElement | null;
      if (!buyBtn) return;
      const propId = buyBtn.dataset.buyPropertyId;
      if (propId) this.buyProperty(propId);
    });

    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        this.isSetupOpen
      ) {
        return;
      }
      if (this.isSettlementOpen) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.closeSettlement();
        }
        return;
      }
      if (this.isActivePlayerCpu()) {
        return;
      }
      if (this.isCardGainModalOpen) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.closeCardGain();
        }
        return;
      }
      if (this.isCardHandOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          this.closeCardHand();
        }
        return;
      }
      if (this.isCardShopOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          this.closeCardShop();
        }
        return;
      }
      if (this.isPropertyModalOpen) {
        if (e.key === 'Escape') {
          e.preventDefault();
          this.closePropertyModal();
        }
        return;
      }
      if (this.isTileEventOpen) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.closeTileEvent();
        }
        return;
      }
      if (this.isSettlementOpen) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.closeSettlement();
        }
        return;
      }
      if (this.isGoalCelebrationOpen) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.advanceToNextGoal();
        }
        return;
      }
      if (
        e.key === ' ' &&
        this.stepsLeft === 0 &&
        !this.isRolling &&
        !this.isTrainAnimating
      ) {
        e.preventDefault();
        this.rollDice();
      } else if (
        (e.key === 'Backspace' || e.key.toLowerCase() === 'z') &&
        this.canStepBack()
      ) {
        e.preventDefault();
        this.stepBack();
      }
    });
  }

  private pickRandomGoal(excludeNodeId: string): string {
    const candidates = this.graph.propertyNodes.filter(
      (node) => node.id !== excludeNodeId,
    );
    const pool = candidates.length > 0 ? candidates : this.graph.propertyNodes;
    return pool[Math.floor(Math.random() * pool.length)].id;
  }

  private getPrevNodeId(): string | null {
    if (this.turnHistory.length < 2) {
      return null;
    }
    return this.turnHistory[this.turnHistory.length - 2];
  }

  private isAnyModalOpen(): boolean {
    return (
      this.isSetupOpen ||
      this.isGoalCelebrationOpen ||
      this.isSettlementOpen ||
      this.isTileEventOpen ||
      this.isPropertyModalOpen ||
      this.isCardGainModalOpen ||
      this.isCardHandOpen ||
      this.isCardShopOpen
    );
  }

  private renderSetupButtons(): void {
    this.setupCountGridEl.innerHTML = Array.from(
      { length: PLAYERS_CONFIG.maxPlayers },
      (_, i) => {
        const count = i + 1;
        const active = count === this.selectedPlayerCount ? 'is-selected' : '';
        return `<button type="button" class="setup-count-btn ${active}" data-player-count="${count}">${count}人</button>`;
      },
    ).join('');
    this.setupPlayerListEl.innerHTML = PLAYERS_CONFIG.slots
      .slice(0, this.selectedPlayerCount)
      .map((slot, idx) => {
        const draft = this.setupDrafts[idx];
        const optionsHtml = CONTROL_OPTIONS.map(
          (opt) =>
            `<option value="${opt.value}" ${draft.control === opt.value ? 'selected' : ''}>${opt.label}</option>`,
        ).join('');
        return `
          <div class="setup-player-row">
            <span class="setup-player-badge" style="background:${slot.color};">${slot.label}</span>
            <input
              type="text"
              class="setup-player-name"
              data-slot-index="${idx}"
              value="${draft.name.replace(/"/g, '&quot;')}"
              maxlength="10"
              aria-label="${slot.label}の名前"
            />
            <select
              class="setup-player-control"
              data-slot-index="${idx}"
              aria-label="${slot.label}の操作種別"
            >
              ${optionsHtml}
            </select>
          </div>
        `;
      })
      .join('');
    this.setupStartBtn.textContent = `${this.selectedPlayerCount}人でスタート！`;
  }

  private startGame(): void {
    if (!this.isSetupOpen) return;
    sound.playClick();
    this.initPlayers(this.selectedPlayerCount);
    this.goalNodeId = this.pickRandomGoal(this.startNodeId);
    this.isSetupOpen = false;
    this.setupBackdrop.classList.remove('is-open');
    this.mapView.focusOnNode(this.startNodeId, 0.92, false);
    this.syncUI();
    this.maybeRunCpuTurn();
  }

  /** CPUの手番であれば自動でカード選択→サイコロ→移動を進める */
  private maybeRunCpuTurn(): void {
    if (
      this.isSetupOpen ||
      !this.isActivePlayerCpu() ||
      this.isRolling ||
      this.isTrainAnimating ||
      this.isAnyModalOpen()
    ) {
      return;
    }

    const level = this.activePlayer.control;
    if (!isCpuControl(level)) return;

    if (this.stepsLeft === 0) {
      this.scheduleCpu(480, () => {
        if (!this.isActivePlayerCpu() || this.isAnyModalOpen()) return;
        const cardIdx = chooseCpuCardIndex({
          level,
          handCardIds: this.handCardIds,
          allCards: ALL_CARDS,
          currentNodeId: this.currentNodeId,
          goalNodeId: this.goalNodeId,
          graph: this.graph,
        });
        if (cardIdx !== null) {
          this.useCard(cardIdx);
          this.maybeRunCpuTurn();
          return;
        }
        this.rollDice();
      });
      return;
    }

    // 移動中（残り歩数 > 0）
    this.scheduleCpu(260, () => {
      if (!this.isActivePlayerCpu() || this.stepsLeft <= 0 || this.isAnyModalOpen()) {
        return;
      }
      const candidates = this.graph.getNextStepCandidates(
        this.currentNodeId,
        this.getPrevNodeId(),
      );
      if (candidates.length === 0) return;
      const nextId = chooseCpuNextStep({
        level,
        candidates,
        currentNodeId: this.currentNodeId,
        goalNodeId: this.goalNodeId,
        stepsLeft: this.stepsLeft,
        graph: this.graph,
      });
      this.handleMoveTo(nextId);
    });
  }

  private canStepBack(): boolean {
    return (
      !this.isRolling &&
      !this.isTrainAnimating &&
      !this.isAnyModalOpen() &&
      this.turnHistory.length > 1 &&
      this.lastDiceRoll !== null
    );
  }

  /** 3Dサイコロを回して出目を決定する */
  private rollDice(): void {
    if (
      this.isRolling ||
      this.isTrainAnimating ||
      this.stepsLeft > 0 ||
      this.isAnyModalOpen()
    ) {
      return;
    }

    this.isRolling = true;
    this.highlightReachable = false;
    this.turnHistory = [this.currentNodeId];
    this.diceBtn.disabled = true;
    this.stepsHint.textContent = 'サイコロ回転中…';

    const finalValue = 1 + Math.floor(Math.random() * 6);
    const faceRot = DICE_FACE_ROTATION[finalValue];

    // 毎回しっかり2回転以上してから狙いの面に止まる
    this.diceBaseSpin.x += 720;
    this.diceBaseSpin.y += 720;
    const targetX = this.diceBaseSpin.x + faceRot.x;
    const targetY = this.diceBaseSpin.y + faceRot.y;

    this.diceStageEl.classList.remove('is-landed', 'is-rolling');
    this.diceStageEl.classList.add('is-visible');
    // リフローさせてアニメを毎回最初から再生
    void this.diceStageEl.offsetWidth;
    this.diceStageEl.classList.add('is-rolling');
    this.diceCubeEl.style.transform = `rotateX(${targetX}deg) rotateY(${targetY}deg)`;

    // 転がり音（コロコロ…）
    let tickCount = 0;
    const tickTimer = window.setInterval(() => {
      sound.playDiceTick(tickCount++);
      if (tickCount >= 6) {
        window.clearInterval(tickTimer);
      }
    }, 95);

    // 着地＆数字確定
    window.setTimeout(() => {
      const bonus = this.nextDiceBonus;
      const totalSteps = finalValue + bonus;
      this.nextDiceBonus = 0;

      sound.playDiceLand(finalValue);
      this.diceBadgeEl.textContent =
        bonus > 0 ? `${finalValue}+${bonus}=${totalSteps} マス！` : `${finalValue} マス！`;
      this.diceStageEl.classList.add('is-landed');

      this.isRolling = false;
      this.lastDiceRoll = totalSteps;
      this.stepsLeft = totalSteps;

      this.stepsPanel.classList.remove('is-pop');
      void this.stepsPanel.offsetWidth;
      this.stepsPanel.classList.add('is-pop');

      if (this.mapView.getViewMode() === 'tilted') {
        this.mapView.focusOnNode(this.currentNodeId);
      }
      this.syncUI();

      // 少し余韻を見せてサイコロをフェードアウト
      window.setTimeout(() => {
        if (!this.isRolling) {
          this.diceStageEl.classList.remove('is-visible', 'is-landed', 'is-rolling');
        }
      }, 650);

      if (this.isActivePlayerCpu()) {
        this.maybeRunCpuTurn();
      }
    }, 740);
  }

  private handleMoveTo(nextNodeId: string): void {
    if (
      this.isRolling ||
      this.isTrainAnimating ||
      this.isAnyModalOpen() ||
      this.stepsLeft <= 0
    ) {
      return;
    }

    const movable = this.graph.getNextStepCandidates(
      this.currentNodeId,
      this.getPrevNodeId(),
    );
    if (!movable.includes(nextNodeId)) {
      return;
    }

    const fromNodeId = this.currentNodeId;
    const fromNode = this.graph.getNode(fromNodeId);
    const toNode = this.graph.getNode(nextNodeId);
    if (!fromNode || !toNode) return;

    if (toNode.x < fromNode.x - 1) this.facingLeft = true;
    else if (toNode.x > fromNode.x + 1) this.facingLeft = false;

    this.isTrainAnimating = true;
    this.currentNodeId = nextNodeId;
    this.turnHistory.push(nextNodeId);
    this.stepsLeft -= 1;

    sound.playTrainStep();
    if (this.mapView.getViewMode() === 'tilted') {
      this.mapView.focusOnNode(nextNodeId);
    }

    // 走行中は矢印を消して列車アニメに集中させる
    this.syncUI();

    this.mapView.animateTrainMove(fromNodeId, nextNodeId, () => {
      this.isTrainAnimating = false;

      // ぴったりゴール判定（残り歩数が0で目的地に止まった時のみ到着）
      if (this.currentNodeId === this.goalNodeId && this.stepsLeft === 0) {
        this.highlightReachable = false;
        this.arrivalCount += 1;
        const bonus = calcGoalBonus(this.year, GAME_CONFIG);
        this.addMoney(bonus);
        this.turnHistory = [this.currentNodeId];
        this.syncUI();
        sound.playGoalFanfare();
        this.openGoalCelebration(toNode, bonus);
        return;
      }

      if (this.stepsLeft === 0) {
        sound.playNodeStop(toNode.type);
        this.highlightReachable = false;
        this.turnHistory = [this.currentNodeId];

        if (toNode.type === 'blue' || toNode.type === 'red') {
          const season = getSeason(this.month, GAME_CONFIG);
          const event = resolveMoneyTileEvent(
            toNode.type,
            this.year,
            season,
            TILE_EVENTS_CONFIG,
          );
          this.addMoney(event.amount);
          this.openTileEvent(event);
          return;
        }

        if (toNode.type === 'property') {
          this.openPropertyModal(toNode);
          return;
        }

        if (toNode.type === 'yellow') {
          const card = drawRandomCard(ALL_CARDS);
          this.openCardGain(card);
          return;
        }

        if (toNode.type === 'card') {
          this.openCardShop();
          return;
        }

        this.finishTurn();
        return;
      }

      this.syncUI();
      if (this.isActivePlayerCpu()) {
        this.maybeRunCpuTurn();
      }
    });
  }

  private stepBack(): void {
    if (!this.canStepBack()) return;

    const fromNodeId = this.currentNodeId;
    const prevNodeId = this.turnHistory[this.turnHistory.length - 2];
    const fromNode = this.graph.getNode(fromNodeId);
    const toNode = this.graph.getNode(prevNodeId);
    if (fromNode && toNode) {
      if (toNode.x < fromNode.x - 1) this.facingLeft = true;
      else if (toNode.x > fromNode.x + 1) this.facingLeft = false;
    }

    sound.playUndo();
    this.isTrainAnimating = true;
    this.turnHistory.pop();
    this.currentNodeId = prevNodeId;
    this.stepsLeft += 1;

    if (this.mapView.getViewMode() === 'tilted') {
      this.mapView.focusOnNode(prevNodeId);
    }
    this.syncUI();

    this.mapView.animateTrainMove(fromNodeId, prevNodeId, () => {
      this.isTrainAnimating = false;
      this.syncUI();
      if (this.isActivePlayerCpu()) {
        this.maybeRunCpuTurn();
      }
    });
  }

  private toggleReachable(): void {
    if (this.stepsLeft <= 0) return;
    this.highlightReachable = !this.highlightReachable;
    sound.playCheck(this.highlightReachable);
    this.syncUI();
  }

  private toggleViewMode(): void {
    sound.playClick();
    const nextMode =
      this.mapView.getViewMode() === 'tilted' ? 'overview' : 'tilted';
    this.mapView.setViewMode(nextMode, this.currentNodeId);
    this.viewBtn.innerHTML =
      nextMode === 'overview'
        ? '<span>斜め視点</span>'
        : '<span>全体マップ</span>';
  }

  private openGoalCelebration(goalNode: MapNode, bonus: number): void {
    this.isGoalCelebrationOpen = true;
    this.modalTitleEl.textContent = `${goalNode.name}駅 とうちゃく！`;
    this.modalDescEl.textContent =
      `${this.activePlayer.name} ぴったり到着おめでとう！（通算 ${this.arrivalCount}回目）\n` +
      `援助金 +${formatMoney(bonus)} をうけとりました。\n` +
      'つぎの目的地をランダムでえらびます。';
    this.modalBackdrop.classList.add('is-open');
    this.spawnConfetti();
    this.syncUI();
    if (this.isActivePlayerCpu()) {
      this.scheduleCpu(1700, () => this.advanceToNextGoal());
    }
  }

  private advanceToNextGoal(): void {
    if (!this.isGoalCelebrationOpen) return;
    sound.playClick();
    this.isGoalCelebrationOpen = false;
    this.modalBackdrop.classList.remove('is-open');
    const arrivedNode = this.graph.getNode(this.currentNodeId);
    this.goalNodeId = this.pickRandomGoal(this.currentNodeId);
    this.turnHistory = [this.currentNodeId];
    this.lastDiceRoll = null;
    this.stepsLeft = 0;
    this.highlightReachable = false;
    if (arrivedNode && arrivedNode.type === 'property') {
      this.openPropertyModal(arrivedNode);
      return;
    }
    this.finishTurn();
  }

  private openPropertyModal(stationNode: MapNode): void {
    const props = getStationProperties(stationNode.id, ALL_PROPERTIES);
    if (props.length === 0) {
      this.finishTurn();
      return;
    }
    this.isPropertyModalOpen = true;
    this.propertyModalStationId = stationNode.id;
    this.propertyTitleEl.textContent = `${stationNode.name}駅`;
    this.renderPropertyList();
    this.propertyBackdrop.classList.add('is-open');
    this.syncUI();

    if (isCpuControl(this.activePlayer.control)) {
      const level = this.activePlayer.control;
      this.scheduleCpu(480, () => {
        if (!this.isPropertyModalOpen) return;
        const toBuy = chooseCpuPropertiesToBuy({
          level,
          stationProperties: props,
          ownedIds: this.ownedPropertyIds,
          money: this.money,
        });
        for (const propId of toBuy) {
          this.buyProperty(propId);
        }
        this.scheduleCpu(750, () => this.closePropertyModal());
      });
    }
  }

  private renderPropertyList(): void {
    if (!this.propertyModalStationId) return;
    const props = getStationProperties(this.propertyModalStationId, ALL_PROPERTIES);
    this.propertyMoneyEl.textContent = formatMoney(this.money);
    this.propertyListEl.innerHTML = props
      .map((prop) => {
        const owned = this.ownedPropertyIds.has(prop.id);
        const canAfford = this.money >= prop.price;
        const annualIncome = calcPropertyIncome(prop);
        const yieldPct = Math.round(prop.baseYieldRate * 100);
        return `
          <div class="property-card ${owned ? 'is-owned' : ''}">
            <div class="property-card__info">
              <div class="property-card__head">
                <span class="property-card__cat">${getCategoryLabel(prop.category)}</span>
                <span class="property-card__name">${prop.name}</span>
              </div>
              <div class="property-card__meta">
                <span>価格 ${formatMoney(prop.price)}</span>
                <span>収益率 ${yieldPct}%（年+${formatMoney(annualIncome)}）</span>
              </div>
            </div>
            <div class="property-card__action">
              ${
                owned
                  ? '<span class="property-owned-badge">所有済</span>'
                  : `<button type="button" class="property-buy-btn" data-buy-property-id="${prop.id}" ${canAfford ? '' : 'disabled'}>かう！</button>`
              }
            </div>
          </div>
        `;
      })
      .join('');
  }

  private buyProperty(propertyId: string): void {
    if (!this.isPropertyModalOpen || this.ownedPropertyIds.has(propertyId)) return;
    const prop = ALL_PROPERTIES.find((p) => p.id === propertyId);
    if (!prop || this.money < prop.price) return;
    this.ownedPropertyIds.add(prop.id);
    this.addMoney(-prop.price);
    sound.playNodeStop('property');
    this.renderPropertyList();
    this.syncUI();
  }

  private closePropertyModal(): void {
    if (!this.isPropertyModalOpen) return;
    sound.playClick();
    this.isPropertyModalOpen = false;
    this.propertyModalStationId = null;
    this.propertyBackdrop.classList.remove('is-open');
    this.finishTurn();
  }

  private openCardGain(card: CardDefinition): void {
    this.isCardGainModalOpen = true;
    this.cardGainCatEl.textContent = `${getCardCategoryLabel(card.category)}カード`;
    this.cardGainTitleEl.textContent = card.name;
    this.cardGainDescEl.textContent = card.description;
    if (this.handCardIds.length < MAX_HAND_SIZE) {
      this.handCardIds.push(card.id);
      this.cardGainNoteEl.textContent = `手持ちに加わりました（${this.handCardIds.length}/${MAX_HAND_SIZE}枚）`;
    } else {
      this.cardGainNoteEl.textContent = `手持ちがいっぱいです（最大${MAX_HAND_SIZE}枚）`;
    }
    this.cardGainBackdrop.classList.add('is-open');
    this.syncUI();
    if (this.isActivePlayerCpu()) {
      this.scheduleCpu(950, () => this.closeCardGain());
    }
  }

  private closeCardGain(): void {
    if (!this.isCardGainModalOpen) return;
    sound.playClick();
    this.isCardGainModalOpen = false;
    this.cardGainBackdrop.classList.remove('is-open');
    this.finishTurn();
  }

  private openCardHand(): void {
    if (this.isRolling || this.isTrainAnimating || this.isAnyModalOpen()) return;
    sound.playClick();
    this.isCardHandOpen = true;
    this.renderCardHand();
    this.cardHandBackdrop.classList.add('is-open');
    this.syncUI();
  }

  private closeCardHand(): void {
    if (!this.isCardHandOpen) return;
    sound.playClick();
    this.isCardHandOpen = false;
    this.cardHandBackdrop.classList.remove('is-open');
    this.syncUI();
  }

  private renderCardHand(): void {
    const canUse = this.stepsLeft === 0;
    this.cardHandCountEl.textContent = `${this.handCardIds.length}/${MAX_HAND_SIZE}`;
    if (this.handCardIds.length === 0) {
      this.cardHandListEl.innerHTML =
        '<div class="card-empty">まだカードを持っていません。黄色マスやカード売り場で手に入れましょう！</div>';
      return;
    }
    this.cardHandListEl.innerHTML = this.handCardIds
      .map((cardId, idx) => {
        const card = getCardById(cardId, ALL_CARDS);
        if (!card) return '';
        return `
          <div class="property-card">
            <div class="property-card__info">
              <div class="property-card__head">
                <span class="property-card__cat property-card__cat--card">${getCardCategoryLabel(card.category)}</span>
                <span class="property-card__name">${card.name}</span>
              </div>
              <div class="property-card__meta"><span>${card.description}</span></div>
            </div>
            <div class="property-card__action">
              <button type="button" class="property-buy-btn card-use-btn" data-use-card-index="${idx}" ${canUse ? '' : 'disabled'}>
                つかう
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  private useCard(index: number): void {
    if (this.stepsLeft > 0) return;
    const cardId = this.handCardIds[index];
    const card = cardId ? getCardById(cardId, ALL_CARDS) : undefined;
    if (!card) return;

    this.handCardIds.splice(index, 1);
    this.isCardHandOpen = false;
    this.cardHandBackdrop.classList.remove('is-open');
    sound.playNodeStop('yellow');

    const eff = card.effect;
    if (eff.kind === 'multi_dice') {
      let total = 0;
      for (let i = 0; i < eff.diceCount; i++) {
        total += 1 + Math.floor(Math.random() * 6);
      }
      total += this.nextDiceBonus;
      this.nextDiceBonus = 0;
      this.turnHistory = [this.currentNodeId];
      this.lastDiceRoll = total;
      this.stepsLeft = total;
      this.stepsPanel.classList.remove('is-pop');
      void this.stepsPanel.offsetWidth;
      this.stepsPanel.classList.add('is-pop');
      this.syncUI();
      return;
    }

    if (eff.kind === 'exact_steps') {
      this.turnHistory = [this.currentNodeId];
      this.lastDiceRoll = eff.steps;
      this.stepsLeft = eff.steps;
      this.syncUI();
      return;
    }

    if (eff.kind === 'gain_money') {
      this.addMoney(eff.amount);
      this.syncUI();
      return;
    }

    if (eff.kind === 'next_dice_bonus') {
      this.nextDiceBonus += eff.bonus;
      this.syncUI();
      return;
    }

    if (eff.kind === 'shuffle_goal') {
      this.goalNodeId = this.pickRandomGoal(this.currentNodeId);
      this.syncUI();
      return;
    }

    if (eff.kind === 'warp_station') {
      if (this.graph.getNode(eff.stationId)) {
        this.currentNodeId = eff.stationId;
        this.turnHistory = [this.currentNodeId];
        this.mapView.focusOnNode(this.currentNodeId);
      }
      this.syncUI();
      return;
    }

    if (eff.kind === 'warp_near_goal') {
      const candidates = this.graph
        .getAllNodes()
        .filter((n) => {
          if (n.id === this.goalNodeId || n.id === this.currentNodeId) return false;
          const d = this.graph.getShortestDistance(n.id, this.goalNodeId);
          return d !== null && d >= 1 && d <= eff.maxDistance;
        });
      if (candidates.length > 0) {
        const dest = candidates[Math.floor(Math.random() * candidates.length)];
        this.currentNodeId = dest.id;
        this.turnHistory = [this.currentNodeId];
        this.mapView.focusOnNode(this.currentNodeId);
      }
      this.syncUI();
    }
  }

  private openCardShop(): void {
    this.isCardShopOpen = true;
    this.renderCardShop();
    this.cardShopBackdrop.classList.add('is-open');
    this.syncUI();

    if (isCpuControl(this.activePlayer.control)) {
      const level = this.activePlayer.control;
      this.scheduleCpu(480, () => {
        if (!this.isCardShopOpen) return;
        const forSale = ALL_CARDS.filter((c) => typeof c.price === 'number');
        const buyId = chooseCpuShopCardId({
          level,
          forSaleCards: forSale,
          money: this.money,
          handCount: this.handCardIds.length,
          maxHandSize: MAX_HAND_SIZE,
        });
        if (buyId) {
          this.buyCard(buyId);
        }
        this.scheduleCpu(700, () => this.closeCardShop());
      });
    }
  }

  private renderCardShop(): void {
    this.cardShopMoneyEl.textContent = formatMoney(this.money);
    const forSale = ALL_CARDS.filter((c) => typeof c.price === 'number');
    const isFull = this.handCardIds.length >= MAX_HAND_SIZE;
    this.cardShopListEl.innerHTML = forSale
      .map((card) => {
        const price = card.price ?? 0;
        const canBuy = !isFull && this.money >= price;
        return `
          <div class="property-card">
            <div class="property-card__info">
              <div class="property-card__head">
                <span class="property-card__cat property-card__cat--card">${getCardCategoryLabel(card.category)}</span>
                <span class="property-card__name">${card.name}</span>
              </div>
              <div class="property-card__meta">
                <span>価格 ${formatMoney(price)}</span>
                <span>${card.description}</span>
              </div>
            </div>
            <div class="property-card__action">
              <button type="button" class="property-buy-btn" data-buy-card-id="${card.id}" ${canBuy ? '' : 'disabled'}>
                ${isFull ? '満杯' : 'かう'}
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  private buyCard(cardId: string): void {
    if (!this.isCardShopOpen || this.handCardIds.length >= MAX_HAND_SIZE) return;
    const card = getCardById(cardId, ALL_CARDS);
    if (!card || typeof card.price !== 'number' || this.money < card.price) return;
    this.addMoney(-card.price);
    this.handCardIds.push(card.id);
    sound.playNodeStop('card');
    this.renderCardShop();
    this.syncUI();
  }

  private closeCardShop(): void {
    if (!this.isCardShopOpen) return;
    sound.playClick();
    this.isCardShopOpen = false;
    this.cardShopBackdrop.classList.remove('is-open');
    this.finishTurn();
  }

  /** ターン終了時に次のプレイヤーへ切り替え、全員終わったら月を進める（3月終了時は決算） */
  private finishTurn(): void {
    this.clearCpuTimer();
    if (this.activePlayerIndex + 1 < this.players.length) {
      this.activePlayerIndex += 1;
      this.lastDiceRoll = null;
      this.stepsLeft = 0;
      this.highlightReachable = false;
      this.mapView.focusOnNode(this.currentNodeId);
      this.syncUI();
      this.maybeRunCpuTurn();
      return;
    }

    this.activePlayerIndex = 0;
    const next = advanceMonth(this.year, this.month, GAME_CONFIG);
    if (next.isSettlement) {
      this.pendingYearAfterSettlement = next.year;
      this.pendingMonthAfterSettlement = next.month;
      this.openSettlementAllPlayers(next.settledYear);
      return;
    }
    this.year = next.year;
    this.month = next.month;
    this.lastDiceRoll = null;
    this.mapView.focusOnNode(this.currentNodeId);
    this.syncUI();
    this.maybeRunCpuTurn();
  }

  private addMoney(delta: number): void {
    this.money += delta;
    this.moneyBadgeWrapEl.classList.remove('is-pop');
    void this.moneyBadgeWrapEl.offsetWidth;
    this.moneyBadgeWrapEl.classList.add('is-pop');
  }

  private openTileEvent(event: TileEventResult): void {
    this.isTileEventOpen = true;
    const isBlue = event.type === 'blue';
    this.tileEventCardEl.classList.toggle('is-blue', isBlue);
    this.tileEventCardEl.classList.toggle('is-red', !isBlue);
    this.tileEventRibbonEl.textContent = event.title;
    this.tileEventAmountEl.textContent = `${event.amount >= 0 ? '+' : ''}${formatMoney(event.amount)}`;
    this.tileEventMsgEl.textContent = event.message;
    this.tileEventBackdrop.classList.add('is-open');
    this.syncUI();
    if (this.isActivePlayerCpu()) {
      this.scheduleCpu(950, () => this.closeTileEvent());
    }
  }

  private closeTileEvent(): void {
    if (!this.isTileEventOpen) return;
    sound.playClick();
    this.isTileEventOpen = false;
    this.tileEventBackdrop.classList.remove('is-open');
    this.finishTurn();
  }

  private openSettlementAllPlayers(settledYear: number): void {
    this.isSettlementOpen = true;
    const summaries = this.players.map((p) => {
      const propertyIncome = calcAnnualPropertyIncome(
        p.ownedPropertyIds,
        ALL_PROPERTIES,
      );
      const propertyAssetValue = calcPropertyAssetValue(
        p.ownedPropertyIds,
        ALL_PROPERTIES,
      );
      p.money += propertyIncome;
      const summary = calcSettlementSummary({
        year: settledYear,
        cash: p.money,
        arrivalCount: p.arrivalCount,
        propertyIncome,
        propertyAssetValue,
      });
      return { player: p, summary };
    });
    summaries.sort((a, b) => b.summary.totalAsset - a.summary.totalAsset);

    this.settlementTitleEl.textContent = `${settledYear}年目 ${GAME_CONFIG.settlementMonth}月決算`;
    this.settlementBodyEl.innerHTML = summaries
      .map(
        ({ player, summary }, idx) => `
          <div class="settlement-rank-row">
            <span class="settlement-rank-badge">${idx + 1}位</span>
            <span class="settlement-player-dot" style="background:${player.color};"></span>
            <span class="settlement-player-name">${player.name}</span>
            <strong class="settlement-player-total">${formatMoney(summary.totalAsset)}</strong>
          </div>
          <div class="settlement-player-sub">
            現金 ${formatMoney(summary.cash)} ／ 収益 +${formatMoney(summary.propertyIncome)} ／ 物件 ${player.ownedPropertyIds.size}件
          </div>
        `,
      )
      .join('');
    this.settlementNextBtn.textContent = `${settledYear + 1}年目 ${GAME_CONFIG.startMonth}月へすすむ！`;
    this.settlementBackdrop.classList.add('is-open');
    this.syncUI();

    const allCpu = this.players.every((p) => isCpuControl(p.control));
    if (allCpu) {
      this.scheduleCpu(2600, () => this.closeSettlement());
    }
  }

  private closeSettlement(): void {
    if (!this.isSettlementOpen) return;
    this.clearCpuTimer();
    sound.playClick();
    this.isSettlementOpen = false;
    this.settlementBackdrop.classList.remove('is-open');
    if (
      this.pendingYearAfterSettlement !== null &&
      this.pendingMonthAfterSettlement !== null
    ) {
      this.year = this.pendingYearAfterSettlement;
      this.month = this.pendingMonthAfterSettlement;
      this.pendingYearAfterSettlement = null;
      this.pendingMonthAfterSettlement = null;
    }
    this.lastDiceRoll = null;
    this.stepsLeft = 0;
    this.mapView.focusOnNode(this.currentNodeId);
    this.syncUI();
    this.maybeRunCpuTurn();
  }

  private spawnConfetti(): void {
    for (let i = 0; i < 48; i++) {
      const piece = document.createElement('div');
      piece.className = 'confetti-piece';
      piece.style.left = `${Math.random() * 100}vw`;
      piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      piece.style.animationDelay = `${Math.random() * 0.45}s`;
      piece.style.animationDuration = `${1.8 + Math.random() * 1.1}s`;
      document.body.appendChild(piece);
      window.setTimeout(() => piece.remove(), 3500);
    }
  }

  private syncUI(): void {
    const currentNode = this.graph.getNode(this.currentNodeId);
    const goalNode = this.graph.getNode(this.goalNodeId);
    const dist = this.graph.getShortestDistance(
      this.currentNodeId,
      this.goalNodeId,
    );

    const isCpu = this.isActivePlayerCpu();
    const movableNodeIds =
      !isCpu &&
      this.stepsLeft > 0 &&
      !this.isRolling &&
      !this.isTrainAnimating &&
      !this.isAnyModalOpen()
        ? this.graph.getNextStepCandidates(
            this.currentNodeId,
            this.getPrevNodeId(),
          )
        : [];

    const reachableNodeIds =
      this.stepsLeft > 0
        ? this.graph.getReachableExactNodes(
            this.currentNodeId,
            this.stepsLeft,
            this.getPrevNodeId(),
          )
        : [];

    const season = getSeason(this.month, GAME_CONFIG);
    this.shellEl.dataset.season = season;
    const ctrlTag = isCpu ? ` [${getControlShortLabel(this.activePlayer.control)}]` : '';
    this.playerBadgeEl.textContent = `${this.activePlayer.name}${ctrlTag}`;
    this.playerBadgeEl.style.background = this.activePlayer.color;
    this.dateBadgeEl.textContent = `${this.year}年目 ${this.month}月`;
    this.seasonBadgeEl.textContent = getSeasonLabel(season);
    this.seasonBadgeEl.className = `season-pill season-pill--${season}`;
    this.moneyBadgeEl.textContent = formatMoney(this.money);

    this.stepsNum.textContent = String(this.stepsLeft);
    const passingGoal =
      this.stepsLeft > 0 && this.currentNodeId === this.goalNodeId;
    this.stepsHint.textContent = isCpu
      ? `${getControlShortLabel(this.activePlayer.control)} が行動中…`
      : passingGoal
        ? 'ぴったりで到着！通過して進もう'
        : this.stepsLeft > 0 && this.lastDiceRoll !== null
          ? `出目 ${this.lastDiceRoll} ／ 矢印で移動・もどる可`
          : this.nextDiceBonus > 0
            ? `追い風中！次の出目 +${this.nextDiceBonus}`
            : 'サイコロを振ろう！';

    this.arrivalBadgeEl.textContent = `到着 ${this.arrivalCount}回`;
    this.goalStationEl.textContent = goalNode?.name ?? '---';
    this.goalDistanceEl.textContent = dist !== null ? String(dist) : '-';
    this.currentStationEl.textContent = `現在地：${currentNode?.name ?? '---'}`;

    this.diceBtn.disabled =
      isCpu ||
      this.isRolling ||
      this.isTrainAnimating ||
      this.stepsLeft > 0 ||
      this.isAnyModalOpen();
    this.backBtn.disabled = isCpu || !this.canStepBack();
    this.checkBtn.disabled =
      isCpu ||
      this.isRolling ||
      this.isTrainAnimating ||
      this.stepsLeft <= 0 ||
      this.isAnyModalOpen();
    this.cardBtn.disabled =
      isCpu || this.isRolling || this.isTrainAnimating || this.isAnyModalOpen();
    this.cardBtn.innerHTML = `<span>カード ${this.handCardIds.length}</span>`;
    this.checkBtn.classList.toggle(
      'is-active',
      this.highlightReachable && this.stepsLeft > 0,
    );

    if (this.highlightReachable && this.stepsLeft > 0) {
      const canHitGoal = reachableNodeIds.includes(this.goalNodeId);
      this.reachToastEl.textContent = canHitGoal
        ? `いけるかな：${reachableNodeIds.length}マス到達OK（★目的地にとまれる！）`
        : `いけるかな：あと${this.stepsLeft}マスで止まれる ${reachableNodeIds.length}マスを強調中`;
      this.reachToastEl.classList.add('is-visible');
    } else {
      this.reachToastEl.classList.remove('is-visible');
    }

    const otherPlayers = this.players
      .filter((_, idx) => idx !== this.activePlayerIndex)
      .map((p) => ({
        id: p.id,
        label: p.label,
        color: p.color,
        nodeId: p.currentNodeId,
      }));

    const backNodeId =
      !isCpu && this.canStepBack() && this.stepsLeft > 0
        ? this.getPrevNodeId()
        : null;

    this.mapView.render({
      currentNodeId: this.currentNodeId,
      goalNodeId: this.goalNodeId,
      movableNodeIds,
      backNodeId,
      reachableNodeIds,
      highlightReachable: this.highlightReachable && this.stepsLeft > 0,
      facingLeft: this.facingLeft,
      otherPlayers,
    });
  }
}
