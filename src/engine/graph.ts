import type { BorderLinksData, MapEdge, MapNode, PrefectureData } from '../types';

/** 描画用の無向エッジペア（重複排除済み） */
export interface UndirectedEdge {
  from: MapNode;
  to: MapNode;
  edge: MapEdge;
}

/** 福岡県データを中心に扱う純粋なグラフ構造 */
export interface MapGraph {
  readonly nodes: ReadonlyMap<string, MapNode>;
  readonly propertyNodes: readonly MapNode[];
  readonly undirectedEdges: readonly UndirectedEdge[];
  getNode(id: string): MapNode | undefined;
  getAllNodes(): MapNode[];
  getNeighbors(id: string): string[];
  /**
   * 隣接ノードのうち、実際に1歩進める候補一覧を返す。
   * 直前マスへの逆走は原則禁止し、行き止まり（他に候補がない）場合のみ折り返しを許可する。
   */
  getNextStepCandidates(currentId: string, prevId: string | null): string[];
  /** BFSによる最短マス数（同一ノードは0、到達不能はnull） */
  getShortestDistance(fromId: string, toId: string): number | null;
  /**
   * 残り歩数でちょうど止まれるマスID一覧を返す（いけるかな）。
   * 実際の移動ルール（直前マス逆走禁止・行き止まり折り返し許可）と一致させる。
   */
  getReachableExactNodes(
    startId: string,
    steps: number,
    prevId?: string | null,
  ): string[];
}

/**
 * 複数の県別データJSONと県境リンクJSONを統合してグラフ構造を構築する。
 * 読み込み対象ノードに存在しないIDを参照するエッジ（未収録県への仮リンク等）は無視する。
 */
export function createCombinedGraph(
  prefectures: readonly PrefectureData[],
  borderLinks: BorderLinksData,
): MapGraph {
  const combinedNodes: MapNode[] = [];
  const combinedEdges: MapEdge[] = [];

  for (const pref of prefectures) {
    combinedNodes.push(...pref.nodes);
    combinedEdges.push(...pref.edges);
  }
  combinedEdges.push(...borderLinks.edges);

  return createPrefectureGraph({
    prefectureCode: prefectures[0]?.prefectureCode ?? 'fk',
    prefectureName: '九州北部（福岡・佐賀・大分）',
    nodes: combinedNodes,
    edges: combinedEdges,
  });
}

/**
 * 県別データJSONからグラフ構造を構築する。
 * 読み込み対象ノードに存在しないIDを参照するエッジ（他県への仮リンクなど）は無視する。
 */
export function createPrefectureGraph(data: PrefectureData): MapGraph {
  const nodes = new Map<string, MapNode>();
  const adjacency = new Map<string, Set<string>>();

  for (const node of data.nodes) {
    nodes.set(node.id, node);
    adjacency.set(node.id, new Set<string>());
  }

  const undirectedEdges: UndirectedEdge[] = [];
  const seenUndirectedKeys = new Set<string>();

  for (const edge of data.edges) {
    const fromNode = nodes.get(edge.from);
    const toNode = nodes.get(edge.to);

    // 対象データ外のノードを参照するリンク（県境仮リンク等）は安全に無視する
    if (!fromNode || !toNode || edge.from === edge.to) {
      continue;
    }

    adjacency.get(edge.from)?.add(edge.to);
    if (!edge.oneWay) {
      adjacency.get(edge.to)?.add(edge.from);
    }

    const pairKey =
      edge.from < edge.to
        ? `${edge.from}::${edge.to}::${edge.type}`
        : `${edge.to}::${edge.from}::${edge.type}`;
    if (!seenUndirectedKeys.has(pairKey)) {
      seenUndirectedKeys.add(pairKey);
      undirectedEdges.push({ from: fromNode, to: toNode, edge });
    }
  }

  const propertyNodes = [...nodes.values()].filter((n) => n.type === 'property');

  const getNeighbors = (id: string): string[] => {
    const set = adjacency.get(id);
    return set ? [...set] : [];
  };

  const getNextStepCandidates = (
    currentId: string,
    prevId: string | null,
  ): string[] => {
    const neighbors = getNeighbors(currentId);
    if (neighbors.length === 0) {
      return [];
    }
    if (!prevId) {
      return neighbors;
    }
    const forwardOnly = neighbors.filter((nextId) => nextId !== prevId);
    // 行き止まりで他に選択肢がない場合のみ折り返しを許可する
    return forwardOnly.length > 0 ? forwardOnly : neighbors;
  };

  const getShortestDistance = (fromId: string, toId: string): number | null => {
    if (!nodes.has(fromId) || !nodes.has(toId)) {
      return null;
    }
    if (fromId === toId) {
      return 0;
    }

    const visited = new Set<string>([fromId]);
    const queue: Array<{ id: string; dist: number }> = [{ id: fromId, dist: 0 }];

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const nextId of getNeighbors(current.id)) {
        if (nextId === toId) {
          return current.dist + 1;
        }
        if (!visited.has(nextId)) {
          visited.add(nextId);
          queue.push({ id: nextId, dist: current.dist + 1 });
        }
      }
    }

    return null;
  };

  const getReachableExactNodes = (
    startId: string,
    steps: number,
    prevId: string | null = null,
  ): string[] => {
    if (!nodes.has(startId) || steps < 0) {
      return [];
    }
    if (steps === 0) {
      return [startId];
    }

    // BFSで層ごとに (現在マス, 直前マス) の状態を重複排除しながら展開する
    let frontier = new Map<string, { id: string; prev: string | null }>();
    frontier.set(`${startId}::${prevId ?? ''}`, { id: startId, prev: prevId });

    for (let step = 0; step < steps; step++) {
      const nextFrontier = new Map<string, { id: string; prev: string | null }>();
      for (const state of frontier.values()) {
        for (const nextId of getNextStepCandidates(state.id, state.prev)) {
          const key = `${nextId}::${state.id}`;
          if (!nextFrontier.has(key)) {
            nextFrontier.set(key, { id: nextId, prev: state.id });
          }
        }
      }
      frontier = nextFrontier;
      if (frontier.size === 0) {
        return [];
      }
    }

    const reachable = new Set<string>();
    for (const state of frontier.values()) {
      reachable.add(state.id);
    }
    return [...reachable];
  };

  return {
    nodes,
    propertyNodes,
    undirectedEdges,
    getNode: (id: string) => nodes.get(id),
    getAllNodes: () => [...nodes.values()],
    getNeighbors,
    getNextStepCandidates,
    getShortestDistance,
    getReachableExactNodes,
  };
}
