// マウスとキーボードの入力を、操作（Actions）に読み替える

import { LANG_NAMES, LANGS, t, type LangPref } from "./i18n";
import type { Actions } from "./main";
import type { Layout, State } from "./state";
import type { Viewer } from "./view";

/** 押してから離すまでにこれ以上動いたらドラッグ（パン）とみなす */
const DRAG_THRESHOLD = 5;
const KEY_ZOOM = 1.25;
const KEY_PAN = 0.1;
/** マウスを動かさないまま、この時間がたつと下部のバーを隠す */
const IDLE_MS = 2000;

export function bindInput(viewer: Viewer, act: Actions, getState: () => State) {
  bindMouse(viewer, act);
  bindKeyboard(act, getState);
  bindToolbar(act);
  bindIdle(getState);
}

function bindMouse(viewer: Viewer, act: Actions) {
  viewer.tiles.forEach((tile, i) => {
    const el = tile.el;
    let drag: { id: number; x0: number; y0: number; x: number; y: number; moved: boolean } | null = null;

    const local = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width };
    };

    el.addEventListener("pointerdown", (e) => {
      if (e.button === 1) {
        // 中クリック: フィットと等倍の切り替え
        e.preventDefault();
        act.activate(i);
        const p = local(e);
        act.toggleActualAt(i, p.x, p.y);
        return;
      }
      if (e.button !== 0) return;
      act.activate(i);
      el.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false };
    });

    el.addEventListener("pointermove", (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) >= DRAG_THRESHOLD) {
        drag.moved = true;
        viewer.setPanning(true);
        // しきい値までに動いた分もまとめてパンする
        drag.x = drag.x0;
        drag.y = drag.y0;
      }
      if (drag.moved) {
        act.panIn(i, e.clientX - drag.x, e.clientY - drag.y);
        drag.x = e.clientX;
        drag.y = e.clientY;
      }
    });

    const end = (e: PointerEvent, cancelled: boolean) => {
      if (!drag || e.pointerId !== drag.id) return;
      const wasClick = !drag.moved && !cancelled;
      drag = null;
      viewer.setPanning(false);
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      if (wasClick) {
        const p = local(e);
        act.step(i, p.x >= p.w / 2 ? 1 : -1);
      }
    };
    el.addEventListener("pointerup", (e) => end(e, false));
    el.addEventListener("pointercancel", (e) => end(e, true));

    // 中クリックの自動スクロールを止める
    el.addEventListener("mousedown", (e) => e.button === 1 && e.preventDefault());

    el.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        act.activate(i);
        const unit = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 800 : 1;
        const factor = Math.exp(-e.deltaY * unit * 0.0015);
        const p = local(e);
        act.zoomAt(i, factor, p.x, p.y);
      },
      { passive: false },
    );
  });

  // 画像のドラッグ（ブラウザ標準）と右クリックメニューを止める
  document.addEventListener("dragstart", (e) => e.preventDefault());
  document.addEventListener("contextmenu", (e) => e.preventDefault());
}

function bindKeyboard(act: Actions, getState: () => State) {
  window.addEventListener("keydown", (e) => {
    const s = getState();
    const ctrl = e.ctrlKey || e.metaKey;
    const code = e.code;

    // 押しっぱなしで繰り返してよいのは、送り・ズーム・パンだけ
    const repeatable =
      code.startsWith("Arrow") ||
      ["NumpadAdd", "NumpadSubtract", "Minus", "Equal", "Semicolon"].includes(code);
    if (e.repeat && !repeatable) {
      if (code === "Tab") e.preventDefault();
      return;
    }

    let handled = true;
    if (ctrl && code === "KeyZ") act.undo();
    else if (ctrl) handled = false;
    else if (e.shiftKey && code === "ArrowRight") act.pan(KEY_PAN, 0);
    else if (e.shiftKey && code === "ArrowLeft") act.pan(-KEY_PAN, 0);
    else if (e.shiftKey && code === "ArrowUp") act.pan(0, -KEY_PAN);
    else if (e.shiftKey && code === "ArrowDown") act.pan(0, KEY_PAN);
    else if (code === "ArrowRight") act.step(s.active, 1);
    else if (code === "ArrowLeft") act.step(s.active, -1);
    else if (code === "Tab") act.cycleActive(e.shiftKey ? -1 : 1);
    else if (code === "Digit1" || code === "Numpad1") act.setLayout(1);
    else if (code === "Digit2" || code === "Numpad2") act.setLayout(2);
    else if (code === "Digit4" || code === "Numpad4") act.setLayout(4);
    else if (code === "Digit0" || code === "Numpad0") act.fit();
    // + は US 配列で = のキー、JIS 配列で ; のキー
    else if (code === "NumpadAdd" || code === "Equal" || code === "Semicolon" || e.key === "+")
      act.zoom(KEY_ZOOM);
    else if (code === "NumpadSubtract" || code === "Minus" || e.key === "-") act.zoom(1 / KEY_ZOOM);
    else if (code === "KeyZ") act.toggleActual();
    else if (code === "KeyX" || code === "Delete") act.reject();
    else if (code === "KeyF") act.toggleFullscreen();
    else handled = false;

    if (handled) e.preventDefault();
  });
}

function bindToolbar(act: Actions) {
  const click = (sel: string, fn: (el: HTMLElement) => void) => {
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      el.addEventListener("click", () => {
        fn(el);
        el.blur(); // フォーカスを残すと Space や Enter が効いてしまう
      });
    }
  };
  click("[data-open]", () => act.chooseFolder());
  click("[data-layout]", (el) => act.setLayout(Number(el.dataset.layout) as Layout));
  click('[data-win="minimize"]', () => act.minimize());
  click('[data-win="maximize"]', () => act.toggleMaximize());
  click('[data-win="close"]', () => act.close());

  const toggle = document.querySelector<HTMLInputElement>("#reject-toggle")!;
  toggle.addEventListener("change", () => {
    act.setMode(toggle.checked ? "reject" : "keep");
    toggle.blur();
  });

  // 言語メニュー
  const btn = document.querySelector<HTMLElement>("#lang-btn")!;
  const menu = document.querySelector<HTMLElement>("#lang-menu")!;
  const close = () => (menu.hidden = true);
  const openMenu = () => {
    const items: [LangPref, string][] = [
      ["auto", t("bar.langAuto")],
      ...LANGS.map((l): [LangPref, string] => [l, LANG_NAMES[l]]),
    ];
    menu.replaceChildren(
      ...items.map(([pref, label]) => {
        const b = document.createElement("button");
        b.tabIndex = -1;
        b.textContent = label;
        // 漢字の字形をその言語に合わせる（简体中文を日本語の字形で出さない）
        if (pref !== "auto") b.lang = pref;
        b.classList.toggle("on", pref === act.langPref);
        b.addEventListener("click", () => {
          act.setLang(pref);
          close();
        });
        return b;
      }),
    );
    menu.hidden = false;
  };
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    btn.blur();
    if (menu.hidden) openMenu();
    else close();
  });
  document.addEventListener("pointerdown", (e) => {
    if (!menu.hidden && !menu.contains(e.target as Node) && !btn.contains(e.target as Node)) close();
  });
  window.addEventListener("keydown", (e) => {
    if (!menu.hidden && e.code === "Escape") close();
  });
}

/** マウスを動かさないと下部のバーを隠す。バーに触れている間とメニューを開いている間は隠さない */
function bindIdle(getState: () => State) {
  const body = document.body;
  const dock = document.querySelector<HTMLElement>("#dock")!;
  const menu = document.querySelector<HTMLElement>("#lang-menu")!;
  let timer = 0;

  const schedule = () => {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      const busy = dock.matches(":hover") || !menu.hidden || getState().files.length === 0;
      if (busy) schedule();
      else body.classList.add("ui-idle");
    }, IDLE_MS);
  };

  window.addEventListener("pointermove", () => {
    body.classList.remove("ui-idle");
    schedule();
  });
  // マウスがウィンドウの外へ出たら、すぐに隠す
  document.documentElement.addEventListener("pointerleave", () => {
    if (menu.hidden && getState().files.length > 0) body.classList.add("ui-idle");
  });
  schedule();
}
