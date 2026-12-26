import './ui/styles.css';
import type { BorderLinksData, PrefectureData } from './types';
import fukuokaJson from './data/prefectures/fukuoka.json';
import sagaJson from './data/prefectures/saga.json';
import nagasakiJson from './data/prefectures/nagasaki.json';
import oitaJson from './data/prefectures/oita.json';
import kumamotoJson from './data/prefectures/kumamoto.json';
import miyazakiJson from './data/prefectures/miyazaki.json';
import kagoshimaJson from './data/prefectures/kagoshima.json';
import okinawaJson from './data/prefectures/okinawa.json';
import borderLinksJson from './data/links_border.json';
import { createCombinedGraph } from './engine/graph';
import { GameController } from './ui/gameController';

const root = document.getElementById('app');

if (root) {
  const prefectures: PrefectureData[] = [
    fukuokaJson as PrefectureData,
    sagaJson as PrefectureData,
    nagasakiJson as PrefectureData,
    oitaJson as PrefectureData,
    kumamotoJson as PrefectureData,
    miyazakiJson as PrefectureData,
    kagoshimaJson as PrefectureData,
    okinawaJson as PrefectureData,
  ];
  const borderLinks = borderLinksJson as BorderLinksData;
  const graph = createCombinedGraph(prefectures, borderLinks);
  new GameController(root, graph);
}

// PWA Service Worker 登録（本番ビルド時のみ有効化して開発HMRと干渉させない）
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // 登録失敗時は通常Webアプリとして動作を継続
    });
  });
}
