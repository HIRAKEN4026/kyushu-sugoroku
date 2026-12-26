import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  MAP_CANVAS,
  type BorderLinksData,
  type EdgeType,
  type MapEdge,
  type PrefectureData,
  type ValidationIssue,
  type ValidationResult,
} from '../types';

/** ノードID形式: {2文字の小文字県コード}_{識別子} */
const NODE_ID_PATTERN = /^[a-z]{2}_[a-z0-9_]+$/;

interface SourcedEdge {
  source: string;
  edge: MapEdge;
}

/**
 * エッジの一意キーを作成する（同一区間の種別違いは別エッジとして扱う）
 */
function edgeKey(from: string, to: string, type: EdgeType): string {
  return `${from}::${to}::${type}`;
}

/**
 * 読み込んだ県別データと県境リンクの整合性を検証する純粋関数
 */
export function validateMapData(
  prefectures: Array<{ source: string; data: PrefectureData }>,
  borderLinks: { source: string; data: BorderLinksData },
): ValidationResult {
  const issues: ValidationIssue[] = [];
  const nodeIds = new Set<string>();
  const allEdges: SourcedEdge[] = [];

  // 1. ノードの重複・ID形式・県コード整合・座標範囲を検査
  for (const { source, data } of prefectures) {
    for (const node of data.nodes) {
      if (nodeIds.has(node.id)) {
        issues.push({
          type: 'duplicate_id',
          source,
          nodeId: node.id,
          message: `重複したノードIDが見つかりました: ${node.id}`,
        });
      } else {
        nodeIds.add(node.id);
      }

      if (!NODE_ID_PATTERN.test(node.id)) {
        issues.push({
          type: 'invalid_id_format',
          source,
          nodeId: node.id,
          message: `ノードIDが {県コード}_{識別子} 形式ではありません: ${node.id}`,
        });
      } else if (!node.id.startsWith(`${data.prefectureCode}_`)) {
        issues.push({
          type: 'invalid_id_format',
          source,
          nodeId: node.id,
          message: `ノードIDの接頭辞が県コード（${data.prefectureCode}）と一致しません: ${node.id}`,
        });
      }

      if (node.prefecture !== data.prefectureCode) {
        issues.push({
          type: 'invalid_id_format',
          source,
          nodeId: node.id,
          message: `ノードの prefecture（${node.prefecture}）がファイルの県コード（${data.prefectureCode}）と一致しません: ${node.id}`,
        });
      }

      if (
        node.x < 0 ||
        node.x > MAP_CANVAS.width ||
        node.y < 0 ||
        node.y > MAP_CANVAS.height
      ) {
        issues.push({
          type: 'out_of_bounds',
          source,
          nodeId: node.id,
          message: `ノード座標が仮想キャンバス範囲外です: ${node.id} (${node.x}, ${node.y})`,
        });
      }
    }

    for (const edge of data.edges) {
      allEdges.push({ source, edge });
    }
  }

  for (const edge of borderLinks.data.edges) {
    allEdges.push({ source: borderLinks.source, edge });
  }

  // 2. 存在しないID参照・自己ループを検査し、有効なエッジ集合を構築
  const validEdges: SourcedEdge[] = [];
  const edgeKeys = new Set<string>();
  const adjacency = new Map<string, Set<string>>();

  for (const id of nodeIds) {
    adjacency.set(id, new Set<string>());
  }

  for (const item of allEdges) {
    const { source, edge } = item;
    let hasError = false;

    if (!nodeIds.has(edge.from)) {
      issues.push({
        type: 'missing_node',
        source,
        edge: { from: edge.from, to: edge.to, type: edge.type },
        message: `存在しない出発ノードIDを参照しています: ${edge.from} -> ${edge.to} (${edge.type})`,
      });
      hasError = true;
    }

    if (!nodeIds.has(edge.to)) {
      issues.push({
        type: 'missing_node',
        source,
        edge: { from: edge.from, to: edge.to, type: edge.type },
        message: `存在しない到着ノードIDを参照しています: ${edge.from} -> ${edge.to} (${edge.type})`,
      });
      hasError = true;
    }

    if (edge.from === edge.to) {
      issues.push({
        type: 'self_loop',
        source,
        edge: { from: edge.from, to: edge.to, type: edge.type },
        message: `自己ループのリンクが存在します: ${edge.from} -> ${edge.to} (${edge.type})`,
      });
      hasError = true;
    }

    if (!hasError) {
      validEdges.push(item);
      edgeKeys.add(edgeKey(edge.from, edge.to, edge.type));
      adjacency.get(edge.from)?.add(edge.to);
      adjacency.get(edge.to)?.add(edge.from);
    }
  }

  // 3. 意図しない片方向リンクを検査（oneWay: true 以外で逆方向が存在しないもの）
  for (const { source, edge } of validEdges) {
    if (edge.oneWay) {
      continue;
    }
    const reverseKey = edgeKey(edge.to, edge.from, edge.type);
    if (!edgeKeys.has(reverseKey)) {
      issues.push({
        type: 'unintended_one_way',
        source,
        edge: { from: edge.from, to: edge.to, type: edge.type },
        message: `意図しない片方向リンクの可能性があります（逆方向なし、oneWay未指定）: ${edge.from} -> ${edge.to} (${edge.type})`,
      });
    }
  }

  // 4. 孤立マス（有効な接続を1本も持たないノード）を検査
  for (const id of nodeIds) {
    const neighbors = adjacency.get(id);
    if (!neighbors || neighbors.size === 0) {
      issues.push({
        type: 'isolated_node',
        source: 'graph',
        nodeId: id,
        message: `孤立したマスが見つかりました（接続なし）: ${id}`,
      });
    }
  }

  // 5. 全体の連結性を検査（隔離された小グループがないか確認）
  const allIdList = [...nodeIds];
  if (allIdList.length > 0) {
    const visited = new Set<string>();
    const queue: string[] = [allIdList[0]];
    visited.add(allIdList[0]);

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const next of adjacency.get(current) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }

    for (const id of allIdList) {
      if (!visited.has(id) && (adjacency.get(id)?.size ?? 0) > 0) {
        issues.push({
          type: 'disconnected_graph',
          source: 'graph',
          nodeId: id,
          message: `基準ノード（${allIdList[0]}）から到達できない別グループに含まれています: ${id}`,
        });
      }
    }
  }

  return {
    nodeCount: nodeIds.size,
    edgeCount: allEdges.length,
    prefectureCount: prefectures.length,
    issues,
    isValid: issues.length === 0,
  };
}

/**
 * src/data/ から県別JSONと県境リンクJSONを読み込んで検証を実行する
 */
export function runValidationFromDisk(dataDir: string): ValidationResult {
  const prefecturesDir = join(dataDir, 'prefectures');
  const prefectureFiles = readdirSync(prefecturesDir)
    .filter((file) => file.endsWith('.json'))
    .sort();

  const prefectures = prefectureFiles.map((file) => {
    const fullPath = join(prefecturesDir, file);
    const raw = readFileSync(fullPath, 'utf-8');
    return {
      source: `prefectures/${file}`,
      data: JSON.parse(raw) as PrefectureData,
    };
  });

  const borderPath = join(dataDir, 'links_border.json');
  const borderRaw = readFileSync(borderPath, 'utf-8');
  const borderLinks = {
    source: 'links_border.json',
    data: JSON.parse(borderRaw) as BorderLinksData,
  };

  return validateMapData(prefectures, borderLinks);
}

/** CLI実行エントリーポイント */
function main(): void {
  const currentDir = dirname(fileURLToPath(import.meta.url));
  const dataDir = resolve(currentDir, '../data');
  const result = runValidationFromDisk(dataDir);

  console.log('=== 九州・沖縄 鉄道すごろく マップデータ検証 ===');
  console.log(
    `県ファイル数: ${result.prefectureCount} / ノード数: ${result.nodeCount} / エッジ数: ${result.edgeCount}`,
  );

  if (result.isValid) {
    console.log('検証結果: OK（エラー 0件）');
    process.exit(0);
  }

  console.error(`検証結果: NG（エラー ${result.issues.length}件）`);
  for (const issue of result.issues) {
    console.error(`- [${issue.type}] (${issue.source}) ${issue.message}`);
  }
  process.exit(1);
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isDirectExecution) {
  main();
}
