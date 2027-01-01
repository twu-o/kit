# kit

作品の画面で共通に使う、UI コンポーネントとデザインルールです。作品にはコピーせず、バージョンを指定して読み込みます。

| フォルダー                            | 内容                                                                                                                        |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [`plastic-ui/`](plastic-ui/README.md) | **Proto**。操作する部分をくぼませた、白いプラスチック調の UI コンポーネント（ボタン、入力、表、グラフ、ナビゲーションなど） |
| [`ui-fx/`](ui-fx/README.md)           | 削除・通知・読み込みのエフェクト                                                                                            |
| [`color/`](color/README.md)           | 差し色と地の色から画面の配色を計算する関数と、コントラストの検査ツール                                                      |
| [`tokens.json`](tokens.json)          | 色、余白、角丸、文字、動きなどのデザイントークン。計算式から自動生成する                                                    |
| [`docs/`](docs/README.md)             | デザインルール（原則、土台、部品、パターン）                                                                                |
| [`a11y/`](a11y/README.md)             | アクセシビリティのルールと確認方法                                                                                          |
| [`writing/`](writing/README.md)       | 画面の文言のルール                                                                                                          |
| [`examples/`](examples/)              | 操作できるデモ（[動き](examples/motion-touch.html)、[公開ページのレイアウト](examples/page-layouts.html)）                  |
| [`spec/`](spec/ui-safety.k)           | 作品の [AEL](https://github.com/0xff-ai/ael) に追加する、UI の安全性に関する仕様                                            |

コンポーネントは CSS と JavaScript だけで書かれており、ほかのライブラリもビルドも不要です。`plastic-ui/index.html` などをブラウザーで開くと、デモを試せます。

## 読み込み方

どの方法でも、`latest` は使わずにバージョンを指定します。バージョンは [リリース](https://github.com/twu-o/kit/releases) で確認できます。

### CDN（ビルドしないページ）

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/gh/twu-o/kit@v0.1.0/plastic-ui/plastic-ui.css"
/>
<script src="https://cdn.jsdelivr.net/gh/twu-o/kit@v0.1.0/plastic-ui/plastic-ui.js"></script>
```

### npm（ビルドする作品）

```sh
npm install --save-exact github:twu-o/kit#v0.1.0
```

```js
import "@twu-o/kit/plastic-ui/plastic-ui.css";
import "@twu-o/kit/plastic-ui/plastic-ui.js"; // window.PlasticUI で使う
import ThemeColor from "@twu-o/kit/color/color.js";
import tokens from "@twu-o/kit/tokens.json";
```

### リリースのファイル（単一ファイルで配布する作品、Web 以外の作品）

ビルド時にリリースのファイルをダウンロードして埋め込みます。ダウンロードしたら、`SHA256SUMS` で検証します。

```sh
base=https://github.com/twu-o/kit/releases/download/v0.1.0
curl -fsSLO "$base/kit-v0.1.0.zip" # コンポーネント一式
curl -fsSLO "$base/tokens.json"    # デザイントークン
curl -fsSLO "$base/SHA256SUMS"
sha256sum -c SHA256SUMS
```

## 開発

開発の進め方は [CONTRIBUTING.md](https://github.com/twu-o/.github/blob/main/CONTRIBUTING.md) を参照してください。

```sh
npm ci
npx playwright install --only-shell chromium
npm run build # tokens.json、a11y/contrast.json、docs/contrast.md の表を生成する
npm test
```

- デザインルールを変更する PR では、`docs/`、コード、`.ael/` を一緒に更新します。
- `tokens.json` と `a11y/contrast.json` は直接編集せず、計算式を変更して `npm run build` で生成します。
- ファイルの場所と名前、クラス名、`tokens.json` のキーの変更は、互換性のない変更です（[バージョンの付け方](https://github.com/twu-o/.github/blob/main/docs/versioning.md)）。
- リリースするときは、`package.json` の `version` を更新する PR をマージしてから、main のそのコミットに `v0.1.0` の形式のタグを付けます。タグを付けると、リリースが自動で作成されます。
