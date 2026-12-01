# Site Search — 設計書

## 1. 概要

Webページ上で選択した文字列やクリップボードの文字列を、右クリックメニューやツールバーから任意のサイトで検索するChrome・Firefox用のブラウザ拡張機能。Firefox ではリンクの表示文字列の検索にも対応する。

検索先は設定画面で自由に追加・編集・削除でき、検索結果は現在のタブまたは右隣の前面・バックグラウンドタブで開く。

## 2. 技術方針

| 項目 | 採用 |
|---|---|
| フレームワーク | WXT |
| 言語 | TypeScript |
| UI | Vanilla HTML/CSS/JS |
| Manifest | V3（両ブラウザ共通） |
| パッケージ管理 | npm |
| 保存先 | `browser.storage.local` |
| 開発依存 | WXT、TypeScript、@wxt-dev/auto-icons、web-ext、Vitest |

React や Content Script は使わず、必要な共通処理は小さなユーティリティとして実装する。

表示言語はブラウザの言語設定に従い、日本語と英語に対応する。その他の言語は英語を使う。翻訳は `public/_locales/` に置き、WebExtensions の i18n API を使用する。メッセージ取得と `data-i18n` の適用は `utils/i18n.ts` にまとめる。`localize` は document を渡したときだけ `<html lang>` を設定する。ユーザーが登録したサイト名や URL は翻訳しない。

## 3. 機能

### 3.1 Chrome・Firefox 共通機能

#### 3.1.1 選択文字列の検索

Chrome・Firefox 共通で、テキスト選択時に次のメニューを表示する。

```text
選択文字をサイトで検索: "選択した文字列" ▶
  Google
  Wikipedia
  ─────────
  検索サイトを設定…
```

- 選択文字列の検索は `selection` コンテキストに登録する。タイトルの `%s` はブラウザが選択文字列に置き換える（長い場合はブラウザが省略する）。
- Firefox では `link` コンテキストにも別のメニューを登録する（3.2.1）。
- サイトの項目はユーザーが登録した検索先から生成し、設定画面の順に表示する（上記は例）。
- Firefox では選択文字・リンク文字の両メニューのサイト項目に、対応する同梱ファビコンを表示する。Chrome の右クリックメニューには表示しない。
- 検索サイトを選ぶと、検索語を検索URLに埋め込み、設定した開き方（現在のタブ / 右隣の前面タブ / 右隣のバックグラウンドタブ）で開く。
- 検索サイトが0件でも「検索サイトを設定…」は表示する。
- 初期設定は空。設定画面から検索先を登録する。
- 「検索サイトを設定…」でOptions画面を開く。

#### 3.1.2 ツールバー popup

ツールバーのボタンを押すと popup を開き、クリップボードの文字列を登録サイトで検索する。

- 開いたときに一度だけ `navigator.clipboard.readText()` でクリップボードを読む。
- 先頭160文字までのプレビューを表示する。
- 登録サイトを一覧表示し、選んだサイトで検索を開く。開き方は `openIn` に従う。
- 両ブラウザとも、検索 URL のホスト名に対応する同梱ファビコンがあればサイト名の横に表示する。右クリックメニューと同じ対応表を使い、画像の外部取得は行わない。
- `public/favicons/` の画像の取得元は [Google](https://www.google.com/favicon.ico)、[Wikipedia](https://en.wikipedia.org/static/favicon/wikipedia.ico)、[GitHub](https://github.githubassets.com/favicons/favicon.png)。
- クリップボードが空、読み取れない、サイト未登録の場合は状態を表示する。読み取りに失敗した場合は「再試行」で再読み取りできる。
- `Settings` で設定画面を開く。閉じるボタンで popup を閉じる。
- 読み取った内容は保存もログ出力もしない。`copyQuery` は適用しない。
- `clipboardRead` を必須権限として要求する。

#### 3.1.3 設定画面

名前とURLテンプレートの一覧を表示する。

```text
検索サイトの設定

検索結果の開き方
(•) 新しいタブ（現在のタブの右隣）
( ) 現在のタブ
( ) バックグラウンドのタブ（現在のタブの右隣）

名前       検索URL
[Google]   [https://www.google.com/search?q={query}] [↑] [↓] [削除]

[追加]                                         [保存]

{query} は選択文字列に置き換わります。
```

- 追加・編集・削除・並び替え・保存のみ。有効/無効は作らない。
- 「↑」「↓」で並び替えでき、その順序を保存して右クリックメニューに反映する。先頭は「↑」、末尾は「↓」を無効にする。
- 検索結果の開き方をラジオボタンで選択できる。初期値は「新しいタブ（現在のタブの右隣）」。
- 検索語のクリップボードへのコピーを設定できる。初期値はオフで、オンの場合は既存の内容を上書きする。
- 設定画面は埋め込みダイアログではなく、ブラウザのタブで開く（`options_ui.open_in_tab`）。
- popup の `Settings` から設定画面を開ける。
- 入力中は保存せず、「保存」でまとめて永続化する。設定の読み込み完了までは操作できない。
- 変更があるまで「保存」は無効。保存に成功すると再度無効にする。
- 保存結果または入力エラーを画面に表示する。
- HTML はレイアウト用のクラスを使わず、要素と属性（`fieldset`、`ol`、`li`、`[data-state]` など）で組み、フォーム部品はOS / ブラウザ標準の見た目をそのまま使う。
- 色はシステムカラー、余白と文字サイズは rem を使い、ブラウザの設定に追従させる。文字サイズの基準は 0.875rem とする。
- CSS は共通の `options/base.css` とプロジェクト固有の `options/style.css` に分け、`options/main.ts` から base → style の順に import する。

#### 3.1.4 URLテンプレート

`{query}` を `encodeURIComponent(検索語)` に置き換える。検索語は、選択メニューでは選択文字列、リンクメニュー（Firefox のみ）ではリンク文字列を使う。

| 名前 | URL例 |
|---|---|
| Google | `https://www.google.com/search?q={query}` |
| Wikipedia | `https://ja.wikipedia.org/w/index.php?search={query}` |
| GitHub | `https://github.com/search?q={query}` |

- HTTP(S) URLのみ許可する。
- `{query}` を1回以上含むことを必須とする。
- 名前・URLの空文字を禁止する。
- URL検証には、仮の検索語に置換して `new URL()` を利用する。
- POST検索、サイトのHTML解析、検索エンジン自動検出は対象外。

### 3.2 Firefox のみの機能

#### 3.2.1 リンク文字列の検索

文字列を選択せずにリンクを右クリックした場合も、検索メニューを表示する。

- `selection` とは別に、`link` コンテキストのメニューを登録する。タイトルは「リンク文字をサイトで検索」とし、`%s` は使わない。
- 検索語には Firefox の `linkText` を使う。
- リンクに文字がない場合、Firefox はリンク先 URL を返す。
- 文字列を選択した状態でリンクを右クリックすると両方のメニューが表示され、選んだメニューに応じて選択文字列 / リンク文字列で検索する。複数の項目はブラウザが拡張機能名のサブメニューにまとめる。
- 検索結果の開き方とクリップボードへのコピーは共通の設定に従う。
- Chrome ではリンクのみの右クリックにはメニューを表示しない。

#### 3.2.2 ミドルクリックでバックグラウンド検索

検索メニューのサイト項目をミドルクリックすると、検索結果をバックグラウンドで開く。

- 開き方の設定にかかわらず、現在のタブの右隣に開く。
- 選択文字列とリンク文字列のどちらの検索でも利用できる。
- Firefox が通知する `button` を判定する。Chrome はボタン情報を通知しないため対応しない。
- 実機でのミドルクリック動作は未検証。

## 4. データ

`browser.storage.local` に `sites`、`openIn`、`copyQuery` を保存する。

```json
{
  "sites": [
    { "name": "Google", "url": "https://www.google.com/search?q={query}" }
  ],
  "openIn": "newTab",
  "copyQuery": false
}
```

- `sites` が未設定の場合は `[]` として扱う。
- `openIn` が未設定の場合は `"newTab"` として扱う。
- `openIn` は `"newTab"`（右隣の前面タブ）、`"currentTab"`（現在のタブ）、`"backgroundTab"`（右隣のバックグラウンドタブ）を取る。
- `copyQuery` は検索語のコピーを有効にする真偽値。未設定や不正な値は `false` として扱う。
- サイトのメニューIDは `site-index-<コンテキスト>-<インデックス>` とする。クリック時は最新の設定の同じインデックスのサイトを使う。設定変更直後は、更新前のメニューをクリックすると新しい並び順のサイトが開く可能性がある。
- 親メニューは `site-search-<コンテキスト>`、設定項目は `site-search-<コンテキスト>-options`、区切り線は `site-search-<コンテキスト>-separator` とする。
- クリップボードの内容は保存しない。popup を開いたときだけ読み取り、検索語として選択サイトへ送る。
- 同期やサーバーへの送信は行わない（検索時の検索語は検索先サイトに渡される）。

## 5. 構成

```text
.
├── assets/
│   └── icon.svg
├── entrypoints/
│   ├── background.ts
│   ├── options/
│   │   ├── base.css
│   │   ├── index.html
│   │   ├── main.ts
│   │   └── style.css
│   └── popup/
│       ├── index.html
│       ├── main.ts
│       └── style.css
├── utils/
│   ├── clipboard.ts
│   ├── dom.ts
│   ├── i18n.ts
│   ├── open-search.ts
│   ├── search-url.ts
│   └── settings.ts
├── tests/
├── public/_locales/
├── scripts/
│   └── make-xpi.mjs
├── .github/
│   ├── scripts/check-release.mjs
│   └── workflows/build.yml
├── chrome-extension-key.pub
├── tsconfig.json
├── wxt.config.ts
└── package.json
```

ソースはリポジトリ直下の `entrypoints/` と `utils/`、テストは `tests/` に置く。ビルド成果物は `dist/`、型定義キャッシュは `.wxt/` に出力される（`dist/` と `.wxt/` はコミットしない）。アイコンは `assets/icon.svg` から `@wxt-dev/auto-icons` がビルド時にPNG（16/32/48/96/128）を生成する。`manifest.json` はWXTが生成し、`package-lock.json` はnpmが生成する。

| ファイル | 役割 |
|---|---|
| `entrypoints/background.ts` | メニュー作成、検索処理、設定変更の反映 |
| `entrypoints/options/index.html` | 設定画面のマークアップ |
| `entrypoints/options/main.ts` | 追加・編集・削除・バリデーション・保存 |
| `entrypoints/options/base.css` | 設定画面の共通スタイル（クラスなし、OS / ブラウザ標準に寄せる） |
| `entrypoints/options/style.css` | 設定画面のプロジェクト固有スタイル |
| `entrypoints/popup/index.html` | ツールバー popup のマークアップ |
| `entrypoints/popup/main.ts` | クリップボードの読み取りと検索メニューの表示 |
| `entrypoints/popup/style.css` | ツールバー popup のスタイル |
| `utils/clipboard.ts` | クリップボード文字列の正規化とプレビュー |
| `utils/dom.ts` | 必須 DOM 要素の取得 |
| `utils/i18n.ts` | 翻訳の取得と `data-i18n` の適用 |
| `utils/open-search.ts` | 検索結果を開く共通処理 |
| `utils/search-url.ts` | 検索URLの検証と生成 |
| `utils/settings.ts` | 設定の型・読み書きと既定値 |
| `tests/` | 単体・連携テスト |
| `chrome-extension-key.pub` | Chrome の拡張機能 ID を固定する公開鍵（Base64） |
| `scripts/make-xpi.mjs` | Firefox 用 zip から未署名 XPI を作成 |
| `.github/` | CI ワークフローと Release 判定スクリプト |
| `assets/icon.svg` | 拡張機能アイコンの元データ（ビルド時にPNG生成） |
| `tsconfig.json` | TypeScript の型検査設定 |
| `wxt.config.ts` | Manifest V3、名前、権限、アイコン生成 |
| `package.json` | npm scripts、開発依存 |

## 6. 処理フロー

1. `defineBackground()` 内で拡張機能のイベントリスナーを同期的に登録する。
2. インストール時・ブラウザ起動時に `sites` を読み、`contextMenus.removeAll()` からメニューを再構築する。
3. Optionsで保存すると `storage.onChanged` が発火し、メニューを再構築する。複数の再構築処理は直列化する。
4. サイトのメニューをクリックすると、`contextMenus.onClicked` でメニューIDからコンテキスト（`selection` / `link`）とサイトの位置を取得し、`selectionText` または `linkText` を検索語にする。
5. 最新の `sites` から対象URLを取得し、`{query}` をURLエンコード済みの検索語で置換する。
   `copyQuery` が有効な場合は、エンコード前の検索語をクリップボードに書き込む。書き込みが失敗しても検索を続ける。
6. `openIn` が `"currentTab"` なら `browser.tabs.update()`、`"newTab"` または `"backgroundTab"` なら `browser.tabs.create()` で右隣に開く。`"backgroundTab"` では `active: false` を指定する。
   Firefox で `button === 1` の場合は設定にかかわらず右隣のバックグラウンドタブで開く（実機でのミドルクリック動作は未検証）。
7. 設定項目のクリックでは `browser.runtime.openOptionsPage()` を使う。
8. ツールバーのボタンは popup を開く。popup は設定を読み、サイトがなければ未登録状態を表示する。
9. サイトがあればクリップボードを読み、空白を正規化してプレビューとサイト一覧を表示する。空・読み取り失敗時は状態を表示する。
10. サイトを選ぶと `utils/open-search.ts` の `openSearch()` で検索を開き、popup を閉じる。`Settings` は設定画面を開く。

WXTの `browser` APIを使い、リンク文字列の取得とミドルクリックの判定は Firefox に限る。FirefoxのMV3バックグラウンド形式の違いはWXTに任せる。

## 7. 設定

### `wxt.config.ts`

現在の設定は [`wxt.config.ts`](../wxt.config.ts) を参照する。クリップボードへの書き込みに `clipboardWrite`、popup での読み取りに `clipboardRead` を使う。`host_permissions`、`tabs`、`activeTab`、`scripting` は不要。`action` でツールバーボタンを定義し、popup を開く。`default_popup` は popup entrypoint から生成される。`default_icon` にはビルド時に生成される PNG を指定する。Chrome では Service Worker からの書き込みに対応した 157 以上を対象とする。Chrome 用の manifest には `key` を含め、展開先のパスが変わっても拡張機能 ID が変わらないようにする。公開鍵は `chrome-extension-key.pub` に Base64 で置き、ビルド時に読み込む。Firefox ではAMOの要件に合わせて `browser_specific_settings` を設定する。`strict_min_version` は Windows 7 で利用できる最後の Firefox 115 に合わせる。アイコンは `assets/icon.svg` から `@wxt-dev/auto-icons` がビルド時に生成する（Chrome は manifest のアイコンとして SVG を扱えないため）。`baseIconPath` はプロジェクト直下からの相対パスで指定する。

### `package.json`

現在のスクリプトと依存関係は [`package.json`](../package.json) を参照する。`postinstall` で `wxt prepare` を実行し、`.wxt/` に型定義を生成する。`package-lock.json` をコミットする。

## 8. 開発コマンド

```sh
npm install
npm run dev                  # Chrome
npm run dev -- -b firefox   # Firefox
npm run build                # Chrome
npm run build -- -b firefox # Firefox
npm run zip                  # Chrome 用 zip
npm run zip:firefox          # Firefox 用 zip
npm run xpi:firefox          # Firefox 用 XPI（未署名）
npm run typecheck            # 型検査
npm test                     # 単体・連携テスト
```

成果物は `dist/chrome-mv3/` と `dist/firefox-mv3/` に、配布用 zip は `dist/site-search-*-chrome.zip` と `dist/site-search-*-firefox.zip` に生成される。`npm run xpi:firefox` では `dist/site-search-<version>-firefox-unsigned.xpi` も作成される。

GitHub Actions（`.github/workflows/build.yml`）は `test` / `version` / `release` の3ジョブで構成する。PR では `test`（型検査・テスト・zip 作成）のみ、`main` では `version` で未リリースか確認し、必要なら `release` が Firefox 用 zip を `site-search-<version>-firefox-unsigned.xpi` としてコピーし、`v<version>` タグと Release を自動作成する。XPI は未署名で、AMO の認証情報は不要。リリース済みのバージョンでは Release をスキップする。

## 9. 完了条件

Chrome と Firefox（Windows 7 では 115 ESR）で以下を手動確認する。

- 検索サイトを追加・編集・削除・保存できる。
- 選択文字列を右クリックすると、タイトルに選択文字列が表示され、登録サイトで検索できる。
- 日本語・空白・記号が正しくURLエンコードされる。
- 保存直後にメニューが更新され、ブラウザ再起動後も設定が残る。
- 登録0件でも設定画面を開ける。
- 無効なURL・空欄・`{query}` のないURLを保存できない。
- 検索サイトを並び替えられ、右クリックメニューにその順で表示される。
- 変更がないときは「保存」を押せない。
- ツールバーのボタンで popup が開き、クリップボードの文字列で検索できる。
- クリップボードが空・読み取り失敗・サイト未登録の場合に状態が表示される。
- popup の `Settings` から設定画面を開ける。
- 要求する権限は目的に必要なものだけ（`clipboardRead` を含む）。

Firefox では加えて、文字列未選択のリンクを右クリックしてリンク文字列を検索できること、選択状態のリンクでは2つのメニューが表示されること、サイト項目のミドルクリックでバックグラウンドに開くことを手動確認する。

## 10. 実装原則

小さな関数で実装し、共通処理やパッケージは必要なものだけ追加する。不要な抽象化は避ける。

## 参考

- [WXT Entrypoints](https://wxt.dev/guide/essentials/entrypoints)
- [WXT Manifest](https://wxt.dev/guide/essentials/config/manifest.html)
- [WXT Extension APIs](https://wxt.dev/guide/essentials/extension-apis)
- [WXT Browser Targets](https://wxt.dev/guide/essentials/target-different-browsers.html)
