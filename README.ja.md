# Pairwise

[English](README.md) | 日本語

画像を並べて見比べ、良い方を残していくための Windows 用ビューアです。Tauri 2 と素の TypeScript で作っています。

![2 枚の画像を並べて表示した画面](docs/screenshot.ja.png)

表示言語は日本語 / English / 简体中文です。既定では OS の言語に合わせます。下部のバーの地球儀ボタンからも切り替えられます。

## ダウンロード

[Releases](../../releases/latest) から `Pairwise_x.y.z_x64-setup.exe` をダウンロードして実行してください。Windows 10 / 11（64 ビット）に対応しています。管理者権限は不要です。

インストーラーにはコード署名を付けていません。そのため、起動時に Windows の SmartScreen が警告を出すことがあります。入手元がこのリポジトリの Releases であることを確かめてから、「詳細情報」、「実行」の順に選んでください。スマート アプリ コントロールが有効な PC では実行できません。

画像は PC の中だけで扱い、外部へは送信しません。表示に使う Microsoft Edge WebView2 が PC にない場合だけ、インストーラーが Microsoft からダウンロードします。

## 使い方

フォルダを開くか、画像をウィンドウにドロップしてください。ドロップした場合は、その画像があるフォルダ全体を読み込み、ドロップした画像から表示を始めます。

対応形式: JPG / PNG / WebP / GIF / BMP / AVIF（フォルダ直下のみ。`rejected` フォルダは一覧に含めません）

### マウス

| 操作 | 動作 |
| --- | --- |
| タイルの右半分 / 左半分をクリック | そのタイルだけ次 / 前の画像へ |
| ドラッグ | パン（全タイル連動） |
| ホイール | カーソル位置を中心にズーム（全タイル連動） |
| 中クリック | フィット表示と等倍の切り替え |

押してから離すまでに 5px 以上動くと、ドラッグとみなします。

### キーボード（アクティブなタイルに効く）

| キー | 動作 |
| --- | --- |
| → / ← | 次 / 前の画像へ |
| Tab / Shift+Tab | アクティブなタイルを切り替え |
| 1 / 2 / 4 | タイル枚数 |
| + / - | ズーム |
| Shift+矢印 | パン |
| 0 | フィット表示 |
| Z | フィットと等倍の切り替え |
| X / Delete | 画像を `rejected` へ移す（「rejected に移動」がオンのときだけ） |
| Ctrl+Z | 直前の移動を取り消す（続けて押すとさらに前へ） |
| F | 全画面 |

### 下部のバー

開く、タイル枚数、表示倍率、「rejected に移動」スイッチ、表示言語が並んでいます。マウスを 2 秒動かさないと隠れ、動かすと再び表示されます。

### 負けた画像の扱い

「rejected に移動」スイッチで切り替えます。既定はオフで、X / Delete を押してもファイルは移動しません。

オンにすると、画像を見ているフォルダ直下の `rejected` へ移します。同名のファイルがあるときは `photo (2).jpg` のように連番を付け、上書きはしません。Ctrl+Z を押すと、元の名前で元の場所に戻ります。画像を削除する機能はありません。

## 開発

```bash
npm install
npm run tauri dev     # 開発版を起動
npm run tauri build   # インストーラーを作る（src-tauri/target/release/bundle/nsis）
cd src-tauri && cargo test   # ファイル操作のテスト
```

依存ライブラリを更新したら、`npm run licenses` で `THIRD-PARTY-LICENSES.txt` を作り直してください。

### リリース

1. `package.json`、`src-tauri/Cargo.toml`、`src-tauri/tauri.conf.json` の版をそろえて上げます
2. `v0.1.0` の形のタグを push します
3. GitHub Actions がインストーラーを作り、リリースの下書きに添付します。内容を確かめてから公開してください

### 構成

| ファイル | 役割 |
| --- | --- |
| `src-tauri/src/lib.rs` | フォルダの一覧、rejected への移動と取り消し（Rust） |
| `src/state.ts` | アプリの状態と、状態を変える純粋な関数 |
| `src/geometry.ts` | ズームとパンの計算 |
| `src/view.ts` | DOM の組み立てと描画 |
| `src/input.ts` | マウスとキーボードを操作に読み替える |
| `src/i18n.ts` | 画面の文言と翻訳（ja / en / zh-CN）。Rust のエラーもここで文にする |
| `src/main.ts` | 上をつなぐ。設定の保存、ドロップ、ダイアログ、ウィンドウ操作 |

`state.ts` と `geometry.ts` は DOM に依存しないので、画面を React などに置き換えるときもそのまま使えます。

## ライセンス

[MIT](LICENSE) です。同梱している依存ライブラリのライセンスは [THIRD-PARTY-LICENSES.txt](THIRD-PARTY-LICENSES.txt) にあります。
