// アプリの状態と、状態を変える純粋な関数。DOM にも Tauri にも依存しない。
// 画面を React などに置き換えるときも、このファイルはそのまま使える。

import { FIT, type View } from "./geometry";

export type Layout = 1 | 2 | 4;
/** 負けた画像の扱い。keep = 触らない（既定）、reject = rejected 行き */
export type RejectMode = "keep" | "reject";

export const TILE_COUNT = 4;

export interface State {
  dir: string | null;
  /** 並べ替え済みの画像パス */
  files: string[];
  layout: Layout;
  /** タイルごとの表示中インデックス。常に 4 つ持ち、先頭 layout 個だけを表示する */
  tiles: number[];
  /** アクティブなタイル（キーボード操作の対象） */
  active: number;
  view: View;
  mode: RejectMode;
}

export function initialState(layout: Layout, mode: RejectMode): State {
  return { dir: null, files: [], layout, tiles: [0, 0, 0, 0], active: 0, view: FIT, mode };
}

const lastIndex = (s: State) => Math.max(0, s.files.length - 1);
const clampIndex = (s: State, i: number) => Math.min(Math.max(i, 0), lastIndex(s));

/** 新しい一覧を読み込む。start の画像から順にタイルへ並べる */
export function loaded(s: State, dir: string, files: string[], start: number): Partial<State> {
  const next = { ...s, files };
  const tiles = Array.from({ length: TILE_COUNT }, (_, t) => clampIndex(next, start + t));
  return { dir, files, tiles, active: 0, view: FIT };
}

/** 一つのタイルだけを送る。端では止まる。動けなければ null */
export function step(s: State, tile: number, delta: number): Partial<State> | null {
  const cur = s.tiles[tile];
  const to = clampIndex(s, cur + delta);
  if (to === cur || s.files.length === 0) return null;
  const tiles = s.tiles.slice();
  tiles[tile] = to;
  return { tiles };
}

export function setLayout(s: State, layout: Layout): Partial<State> {
  const tiles = s.tiles.slice();
  // 増えたタイルには、表示中のタイルの続きを出す
  if (layout > s.layout && s.files.length > 0) {
    const shown = tiles.slice(0, s.layout);
    let next = Math.max(...shown) + 1;
    for (let t = s.layout; t < layout; t++) tiles[t] = clampIndex(s, next++);
  }
  return { layout, tiles, active: Math.min(s.active, layout - 1) };
}

export function cycleActive(s: State, delta: number): Partial<State> {
  return { active: (s.active + delta + s.layout) % s.layout };
}

/**
 * files[index] を一覧から外したあとの状態。同じ画像を出していたタイルは次の画像になる。
 * tile（外す操作をしたタイル）には、他のタイルに表示中の画像を飛ばした次の画像を出す。
 * 勝ち残りの画像が隣に出ているとき、同じ画像同士が並ばないようにするため。
 */
export function removed(s: State, index: number, tile: number): Partial<State> {
  const files = s.files.slice();
  files.splice(index, 1);
  const last = Math.max(0, files.length - 1);
  const tiles = s.tiles.map((t) => Math.min(t > index ? t - 1 : t, last));

  const shownElsewhere = new Set(tiles.filter((_, i) => i !== tile && i < s.layout));
  const free = (i: number) => i >= 0 && i <= last && !shownElsewhere.has(i);
  let pick = tiles[tile];
  for (let i = index; i <= last; i++) if (free(i)) { pick = i; break; }
  if (!free(pick)) for (let i = index - 1; i >= 0; i--) if (free(i)) { pick = i; break; }
  tiles[tile] = pick;
  return { files, tiles };
}

/** path を位置 index に戻したあとの状態。tile にその画像を出す */
export function inserted(s: State, index: number, path: string, tile: number): Partial<State> {
  const files = s.files.slice();
  files.splice(index, 0, path);
  const tiles = s.tiles.map((t) => (s.files.length > 0 && t >= index ? t + 1 : t));
  tiles[tile] = index;
  return { files, tiles, active: tile < s.layout ? tile : s.active };
}
