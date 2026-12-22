// 画面の組み立てと描画。状態（State）を受け取って DOM を合わせるだけで、状態は変えない。

import { baseName, fileUrl } from "./api";
import { lang, t as tr } from "./i18n";
import { place, type Box } from "./geometry";
import { TILE_COUNT, type State } from "./state";

interface Tile {
  el: HTMLElement;
  frame: HTMLElement;
  img: HTMLImageElement | null;
  path: string | null;
  W: number;
  H: number;
  name: HTMLElement;
  counter: HTMLElement;
  message: HTMLElement;
  token: number;
}

const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

/** 先読みした画像。同じ画像を繰り返し開くときにデコードを省く */
class ImageCache {
  private map = new Map<string, Promise<HTMLImageElement>>();
  constructor(private limit: number) {}

  get(path: string): Promise<HTMLImageElement> {
    let p = this.map.get(path);
    if (p) {
      this.map.delete(path); // 最近使ったものを末尾へ
    } else {
      const img = new Image();
      img.decoding = "async";
      img.draggable = false;
      img.src = fileUrl(path);
      p = img.decode().then(() => img);
      p.catch(() => this.map.delete(path));
    }
    this.map.set(path, p);
    while (this.map.size > this.limit) {
      this.map.delete(this.map.keys().next().value!);
    }
    return p;
  }

  forget(path: string) {
    this.map.delete(path);
  }
}

export class Viewer {
  readonly stage = $<HTMLElement>("#stage");
  readonly tiles: Tile[] = [];
  private cache = new ImageCache(24);
  private toastTimer = 0;
  private last: State | null = null;

  constructor() {
    for (let i = 0; i < TILE_COUNT; i++) this.tiles.push(this.createTile(i));
    new ResizeObserver(() => this.last && this.applyView(this.last)).observe(this.stage);
  }

  private createTile(i: number): Tile {
    const el = document.createElement("div");
    el.className = "tile";
    el.dataset.index = String(i);
    el.innerHTML = `
      <div class="frame"></div>
      <div class="hint hint-prev" aria-hidden="true"></div>
      <div class="hint hint-next" aria-hidden="true"></div>
      <div class="message"></div>
      <div class="caption"><span class="name"></span><span class="counter"></span></div>`;
    this.stage.appendChild(el);
    return {
      el,
      frame: el.querySelector(".frame")!,
      img: null,
      path: null,
      W: 0,
      H: 0,
      name: el.querySelector(".name")!,
      counter: el.querySelector(".counter")!,
      message: el.querySelector(".message")!,
      token: 0,
    };
  }

  /** タイル i の寸法と、表示中の画像の実寸。画像がまだなければ null */
  box(i: number): Box | null {
    const t = this.tiles[i];
    if (!t.img || !t.W) return null;
    const r = t.el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return { tw: r.width, th: r.height, W: t.W, H: t.H };
  }

  render(s: State) {
    this.last = s;
    const hasFiles = s.files.length > 0;
    document.body.classList.toggle("empty", !hasFiles);
    $("#empty").hidden = hasFiles;
    $("#empty-sub").textContent = tr(s.dir && !hasFiles ? "app.noImages" : "app.orDrop");
    $("#lang-code").textContent = { ja: "JA", en: "EN", "zh-CN": "中" }[lang()];

    this.stage.dataset.layout = String(s.layout);
    $("#folder").textContent = s.dir ? baseName(s.dir) : "";
    $("#folder").title = s.dir ?? "";
    for (const b of document.querySelectorAll<HTMLButtonElement>("[data-layout]")) {
      b.classList.toggle("on", Number(b.dataset.layout) === s.layout);
    }
    $<HTMLInputElement>("#reject-toggle").checked = s.mode === "reject";

    this.tiles.forEach((t, i) => {
      const visible = hasFiles && i < s.layout;
      t.el.hidden = !visible;
      t.el.classList.toggle("active", visible && s.layout > 1 && i === s.active);
      if (!visible) return;
      const idx = s.tiles[i];
      const path = s.files[idx];
      t.counter.textContent = `${idx + 1} / ${s.files.length}`;
      if (path !== t.path) this.load(t, path);
    });

    // 送り先を先読みしておく
    if (hasFiles) {
      for (let i = 0; i < s.layout; i++) {
        for (const d of [1, -1, 2]) {
          const p = s.files[s.tiles[i] + d];
          if (p) this.cache.get(p).catch(() => {});
        }
      }
    }
    this.applyView(s);
  }

  private async load(t: Tile, path: string) {
    t.path = path;
    t.name.textContent = baseName(path);
    t.name.title = path;
    const token = ++t.token;
    try {
      const img = await this.cache.get(path);
      if (token !== t.token) return;
      // 同じ画像要素を複数のタイルで使い回さないよう複製する
      const shown = img.cloneNode() as HTMLImageElement;
      t.frame.replaceChildren(shown);
      t.img = shown;
      t.W = img.naturalWidth;
      t.H = img.naturalHeight;
      t.message.textContent = "";
    } catch {
      if (token !== t.token) return;
      this.cache.forget(path);
      t.frame.replaceChildren();
      t.img = null;
      t.W = t.H = 0;
      t.message.textContent = tr("app.cannotDisplay");
    }
    if (this.last) this.applyView(this.last);
  }

  /** 共有の表示状態を、各タイルの画像に当てはめる */
  applyView(s: State) {
    for (let i = 0; i < s.layout; i++) {
      const t = this.tiles[i];
      const b = this.box(i);
      if (!b || !t.img) continue;
      const { s: scale, x, y } = place(b, s.view);
      t.img.style.width = `${b.W}px`;
      t.img.style.height = `${b.H}px`;
      t.img.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
      t.img.classList.toggle("pixelated", scale >= 4);
    }
    const ab = this.box(s.active);
    $("#zoom").textContent = ab ? `${Math.round(place(ab, s.view).s * 100)}%` : "";
  }

  forget(path: string) {
    this.cache.forget(path);
  }

  setDropping(on: boolean) {
    document.body.classList.toggle("dropping", on);
  }

  setPanning(on: boolean) {
    document.body.classList.toggle("panning", on);
  }

  toast(text: string, kind: "info" | "error" = "info") {
    const el = $("#toast");
    el.textContent = text;
    el.dataset.kind = kind;
    el.classList.add("show");
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => el.classList.remove("show"), kind === "error" ? 4000 : 2200);
  }
}
