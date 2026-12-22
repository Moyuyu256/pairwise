// 配布物に含まれる依存ライブラリのライセンス全文を集め、THIRD-PARTY-LICENSES.txt を作る。
// 使い方: node scripts/third-party-licenses.mjs（依存を更新したら実行し直す）

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const TARGET = "x86_64-pc-windows-msvc";

const cargo = (...args) =>
  execFileSync("cargo", args, { cwd: join(root, "src-tauri"), encoding: "utf8", maxBuffer: 1 << 28 });

/** 実行ファイルに入るクレート（ビルド用とテスト用は除く） */
function rustPackages() {
  const used = new Set(
    cargo("tree", "--locked", "-e", "normal", "--target", TARGET, "--prefix", "none", "-f", "{p}")
      .split("\n")
      .map((l) => l.trim().split(" ").slice(0, 2).join(" "))
      .filter(Boolean),
  );
  const meta = JSON.parse(cargo("metadata", "--locked", "--format-version", "1", "--filter-platform", TARGET));
  return meta.packages
    .filter((p) => p.source && used.has(`${p.name} v${p.version}`))
    .map((p) => ({ name: p.name, version: p.version, license: p.license, url: p.repository, authors: p.authors, dir: dirname(p.manifest_path) }));
}

/** 画面側に組み込まれる npm パッケージ */
function npmPackages() {
  const { dependencies } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  return Object.keys(dependencies).map((name) => {
    const dir = join(root, "node_modules", name);
    const p = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    const url = typeof p.repository === "string" ? p.repository : p.repository?.url;
    return { name, version: p.version, license: p.license, url, authors: [], dir };
  });
}

/** パッケージにライセンスファイルが入っていないものは、配布元のリポジトリから取った条文を使う */
const textFile = (name) => join(root, "scripts", "license-texts", name);
const EXTRA = {
  "@tauri-apps/plugin-dialog": "tauri-plugin-dialog.txt",
  "alloc-stdlib": "alloc-stdlib.txt",
  "webview2-com": "webview2-rs.txt",
  "webview2-com-macros": "webview2-rs.txt",
  "webview2-com-sys": "webview2-rs.txt",
};

const LICENSE_FILE = /^(licen[sc]e|copying|unlicense|notice|copyright)/i;

function licenseTexts(pkg) {
  if (pkg.text) return [readFileSync(textFile(pkg.text), "utf8").replace(/\r\n/g, "\n").trim()];
  let names = readdirSync(pkg.dir).filter((n) => LICENSE_FILE.test(n) && !n.endsWith(".spdx") && statSync(join(pkg.dir, n)).isFile());
  // MIT を選べるものは MIT の条文だけを載せる
  const mit = names.filter((n) => /mit/i.test(n));
  if (/\bMIT\b/.test(pkg.license ?? "") && !/\bAND\b/.test(pkg.license) && mit.length > 0) {
    names = [...mit, ...names.filter((n) => /^(notice|copyright)/i.test(n))];
  }
  const paths = names.map((n) => join(pkg.dir, n));
  if (paths.length === 0 && EXTRA[pkg.name]) paths.push(textFile(EXTRA[pkg.name]));
  return paths.map((p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n").trim());
}

/** webview2-com-sys が静的リンクする Microsoft の WebView2Loader */
const loader = {
  name: "Microsoft.Web.WebView2 (WebView2Loader)",
  version: "",
  license: "BSD-3-Clause",
  url: "https://www.nuget.org/packages/Microsoft.Web.WebView2",
  authors: [],
  text: "webview2-sdk.txt",
};

const packages = [...npmPackages(), ...rustPackages(), loader].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
const groups = new Map(); // 条文 → その条文のパッケージ
const missing = [];
const mpl = licenseTexts(packages.find((p) => p.name === "cssparser"));
for (const p of packages) {
  let texts = licenseTexts(p);
  if (texts.length === 0 && p.license === "MPL-2.0") texts = mpl;
  if (texts.length === 0) missing.push(p);
  for (const t of texts) groups.set(t, [...(groups.get(t) ?? []), p]);
}

const line = "=".repeat(80);
const label = (p) => `${[p.name, p.version].filter(Boolean).join(" ")} (${p.license})`;
const out = [
  "Pairwise includes the third-party software listed below.",
  "Source code for each package is available at the URL next to its name.",
  "",
  ...packages.map((p) => `- ${label(p)}${p.url ? ` ${p.url}` : ""}`),
  "",
];
for (const [text, ps] of groups) out.push(line, ...ps.map(label), line, "", text, "");
if (missing.length > 0) {
  out.push(line, "Packages distributed without a license file", line, "");
  for (const p of missing) out.push(`${label(p)}${p.authors.length ? ` by ${p.authors.join(", ")}` : ""}`);
  out.push("");
}
writeFileSync(join(root, "THIRD-PARTY-LICENSES.txt"), out.join("\n"));
console.log(`${packages.length} packages, ${groups.size} texts, ${missing.length} without a license file`);
for (const p of missing) console.log(`  ${label(p)} ${p.url ?? ""}`);
