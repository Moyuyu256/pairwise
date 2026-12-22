// Rust 側（src-tauri/src/lib.rs）のコマンドを呼ぶ薄い層

import { convertFileSrc, invoke } from "@tauri-apps/api/core";

export interface Listing {
  dir: string;
  files: string[];
}

/** フォルダ、または画像のパスを渡すと、そのフォルダ直下の画像一覧を返す */
export const openLocation = (path: string) => invoke<Listing>("open_location", { path });

/** rejected フォルダへ移し、移動先のパスを返す */
export const rejectFile = (path: string) => invoke<string>("reject", { path });

/** rejected から元の場所へ戻す */
export const restoreFile = (from: string, to: string) => invoke<void>("restore", { from, to });

export const fileUrl = (path: string) => convertFileSrc(path);

export const baseName = (path: string) => path.split(/[\\/]/).pop() ?? path;

const collator = new Intl.Collator("ja", { numeric: true, sensitivity: "base" });

/** エクスプローラーに近い並び（数字は数として比べる） */
export const compareNames = (a: string, b: string) => collator.compare(baseName(a), baseName(b));
