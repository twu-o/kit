# Proto — 白いプラスチック調の UI

**Proto** は、白いプラスチック調の UI コンポーネントです。操作する部分がくぼみ、中のチップが磁石のように動きます。ほかのライブラリは不要です。作品のスタイルは、Proto と Enamel から選びます。

| ファイル                                | 内容                                                                                                      |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `plastic-ui.css`・`plastic-ui.js`       | 基本の部品、お知らせ、上の帯。見た目は CSS、動きは JS。必ず両方を読み込む                                 |
| `plastic-ops.css`・`plastic-ops.js`     | 読み込み表示と操作の部品 38 種類。使う場合だけ、上の 2 つの後に読み込む                                   |
| `plastic-tools.css`・`plastic-tools.js` | 数値入力・表・図形の編集・グラフなどの部品 13 種類と、コンパクト版。使う場合だけ、上の 4 つの後に読み込む |
| `index.html`                            | デモ。部品、ナビゲーションとツールバー 13 種、画面の例、使い方                                            |
| `sample/`                               | デモページ用のファイル。作品では使わない                                                                  |
| `plastic-*.test.mjs`（3 つ）            | ブラウザーを使ったテスト                                                                                  |

## 使い方

バージョンを指定して読み込みます。下の例のファイル名の前に、[読み込み方](../README.md#読み込み方) の URL を付けてください。

```html
<link rel="stylesheet" href="plastic-ui.css" />
<script src="plastic-ui.js"></script>

<button class="dent key pill goal" id="add">追加</button>
<div class="hold" id="keep"><button class="dent key" aria-label="保存">アイコン</button></div>

<div class="dent groove" role="radiogroup" aria-label="期間">
  <label><input class="vh" type="radio" name="span" checked /><span class="it">週</span></label>
  <label><input class="vh" type="radio" name="span" /><span class="it">月</span></label>
</div>

<script>
  const UI = PlasticUI;
  UI.init(); // HTML だけで書いた部品を初期化する
  add.onclick = () => UI.done(add, "追加しました"); // 文字がチェックに変わる。文言はスクリーンリーダー向け
  UI.hold(keep, { done: () => UI.notice.show({ words: "保存しました", kind: "good" }) }); // 保存は長押し
</script>
```

- フォントは、文字に Zen Kaku Gothic New、値が変わる数字（`.n`）に M PLUS 1p を想定しています。フォントは作品側で読み込みます（`index.html` の `<head>` を参照）。
- 配色は `<html>` のクラスで指定します。`one`（1 色。標準）、`gray`（グレー）、指定なし（部品ごとの `--chip`）の 3 種類です。
- 音・動き・明暗のボタンは、上の帯の右端に並べ、`PlasticUI.bar({ … })` に渡します。変更した設定は保存され、次に開いたときも使われます。初期値は、音が `checked` 属性（オンにするかは作品ごとに選ぶ）、動きと明暗が OS の設定です。`<html data-theme="dark">` のような指定があれば、そちらを優先します。
- 最初の描画の前に明暗と動きの設定を適用するため、`<head>` の先頭に次のスクリプトを書きます。

  ```html
  <script>
    {
      const root = document.documentElement;
      const saved = (name) => {
        try {
          return JSON.parse(localStorage.getItem(`proto.${name}`));
        } catch {
          return null;
        }
      };
      const like = (query) => matchMedia(`(prefers-${query})`).matches;
      root.classList.toggle("dim", !(saved("light") ?? !like("color-scheme: dark")));
      root.classList.toggle("still", !(saved("move") ?? !like("reduced-motion: reduce")));
    }
  </script>
  ```

- ボタンを置かない場合は、`PlasticUI.dim(true / false / "auto")`、`PlasticUI.still(true / false / "auto")`、`PlasticUI.sound = true` で直接設定します。
- 同じオリジンに複数の作品を置くと、この 3 つの設定は作品間で共有されます。

### 上の帯

```html
<header class="board appbar" id="bar">
  <a class="brand" href="#">作品の名前</a>
  <label class="ico" id="sound"
    ><input class="vh" type="checkbox" role="switch" aria-label="音" /><span class="dent key sq"
      >アイコン</span
    ></label
  >
  … 動き・明暗も同じ形 …
  <button class="dent key sq" id="link" aria-label="リンクをコピー">アイコン</button>
</header>
<button class="dent key sq round totop" id="up" aria-label="一番上へ">アイコン</button>

<script>
  PlasticUI.bar({ box: bar, top: up, sound, still, dim, link, url, changed });
</script>
```

- `box`（帯）は、下へスクロールすると隠れ、上へ戻すと表示されます。`top` は、2 画面分より長いページで、下へスクロールしたときだけ表示されます。
- `link` を押すと、`url()` が返す URL をコピーします。`url()` では、現在の絞り込みや表示位置を含めた URL を返します。

## 基本の部品

HTML を書いて `init()` を呼ぶと動く部品:

| 部品       | 書き方                                                                                                                                                                             |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ボタン     | `<button class="dent key">`。形は `pill`（決定）・`sq`・`round`（アイコン）、画面で最も重要なボタンは `goal`                                                                       |
| 1 つ選ぶ   | 上の例を参照。文字を縦に並べる一覧は `groove list`                                                                                                                                 |
| スイッチ   | `<label class="sw"><input class="vh" type="checkbox" role="switch"><span class="dent chan"><i></i></span>通知</label>`                                                             |
| 複数選ぶ   | `<label class="ck"><input class="vh" type="checkbox"><span class="dent key sq"></span>朝</label>`                                                                                  |
| スライダー | `<div class="dent fader"><input type="range"></div>`。横に、現在の値の入力欄が付く（`data-unit` で単位を指定、`data-number="off"` で非表示）。`mag` を付けると 25 % ごとに吸い付く |
| 入力欄     | `<div class="dent field"><input type="text"></div>`                                                                                                                                |
| 折りたたみ | `<div class="dent bay"><div class="inside">…</div><div class="lid"><button class="dent key sq grip">…`                                                                             |

JavaScript で内容や処理を渡す部品:

| 部品                       | 書き方                                                                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| ナビゲーション・ツールバー | `PlasticUI.groove(box, { at, pick(番号, ms, 向き), again })`。中は `<button class="it">`、縦は `vt`                                 |
| 横スクロール               | `PlasticUI.rail(box, { items, labels, at, pick, prev, next })`                                                                      |
| 数字のドラム               | `PlasticUI.wheel(box, { max, value, hold, land })`                                                                                  |
| 縦のスライダー             | `PlasticUI.vfader(box, { value, stops, step, text, input })`                                                                        |
| 増減                       | `PlasticUI.counter(box, { min, max, value, input })`。押し続けると連続して変わる                                                    |
| リング状のメニュー         | `PlasticUI.ring(box, { items: [["ペン", ["細い", "太い"]]], value, label, pick })`                                                  |
| 長押し                     | `PlasticUI.hold(box, { start, cancel, done })`。元に戻す・削除・送信・保存だけに使う。1024ms で確定する。ツールチップは表示されない |
| 完了の表示                 | `PlasticUI.done(button, "コピーしました")`                                                                                          |
| 進み具合                   | `PlasticUI.gauge(button)` の `start`・`set(0〜1)`・`done`・`stop`、四角を並べた表示は `PlasticUI.dots(box, 0〜1)`                   |
| 個別のオン・オフ           | `<button aria-pressed>` を `PlasticUI.press(button)` で切り替える                                                                   |
| 無効                       | `PlasticUI.lock(el, "先に写真を選んでください")`。押すと、この文言がお知らせに表示される。`""` で解除する                           |
| お知らせ                   | `PlasticUI.notice.show({ words, kind, label, go, stay })`。下の「お知らせ」を参照                                                   |
| コピー                     | `PlasticUI.copy(button, { words, select, say })`。カラーコードや ID は、値そのものをボタンの文字にする                              |
| 長い文字列                 | `PlasticUI.slip(el)`。折り返しや省略をせず、欄の中で横にスクロールする。続きがある側の端がぼける                                    |

- 動きの基本関数（`magnet`・`pull`・`grab`・`fly`）も使えます。新しい部品も、位置を 1 つの数値で管理し、色や印をその数値から計算する構造にします。
- ドラッグする部品の中の文字を JavaScript で書き換える場合は、その文字に `pointer-events: none` を付けます（Firefox では、タッチ中の要素が置き換わると、以降のイベントが届かなくなります）。
- プログラムから値を変更した後は、`PlasticUI.sync()` を呼びます。
- 部品を無効にするときは、`disabled` ではなく `PlasticUI.lock()` を使います。`disabled` では、キーボードでフォーカスできず、無効な理由も伝えられません。
- 長い文章は `<div class="prose">` に入れます。両端揃え、段落の間隔、リンクの下線と色が適用されます。
- アイコンは線で描き、オンの間だけ塗ります。塗る部分に `class="body"`、塗りの上に残す線に `class="cut"` を付けます。
- アイコンだけのボタンには `aria-label` を付けます。長押し・ホバー・フォーカスのときに、その名前がツールチップで表示され、Esc で閉じます。隣のボタンに移ると、ツールチップも滑らかに移動します。長押しで実行するボタン（`hold`）にはツールチップが表示されないため、見て意味がわかるアイコンを使います。

### お知らせ

画面の下に 1 件だけ表示します。閉じるボタンが付き、スクリーンリーダーにも伝わります。

| 内容                     | 書き方                                                                | 表示時間                                                      |
| ------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------- |
| 操作の結果、無効な理由   | `show({ words: "保存しました", kind: "good" })`                       | 3072ms + 1 文字あたり 128ms。ホバー中とフォーカス中は消えない |
| 操作の失敗               | `show({ words: "つながりません", kind: "bad", label: "再試行", go })` | 同上。ボタンを押しても消える                                  |
| 操作と関係なく起きたこと | `show({ words: "会議の記録が更新されました", stay: true })`           | 閉じるまで表示                                                |

`label` のボタンは、お知らせと一緒に消えます。同じ操作を、画面のほかの場所からもできるようにします（「元に戻す」は決まった場所、「再試行」は失敗した部品に置く）。

閉じるまで表示するお知らせが複数あるときは、最新の 1 件と「ほか2件」のような件数を表示します。`kind` を指定すると、成功・失敗に応じたアイコンと音が付きます。

## 読み込み表示と操作の部品

`plastic-ops.css` と `plastic-ops.js` を追加で読み込むと使えます。

```html
<link rel="stylesheet" href="plastic-ui.css" />
<link rel="stylesheet" href="plastic-ops.css" />
<script src="plastic-ui.js"></script>
<script src="plastic-ops.js"></script>

<button class="dent key pill goal" id="send">送信</button>

<script>
  PlasticUI.init();
  const wait = PlasticUI.work(send);
  send.onclick = async () => {
    wait.start("送信しています"); // 文言はスクリーンリーダーだけに伝える
    try {
      await sendMail();
      wait.done("送信しました");
    } catch {
      wait.fail("送信できませんでした"); // 失敗の色と再試行の矢印に変わり、お知らせも表示される
    }
  };
</script>
```

「HTML のみ」の部品は `init()` で動きます。ほかは `PlasticUI.名前(要素, { … })` で作ります。必要な HTML は、`plastic-ops.js` の各関数のコメントと、デモページにあります。

読み込み（8 種類）:

| 部品                           | 書き方                                            | 機能・備考                                                                           |
| ------------------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------ |
| ボタンの読み込み・失敗と再試行 | `work(button)`                                    | `start(文言)`・`done(文言)`・`fail(文言)`・`stop()`                                  |
| 読み込みアイコン               | `<span class="wait"><i></i><i></i><i></i></span>` | HTML のみ。サイズは `--z`、`.rest` で停止                                            |
| 一覧の読み込み                 | `skeleton(box, { rows })`                         | `show([{ icon, title, note }])`・`loading()`                                         |
| 画像の読み込み                 | `veil(box)`                                       | `cover()`・`set(0〜1)`                                                               |
| 引っ張って更新                 | `refresh(box, { load })`                          | `load` は Promise を返す。ボタンからは `run()` を呼ぶ                                |
| 中断できる読み込み             | `getter(box, { start, stop, end })`               | `set(0〜1)`・`reset()`                                                               |
| 下書きの保存                   | `autosave(field, { save, delay })`                | 入力が止まると `save(値)` を呼ぶ（Promise を返す）。正式な保存は長押しのボタンで行う |

選択（7 種類）:

| 部品                   | 書き方                                                       | 機能・備考                                    |
| ---------------------- | ------------------------------------------------------------ | --------------------------------------------- |
| メニュー               | `menu(box, { items, value, label, pick })`                   | 押したままドラッグしても選べる                |
| 親子のチェックボックス | `<div class="checks">`                                       | HTML のみ                                     |
| アイコンの切り替え     | `<label class="ico flip">`                                   | HTML のみ                                     |
| 色                     | `swatches(box, { items: [["赤", "#fc7e74"]], value, pick })` |                                               |
| 評価                   | `<div class="dent rate"><input type="range">`                | HTML のみ                                     |
| 範囲                   | `<div class="dent span">` に `range` を 2 つ                 | HTML のみ。文言は `span(box, { text, show })` |
| 日付                   | `calendar(box, { value, today, pick })`                      |                                               |

入力（8 種類）:

| 部品               | 書き方                                                                                    | 機能・備考                                                                                                         |
| ------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| ラベル付きの入力欄 | `<div class="ask"><label for="who">名前</label><div class="dent field"><input id="who">…` | HTML のみ。名前は、狭い画面では上、広い画面では左に表示される。`required` で `*`、`data-help="…"` で ? が付く      |
| 検索               | `search(field, { find })`                                                                 | Enter か右のボタンで `find(文字)` を呼ぶ。`hit(el, 文字, 検索語)` で、一致した部分の文字を濃くする                 |
| パスワード         | `<div class="password">`                                                                  | HTML のみ。強さは `password(box, { strength, score })`                                                             |
| 確認コード         | `digits(box, { n, check, done })`                                                         | すべて入力すると `check(値)` を呼ぶ。正しいかどうかを Promise で返す                                               |
| 複数行の入力       | `<div class="dent field area">`                                                           | HTML のみ。残りの文字数は `area(field, { remain, max })`                                                           |
| 入力エラー         | `validate(field, { test, hint })`                                                         | `test(値)` は、エラーなら修正方法、正しければ `""` を返す。送信前に `verify([…])` を呼ぶと、最初のエラーに移動する |
| ファイル           | `drop(box, { pick, remove })`                                                             | 押して選択するか、画面にドラッグ＆ドロップする。対応していない形式はお知らせで伝える                               |
| タグの追加         | `tags(box, { value, max, input })`                                                        |                                                                                                                    |

操作（8 種類）:

| 部品             | 書き方                                        | 機能・備考                                                                                           |
| ---------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 並べ替え         | `<ul class="dent sort">`                      | HTML のみ。ドラッグのほか、上へ・下へのボタンでも動かせる。並び順は `sort(box, { move })` で受け取る |
| スワイプできる行 | `swipe(box, { fix, remove })`                 | 大きくスワイプするか、表示された削除ボタンの長押しで削除する。元に戻せるデータだけに使う             |
| スライドして決定 | `slide(box, { done })`                        | 端まで動かして離したときだけ確定する                                                                 |
| 回転式のつまみ   | `knob(box, { min, max, value, input })`       |                                                                                                      |
| 2 軸の入力       | `<div class="dent plane">` に `range` を 2 つ | HTML のみ。値は `plane(box, { show })`                                                               |
| 比較             | `<div class="compare">` に画像を 2 枚         | HTML のみ                                                                                            |
| 穴へのはめ込み   | `holes(box, { items, holes, done })`          | 押すだけでもはめたり外したりできる                                                                   |
| 拡大             | `zoom(box, { max, plus, minus })`             | `plus`・`minus` にボタンを渡す                                                                       |

表示と移動（7 種類）:

| 部品                     | 書き方                                        | 機能・備考                                                                                                                                         |
| ------------------------ | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| ダイアログ・ボトムシート | `dialog(el, { from })`                        | `<dialog class="board dialog">`。ボトムシートにするには `sheet` も付ける。閉じるボタンが付き、外側のクリックと Esc でも閉じる。`open()`・`close()` |
| 押した位置のメニュー     | `pressmenu(box, { items, pick })`             | クリックで開く。右クリックではブラウザー標準のメニューが開く                                                                                       |
| キーボードショートカット | `keys([{ key: "z", name: "元に戻す", run }])` | Ctrl（Mac は ⌘）と組み合わせて使う。Ctrl+/ で一覧を開く                                                                                            |
| ツールチップ             | `aria-label` を付けたアイコンボタン           | HTML のみ（`plastic-ui.js` に含まれる）                                                                                                            |
| ページ送り               | `pages(box, { pager, pick })`                 | `go(番号)`                                                                                                                                         |
| ステップ表示             | `stepper(box, { items })`                     | `go(番号)`。配送状況などの表示専用。入力フォームを段階に分ける用途には使わない                                                                     |

- どの部品も、タッチ・マウス・キーボードで操作できます。ただし、「スワイプできる行」と「スライドして決定」は、タッチとマウスではドラッグが必要です。同じ画面に、押すだけで操作できる方法（メニューなど）も用意してください。
- 削除・送信・保存・元に戻すは、確認ダイアログを使わず、長押しで確定します。削除したデータは、画面の決まった場所に常に表示する「元に戻す」（長押し）と Ctrl+Z で戻せるようにします。
- 処理中・完了・エラーの表示で、部品の大きさや周囲のレイアウトは変わりません。処理中にもう一度押しても受け付けません。
- 大きな数は `PlasticUI.short(1234)` で短縮します（`1.2k`。4 文字以内）。単位を付ける場合は `short(1234, "B")`（`1.2 kB`）とします。

## 表・図形の編集・グラフなどの部品とコンパクト版

`plastic-tools.css` と `plastic-tools.js` を追加で読み込むと使えます。`plastic-ops` の部品を使っているため、必ずその後に読み込みます。

```html
<link rel="stylesheet" href="plastic-ui.css" />
<link rel="stylesheet" href="plastic-ops.css" />
<link rel="stylesheet" href="plastic-tools.css" />
<script src="plastic-ui.js"></script>
<script src="plastic-ops.js"></script>
<script src="plastic-tools.js"></script>

<div class="dent field number" id="wide"></div>

<script>
  PlasticUI.init();
  const width = PlasticUI.number(wide, {
    label: "幅",
    unit: "px",
    min: 1,
    max: 4096,
    value: 640,
  });
</script>
```

「折りたたみ」だけは `init()` で動きます。ほかは、要素を置いて `PlasticUI.名前(要素, { … })` で作ります。

詳細な入力（4 種類）:

| 部品             | 置く要素                                                           | 作り方                                                                             | 機能・備考                                                                                                                            |
| ---------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 数値入力欄       | `<div class="dent field number">`                                  | `number(box, { label, unit, min, max, step, value, loop, caption, input })`        | 直接入力・横方向のドラッグ・＋と−・上下の矢印キーで変更できる。`320*2` のような計算式も入力できる。`set(値)`・`enable(false, "理由")` |
| 検索できる選択肢 | `<div class="combo">`                                              | `combo(box, { groups: [["弦", ["ギター", ["琴", "こと"]]]], value, label, pick })` | ボタンが検索欄に変わる。読み仮名でも検索できる                                                                                        |
| カラーピッカー   | `<div class="color">`                                              | `color(box, { value, old, input })`                                                | `old` の色を押すと元の色に戻る。`#1A2B3C` の形式での入力と、カラーサンプルからの選択の両方に対応する                                  |
| 日時             | `<div class="dent field datetime" role="group" aria-label="公開">` | `datetime(box, { value, input })`                                                  | 数字を続けて入力するか、カレンダーと数字のドラムで選ぶ                                                                                |

表と文章（4 種類）:

| 部品             | 置く要素                              | 作り方                                                                                 | 機能・備考                                                                                                                                                   |
| ---------------- | ------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 表               | `<div class="dent table">`            | `table(box, { label, columns: [{ key, label, edit, show }], rows, change, remember })` | 見出しでの並べ替えと、セルの編集ができる。見出し行は上に固定される。`remember` に名前を渡すと並び順を保存する。狭い画面では `minor: true` の列を非表示にする |
| 折りたたみ       | `<div class="fold">`                  | HTML のみ（書き方は `plastic-tools.js` の関数のコメントを参照）                        | 最初は開いている。`id` を付けると開閉の状態を保存する。ページ内検索でも開く                                                                                  |
| コードブロック   | `<div class="code"><pre><code>`       | `snippet(box)`                                                                         | シンタックスハイライト、行番号、右上のコピーボタン。行番号はコピーされない                                                                                   |
| コードエディター | `<div class="dent field code-field">` | `code(box, { value, base, label, change })`                                            | `base`（元のコード）から変更した行の番号が濃くなる。シンタックスハイライトとコピーボタンも付く                                                               |

編集ツール（4 種類）:

| 部品                   | 置く要素                                                          | 作り方                                                                  | 機能・備考                                                                      |
| ---------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| 図形の編集             | `<div class="dent shapes">`                                       | `shapes(box, { width, height, items, selected, change })`               | 移動・拡大縮小・回転・複数選択ができる。`undo()`・`remove()`・`duplicate()`     |
| ステップシーケンサー   | `<div class="dent beats">`                                        | `beats(box, { rows: [["ド", 523.3]], cols, on, step, button, change })` | なぞると連続して入力できる。`play()`・`stop()`・`set()`・`clear()`              |
| 波形                   | `<div class="dent waveform">`                                     | `waveform(box, { length, bars, load, button, change })`                 | スライダーと同じ操作。`load` は `AudioBuffer` を返す。`seek(秒)`                |
| 分割パネルとツールバー | `<div class="panes">` に `<div>` を 2 つ、`<div class="toolbar">` | `panes(box, { home, min, rest })`、`toolbar(box, { tools, change })`    | 仕切りを左端まで動かすとパネルを閉じられる。入りきらないツールは「…」にまとめる |

グラフ（1 種類）とコンパクト版:

| 部品         | 置く要素                          | 作り方                                                                                | 機能・備考                                                                                      |
| ------------ | --------------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 数字カード   | `<div class="dent groove cards">` | `cards(box, { items, pick })` の後に `show([{ words, unit, rate }])`                  | カードを 1 つ選べる。`rate` は前回比（%）                                                       |
| 棒グラフ     | `<div class="dent chart">`        | `chart(box, { label, pick })` の後に `show({ values, axis, top, lines, words, say })` | なぞると、選択中の日を示す白いチップが動く。触れた棒の近くに値が表示される。縦軸は 0 から始まる |
| コンパクト版 | 親要素に `class="mini"`           | HTML のみ                                                                             | 高さは、マウスでは 32px、タッチでは 48px。`small`・`large` を付けると固定できる                 |

- `PlasticUI.clock(秒)` は、時間を `hh:mm:ss` 形式の文字列に変換します。
- 数字カードとグラフを連動させる場合は、カードの `pick` でグラフの `show` を呼びます（例: `sample/tools.js`）。
- 表と図形の編集は、タッチ・マウス・キーボードのどれでも操作できます。
- コンパクト版は、マウスで操作する、ツールの多い画面だけに使います。

## ルール

共通のルールは [`docs/foundations.md`](../docs/foundations.md) と [`docs/components.md`](../docs/components.md) にあります。Proto では、次のルールに従います。

- 操作する部分は常にくぼませる。影は薄くし、全方向に均等に付ける。
- 押すとさらに深く、ホバー時はその半分だけくぼむ。オンの間は、くぼんだまま差し色を付け、アイコンも塗る。無効な部品は、平らにして色を薄くし、位置は変えない。
- 背景色を付けるのは、その画面で最も重要なボタンと操作部品だけにし、説明や通知には付けない。削除ボタンは失敗の色で塗る。
- 動きは磁石を模す。引くと抵抗があり、近づくと吸い付いて止まる。ばねのような跳ね返りや行き過ぎは使わない。
- 1 つを選ぶ部品は、1 本のみぞでつなげる。選択中を示すチップは、みぞの形に合わせ、装飾を付けない。
- 無効な部品は、常にオフの状態にする。押すと、理由を画面下のお知らせに表示する。
- 値が変わる数字には等幅の数字を使い、左右に動かないようにする。時間は `hh:mm:ss`、日付は `2026-12-31`。
- 操作の結果と状態は、部品自体の変化で示し、周囲のレイアウトは動かさない。失敗と操作の結果は、画面下のお知らせでも伝える（JIS X 8341-3）。
- ボタンは意味がわかるアイコンだけにし、名前はホバー・長押し・フォーカスのときに表示する。サイドバー（デモの 9 番）と、選択した項目が広がるナビゲーション（デモの 3 番）の現在の項目だけは、名前を常に表示する。
- 長押しで実行するのは、元に戻す・削除・送信・保存だけにする。周りに円を表示して、ほかのボタンと区別する。1 秒で確定し、途中で離すと元に戻る。スマホでは、確定したときだけ短く振動させる。
- 音・動き・明暗のボタンは、上の帯の右端にまとめる。変更した設定は保存する。動きと明暗の初期値は OS の設定に合わせる。
- 枠線や縁は最小限にし、全体で統一する（下の「縁のルール」）。コードブロックのコピーボタンは、枠の中の右上に置く。コードエディターの変更した行に、縦線を付けない。入力欄に特別な枠を付けない。リング状のメニューは縁取りをせず、細い線で区切る。

### 縁のルール

**1 つの部品に付ける縁は 1 つだけ。** 線で囲まず、次のどれか 1 つで表します。

| 対象                   | 縁                                                                            | 変数      |
| ---------------------- | ----------------------------------------------------------------------------- | --------- |
| くぼみ                 | 内側の淡い影。色や画像はくぼみ全体に広げ、内側に別の縁を作らない              | `--rim`   |
| くぼみの中で動くチップ | 周囲の淡い影。くぼみとの隙間は 3px（複数の項目を並べる場合は 4px）            | `--lift`  |
| 前面に表示する面       | 周囲の広い影。くぼみ 1 本だけを浮かせる場合は、面を重ねず、くぼみ自体に付ける | `--float` |
| 区切り                 | 余白で区切る。余白だけでは区別できない場所だけ、1px の線を使う                | `--rule`  |
| 無効な部品             | 1px の線だけ                                                                  | `--step`  |

フォーカスの輪郭と、コントラストを上げる設定・ハイコントラスト表示での線は、このルールより優先します。

成功・失敗・リンク・コードの色には、[`color/`](../color/README.md) の計算結果を使います。オンの色は緑 1 色にし、色を付けない「現在の項目」は白いチップで示します。

## ほかのルールとの関係

- Proto は、ほかのテーマ（Enamel など）とは別のスタイルです。**色・影・角丸の値は、このフォルダーの `plastic-ui.css` を基準にします。**
- 時間は [`docs/foundations.md`](../docs/foundations.md) の数列（2^k と 3×2^k）から選んでいます。操作への反応は 96〜256ms、特別なエフェクトでも 384ms 以内です（AEL `motion_budget`）。スワイプ後の慣性スクロール（触れると止まる）と、読み込み中に繰り返す動きは、この上限の対象外です。
- イージングは、ほかのテーマと異なり、磁石のように、ゆっくり始まり、近づくほど速くなって止まるものを使います。
- 元に戻す・削除・送信・保存は 1024ms の長押しで確定し、途中で離すと何も実行されません（AEL `no_single_tap_destruction`）。
- 部品の中の文字は 12・14・15・16px で、「行の高さ ÷ 1.8」の計算式には従いません（デモページの見出しと本文は従っています）。狭い画面（511px 以下）では、すべて 16px にします。
- 動きを減らす設定では、位置と大きさを変えず、色と不透明度だけを変えます（AEL `reduced_motion`）。
- コントラストを上げる設定では縁に線を付け、ハイコントラスト表示では影の代わりに線を使います。
- 削除・通知・読み込みのエフェクト [`ui-fx/`](../ui-fx/README.md) は、Proto の部品には使いません。

## 動作確認

- PC の Chromium で、部品とナビゲーションの動作、スマホの幅、ダークモード、動きを減らす設定を、PR ごとにテストしています。
- Firefox・Safari と、iPhone・iPad・Android の実機では確認していません。
