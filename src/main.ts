import "./style.css";

import { open } from "@tauri-apps/plugin-dialog";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";

import { baseName, compareNames, openLocation, rejectFile, restoreFile } from "./api";
import { FIT, panBy, toggleActual, zoomAt, type Box, type View } from "./geometry";
import { errorText, LANGS, setLang, t, translateDom, type LangPref } from "./i18n";
import { bindInput } from "./input";
import * as S from "./state";
import { Viewer } from "./view";

// ---- 設定の保存（このPCのこのアプリだけ） -------------------------------------------

const PREF_KEY = "pairwise.prefs";

interface Prefs {
  layout: S.Layout;
  mode: S.RejectMode;
  lang: LangPref;
}

function loadPrefs(): Prefs {
  let p: Partial<Prefs> = {};
  try {
    p = JSON.parse(localStorage.getItem(PREF_KEY) ?? "{}");
  } catch {
    /* 読めなければ既定値 */
  }
  return {
    layout: [1, 2, 4].includes(p.layout as number) ? (p.layout as S.Layout) : 2,
    mode: p.mode === "reject" ? "reject" : "keep", // 既定は「触らない」
    lang: LANGS.includes(p.lang as never) ? (p.lang as LangPref) : "auto",
  };
}

function savePrefs() {
  try {
    const p: Prefs = { layout: state.layout, mode: state.mode, lang: langPref };
    localStorage.setItem(PREF_KEY, JSON.stringify(p));
  } catch {
    /* 保存できなくても動作には影響しない */
  }
}

// ---- 状態 -------------------------------------------------------------------------

const prefs = loadPrefs();
let langPref: LangPref = prefs.lang;
setLang(langPref);
translateDom();
let state: S.State = S.initialState(prefs.layout, prefs.mode);
const viewer = new Viewer();

function update(patch: Partial<S.State> | null) {
  if (!patch) return;
  state = { ...state, ...patch };
  if ("layout" in patch || "mode" in patch) savePrefs();
  viewer.render(state);
}

function setView(view: View) {
  state = { ...state, view };
  viewer.applyView(state);
}

/** キーボード操作で使う基準のタイル。アクティブなタイルの画像がまだなければ他のタイル */
function refBox(): Box | null {
  const order = [state.active, ...Array.from({ length: state.layout }, (_, i) => i)];
  for (const i of order) {
    const b = viewer.box(i);
    if (b) return b;
  }
  return null;
}

// ---- 操作 -------------------------------------------------------------------------

/** rejected への移動と取り消しの履歴 */
const undoStack: { src: string; dest: string; tile: number }[] = [];
let busy = false;

const actions = {
  async openPath(path: string) {
    try {
      const listing = await openLocation(path);
      const files = listing.files.sort(compareNames);
      const start = Math.max(0, files.indexOf(path));
      if (listing.dir !== state.dir) undoStack.length = 0;
      update(S.loaded(state, listing.dir, files, start));
      // タスクバーに出る名前
      getCurrentWindow().setTitle(`${baseName(listing.dir)} — Pairwise`).catch(() => {});
    } catch (e) {
      viewer.toast(t("toast.cannotOpen", { error: errorText(e) }), "error");
    }
  },

  async chooseFolder() {
    const dir = await open({ directory: true, multiple: false, defaultPath: state.dir ?? undefined });
    if (typeof dir === "string") await actions.openPath(dir);
  },

  step(tile: number, delta: number) {
    if (state.files.length === 0) return;
    const patch = S.step(state, tile, delta);
    if (patch) update(patch);
    else viewer.toast(t(delta > 0 ? "toast.last" : "toast.first"));
  },

  activate(tile: number) {
    if (tile !== state.active) update({ active: tile });
  },

  cycleActive(delta: number) {
    if (state.files.length > 0 && state.layout > 1) update(S.cycleActive(state, delta));
  },

  setLayout(layout: S.Layout) {
    if (layout !== state.layout) update(S.setLayout(state, layout));
  },

  setMode(mode: S.RejectMode) {
    if (mode === state.mode) return;
    update({ mode });
    viewer.toast(t(mode === "reject" ? "toast.rejectOn" : "toast.rejectOff"));
  },

  zoomAt(tile: number, factor: number, px?: number, py?: number) {
    const b = viewer.box(tile);
    if (b) setView(zoomAt(b, state.view, factor, px, py));
  },

  zoom(factor: number) {
    const b = refBox();
    if (b) setView(zoomAt(b, state.view, factor));
  },

  panIn(tile: number, dx: number, dy: number) {
    const b = viewer.box(tile);
    if (b) setView(panBy(b, state.view, dx, dy));
  },

  /** スクロールと同じ向きに、タイルの大きさに対する割合 (dx, dy) だけ見る位置を動かす */
  pan(dx: number, dy: number) {
    const b = refBox();
    if (b) setView(panBy(b, state.view, -dx * b.tw, -dy * b.th));
  },

  fit() {
    setView(FIT);
  },

  toggleActualAt(tile: number, px: number, py: number) {
    const b = viewer.box(tile);
    if (b) setView(toggleActual(b, state.view, px, py));
  },

  toggleActual() {
    const b = viewer.box(state.active) ?? refBox();
    if (b) setView(toggleActual(b, state.view));
  },

  async reject() {
    if (state.files.length === 0 || busy) return;
    if (state.mode !== "reject") {
      viewer.toast(t("toast.rejectDisabled"));
      return;
    }
    const tile = state.active;
    const index = state.tiles[tile];
    const src = state.files[index];
    busy = true;
    try {
      const dest = await rejectFile(src);
      undoStack.push({ src, dest, tile });
      viewer.forget(src);
      // 待っている間に一覧が変わっていないか、位置を取り直す
      const now = state.files.indexOf(src);
      if (now >= 0) update(S.removed(state, now, tile));
      viewer.toast(t("toast.moved", { name: baseName(dest) }));
    } catch (e) {
      viewer.toast(t("toast.moveFailed", { error: errorText(e) }), "error");
    } finally {
      busy = false;
    }
  },

  async undo() {
    const last = undoStack.at(-1);
    if (!last) {
      viewer.toast(t("toast.nothingToUndo"));
      return;
    }
    if (busy) return;
    busy = true;
    try {
      await restoreFile(last.dest, last.src);
      undoStack.pop();
      const pos = state.files.findIndex((f) => compareNames(f, last.src) > 0);
      const index = pos < 0 ? state.files.length : pos;
      update(S.inserted(state, index, last.src, last.tile));
      viewer.toast(t("toast.restored", { name: baseName(last.src) }));
    } catch (e) {
      viewer.toast(t("toast.restoreFailed", { error: errorText(e) }), "error");
    } finally {
      busy = false;
    }
  },

  async toggleFullscreen() {
    const w = getCurrentWindow();
    const next = !(await w.isFullscreen());
    await w.setFullscreen(next);
    document.body.classList.toggle("fullscreen", next);
  },

  get langPref() {
    return langPref;
  },

  setLang(pref: LangPref) {
    langPref = pref;
    setLang(pref);
    savePrefs();
    translateDom();
    viewer.render(state);
  },

  minimize() {
    getCurrentWindow().minimize();
  },

  toggleMaximize() {
    getCurrentWindow().toggleMaximize();
  },

  close() {
    getCurrentWindow().close();
  },
};

export type Actions = typeof actions;

// ---- 起動 -------------------------------------------------------------------------

bindInput(viewer, actions, () => state);

getCurrentWebview().onDragDropEvent((ev) => {
  const p = ev.payload;
  if (p.type === "enter" || p.type === "over") viewer.setDropping(true);
  else if (p.type === "leave") viewer.setDropping(false);
  else if (p.type === "drop") {
    viewer.setDropping(false);
    if (p.paths.length > 0) actions.openPath(p.paths[0]);
  }
});

// 最大化しているかどうかで、ボタンの図柄と説明を変える
async function syncMaximized() {
  const max = await getCurrentWindow().isMaximized();
  const b = document.querySelector<HTMLElement>('[data-win="maximize"]')!;
  document.body.classList.toggle("maximized", max);
  b.dataset.i18nTitle = max ? "win.restore" : "win.maximize";
  b.title = t(max ? "win.restore" : "win.maximize");
}
getCurrentWindow().onResized(() => syncMaximized());
syncMaximized();

viewer.render(state);
