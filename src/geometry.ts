// ズームとパンの計算。DOM に依存しない。
//
// 表示状態 View は全タイルで共有する。
//   k: フィット表示に対する倍率（1 = フィット）
//   u, v: タイル中央に来る画像上の点（画像の幅・高さに対する 0〜1 の割合）
// 割合で持つので、解像度の違う画像を並べても同じ箇所が中央に来る。

export interface View {
  k: number;
  u: number;
  v: number;
}

/** タイルの大きさ (tw, th) と画像の実寸 (W, H) */
export interface Box {
  tw: number;
  th: number;
  W: number;
  H: number;
}

export const FIT: View = { k: 1, u: 0.5, v: 0.5 };

const MIN_K = 0.1;
/** 画面 1px に対して画像 1px を何倍まで拡大してよいか */
const MAX_PIXEL_SCALE = 64;
const EPS = 1e-6;

export function fitScale(b: Box): number {
  return Math.min(b.tw / b.W, b.th / b.H);
}

/** 画像の表示倍率 s と、タイル内での左上位置 (x, y) */
export function place(b: Box, v: View): { s: number; x: number; y: number } {
  const s = fitScale(b) * v.k;
  return { s, x: b.tw / 2 - v.u * b.W * s, y: b.th / 2 - v.v * b.H * s };
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(Math.max(n, lo), hi);
}

function clampView(b: Box, v: View): View {
  const maxK = Math.max(1, MAX_PIXEL_SCALE / fitScale(b));
  return { k: clamp(v.k, MIN_K, maxK), u: clamp(v.u, 0, 1), v: clamp(v.v, 0, 1) };
}

/** タイル内の点 (px, py) を動かさずに倍率を factor 倍する */
export function zoomAt(b: Box, v: View, factor: number, px = b.tw / 2, py = b.th / 2): View {
  const f = fitScale(b);
  const s0 = f * v.k;
  const k = clampView(b, { ...v, k: v.k * factor }).k;
  const s1 = f * k;
  const dx = px - b.tw / 2;
  const dy = py - b.th / 2;
  const nx = v.u + dx / (b.W * s0);
  const ny = v.v + dy / (b.H * s0);
  return clampView(b, { k, u: nx - dx / (b.W * s1), v: ny - dy / (b.H * s1) });
}

/** 画面上で (dx, dy) ピクセル動かす */
export function panBy(b: Box, v: View, dx: number, dy: number): View {
  const s = fitScale(b) * v.k;
  return clampView(b, { k: v.k, u: v.u - dx / (b.W * s), v: v.v - dy / (b.H * s) });
}

export function isActualSize(b: Box, v: View): boolean {
  return Math.abs(fitScale(b) * v.k - 1) < 1e-3;
}

/** 等倍ならフィットへ、それ以外なら (px, py) を中心に等倍へ */
export function toggleActual(b: Box, v: View, px?: number, py?: number): View {
  if (isActualSize(b, v)) return FIT;
  const target = 1 / fitScale(b);
  return zoomAt(b, v, target / v.k, px, py);
}

export function sameView(a: View, b: View): boolean {
  return Math.abs(a.k - b.k) < EPS && Math.abs(a.u - b.u) < EPS && Math.abs(a.v - b.v) < EPS;
}
