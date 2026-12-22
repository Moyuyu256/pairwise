// 画面に出す文言と翻訳。キーを足すときは 3 言語すべてに足す（型で漏れを検出する）。

export type Lang = "ja" | "en" | "zh-CN";
/** auto = OS（WebView）の言語に合わせる */
export type LangPref = Lang | "auto";

export const LANGS: Lang[] = ["ja", "en", "zh-CN"];

/** 言語メニューに出す名前。各言語の自称で書く */
export const LANG_NAMES: Record<Lang, string> = {
  ja: "日本語",
  en: "English",
  "zh-CN": "简体中文",
};

const ja = {
  "app.open": "開く",
  "app.openFolder": "フォルダを開く",
  "app.orDrop": "または、画像をここへドロップ",
  "app.noImages": "このフォルダには対応する画像がありません",
  "app.dropOverlay": "ドロップしてフォルダを開く",
  "app.cannotDisplay": "この画像は表示できません",

  "help.click": "クリック",
  "help.clickDesc": "右半分で次の画像、左半分で前の画像",
  "help.dragWheel": "ドラッグ / ホイール",
  "help.dragWheelDesc": "パン / ズーム（全タイル連動）",
  "help.layoutDesc": "タイル枚数",
  "help.tabDesc": "操作するタイルを切り替え",

  "bar.layout": "{n} 枚（キー {n}）",
  "bar.zoom": "表示倍率（0 でフィット、Z で等倍）",
  "bar.reject": "rejected に移動",
  "bar.rejectTitle": "オンのとき、X / Delete で画像を rejected フォルダへ移動します",
  "bar.language": "表示言語",
  "bar.langAuto": "自動（OS に合わせる）",

  "win.minimize": "最小化",
  "win.maximize": "最大化",
  "win.restore": "元に戻す（縮小）",
  "win.close": "閉じる",

  "toast.last": "最後の画像です",
  "toast.first": "最初の画像です",
  "toast.rejectOn": "X / Delete で画像を rejected フォルダへ移動します",
  "toast.rejectOff": "ファイルは移動されません",
  "toast.rejectDisabled": "「rejected に移動」がオフのため、ファイルは移動されません",
  "toast.moved": "rejected へ移動しました: {name}（Ctrl+Z で元に戻せます）",
  "toast.moveFailed": "移動できませんでした: {error}",
  "toast.nothingToUndo": "取り消せる操作はありません",
  "toast.restored": "元に戻しました: {name}",
  "toast.restoreFailed": "元に戻せませんでした: {error}",
  "toast.cannotOpen": "開けませんでした: {error}",

  "err.not_found": "ファイルが見つかりません: {path}",
  "err.no_parent": "親フォルダがありません: {path}",
  "err.unreadable": "読み込めません: {path}（{detail}）",
  "err.mkdir_failed": "rejected フォルダを作成できません（{detail}）",
  "err.move_failed": "移動できません（{detail}）",
  "err.origin_exists": "元の場所に同名のファイルがあります: {path}",
  "err.scope_failed": "このフォルダへのアクセス許可を取得できません（{detail}）",
};

export type Key = keyof typeof ja;

const en: Record<Key, string> = {
  "app.open": "Open",
  "app.openFolder": "Open folder",
  "app.orDrop": "or drop an image here",
  "app.noImages": "No supported images in this folder",
  "app.dropOverlay": "Drop to open this folder",
  "app.cannotDisplay": "This image cannot be displayed",

  "help.click": "Click",
  "help.clickDesc": "Right half for the next image, left half for the previous image",
  "help.dragWheel": "Drag / Wheel",
  "help.dragWheelDesc": "Pan / Zoom (all tiles together)",
  "help.layoutDesc": "Number of tiles",
  "help.tabDesc": "Switch the active tile",

  "bar.layout": "{n} tile(s) (key {n})",
  "bar.zoom": "Zoom (0 to fit, Z for actual size)",
  "bar.reject": "Move to rejected",
  "bar.rejectTitle": "When enabled, X / Delete moves the image to the rejected folder",
  "bar.language": "Language",
  "bar.langAuto": "Auto (system)",

  "win.minimize": "Minimize",
  "win.maximize": "Maximize",
  "win.restore": "Restore",
  "win.close": "Close",

  "toast.last": "This is the last image",
  "toast.first": "This is the first image",
  "toast.rejectOn": "X / Delete will move images to the rejected folder",
  "toast.rejectOff": "Files will not be moved",
  "toast.rejectDisabled": "“Move to rejected” is off, so no files were moved",
  "toast.moved": "Moved to rejected: {name} — Ctrl+Z to undo",
  "toast.moveFailed": "Could not move the file: {error}",
  "toast.nothingToUndo": "Nothing to undo",
  "toast.restored": "Restored: {name}",
  "toast.restoreFailed": "Could not restore the file: {error}",
  "toast.cannotOpen": "Could not open: {error}",

  "err.not_found": "File not found: {path}",
  "err.no_parent": "No parent folder: {path}",
  "err.unreadable": "Cannot read {path} ({detail})",
  "err.mkdir_failed": "Could not create the rejected folder ({detail})",
  "err.move_failed": "Could not move the file ({detail})",
  "err.origin_exists": "A file with the same name is already in the original folder: {path}",
  "err.scope_failed": "Could not obtain permission to access this folder ({detail})",
};

const zh: Record<Key, string> = {
  "app.open": "打开",
  "app.openFolder": "打开文件夹",
  "app.orDrop": "或将图片拖放到此处",
  "app.noImages": "此文件夹中没有支持的图片",
  "app.dropOverlay": "拖放以打开此文件夹",
  "app.cannotDisplay": "无法显示此图片",

  "help.click": "点击",
  "help.clickDesc": "右半边显示下一张图片，左半边显示上一张图片",
  "help.dragWheel": "拖动 / 滚轮",
  "help.dragWheelDesc": "平移 / 缩放（所有图块同步）",
  "help.layoutDesc": "图块数量",
  "help.tabDesc": "切换当前操作的图块",

  "bar.layout": "{n} 个图块（按键 {n}）",
  "bar.zoom": "缩放比例（0 适合窗口，Z 原始大小）",
  "bar.reject": "移至 rejected",
  "bar.rejectTitle": "开启后，按 X / Delete 将图片移至 rejected 文件夹",
  "bar.language": "显示语言",
  "bar.langAuto": "自动（跟随系统）",

  "win.minimize": "最小化",
  "win.maximize": "最大化",
  "win.restore": "向下还原",
  "win.close": "关闭",

  "toast.last": "已是最后一张图片",
  "toast.first": "已是第一张图片",
  "toast.rejectOn": "按 X / Delete 可将图片移至 rejected 文件夹",
  "toast.rejectOff": "文件将不会被移动",
  "toast.rejectDisabled": "“移至 rejected”已关闭，文件未被移动",
  "toast.moved": "已移至 rejected：{name}　按 Ctrl+Z 撤销",
  "toast.moveFailed": "无法移动文件：{error}",
  "toast.nothingToUndo": "没有可撤销的操作",
  "toast.restored": "已还原：{name}",
  "toast.restoreFailed": "无法还原文件：{error}",
  "toast.cannotOpen": "无法打开：{error}",

  "err.not_found": "找不到文件：{path}",
  "err.no_parent": "没有上级文件夹：{path}",
  "err.unreadable": "无法读取 {path}（{detail}）",
  "err.mkdir_failed": "无法创建 rejected 文件夹（{detail}）",
  "err.move_failed": "无法移动（{detail}）",
  "err.origin_exists": "原位置已有同名文件：{path}",
  "err.scope_failed": "无法获得读取此文件夹的权限（{detail}）",
};

const DICTS: Record<Lang, Record<Key, string>> = { ja, en, "zh-CN": zh };

/** OS（WebView）の言語から、対応する言語を選ぶ。対応していなければ英語 */
export function systemLang(): Lang {
  for (const tag of navigator.languages ?? [navigator.language]) {
    const l = tag.toLowerCase();
    if (l.startsWith("ja")) return "ja";
    if (l.startsWith("en")) return "en";
    // 簡体字のみ対応。繁体字（zh-TW / zh-HK / zh-Hant）は英語にする
    if (l.startsWith("zh") && !/-(tw|hk|mo|hant)\b/.test(l)) return "zh-CN";
  }
  return "en";
}

let current: Lang = "ja";

export function setLang(pref: LangPref) {
  current = pref === "auto" ? systemLang() : pref;
  document.documentElement.lang = current;
}

export function lang(): Lang {
  return current;
}

/** 文言を取り出し、{name} のような差し込みを埋める */
export function t(key: Key, vars: Record<string, unknown> = {}): string {
  return DICTS[current][key].replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
}

/** Rust 側のエラー（{ code, path?, detail? }）を、表示する文に直す */
export function errorText(e: unknown): string {
  if (e && typeof e === "object" && "code" in e) {
    const key = `err.${(e as { code: string }).code}` as Key;
    if (key in ja) return t(key, e as Record<string, unknown>);
  }
  return String(e);
}

/** data-i18n（本文）と data-i18n-title（ツールチップ）の付いた要素を翻訳する */
export function translateDom(root: ParentNode = document) {
  for (const el of root.querySelectorAll<HTMLElement>("[data-i18n]")) {
    el.textContent = t(el.dataset.i18n as Key);
  }
  for (const el of root.querySelectorAll<HTMLElement>("[data-i18n-title]")) {
    const [key, n] = el.dataset.i18nTitle!.split(":");
    el.title = t(key as Key, { n });
  }
}
