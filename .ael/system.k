import ael
import ael.ref
import ael.impl

# kit の仕様。デモ、エフェクト、配色の計算、Proto が守るべき内容を定義する。
# docs/ のルールのうち、必ず守るものだけを書く。

# ---------- Intent ----------

ael.Requirement("reversible_ops_snap") {
    title = "元に戻せる操作は吸い付く動き"
    statement = "元に戻せる操作は、磁石が吸い付くように速く定位置に収まり、跳ね返らずに止まる。"
    description = "対象: チップの配置と入れ替え、ダイヤル、スライダー、画面の切り替え。近づくと、移動先の要素も 4px 近づく。"
}

ael.Requirement("irreversible_ops_repel") {
    title = "元に戻せない操作は押し返す動き"
    statement = "元に戻せない操作は、軽く触れただけでは磁石の同じ極のように押し返され、意図して操作したときだけ確定する。"
    description = "対象: チップを棚から外す、データの消去、元に戻せない一括実行。確定の方法は、ワイヤーを引きちぎる、カバーを開けてスイッチを入れる、長押しで封印を破る、のいずれか。"
}

ael.Requirement("touch_first") {
    title = "タッチで操作できる"
    statement = "デモのすべての動きは、スマホのタッチ操作で試せる。"
}

ael.Requirement("non_drag_alternative") {
    title = "ドラッグや長押しの代替手段"
    statement = "ドラッグや長押しで行う操作は、キーボードやボタンなど、ドラッグを使わない方法でも同じ結果にできる。"
    description = "WCAG 2.2 AA の 2.5.7（ドラッグの代わり）と 2.1.1（キーボード）に合わせる。代替手段でも、元に戻せない操作は 1 回押しただけでは確定しない。"
}

ael.Invariant("no_single_tap_destruction") {
    title = "1 回のタップで確定しない"
    statement = "元に戻せない操作は、1 回のタップや短い押下では決して確定しない。"
    category = "safety"
    scope = [ref.component("motion_prototype"), ref.component("plastic_ui")]
    description = "長押しは 1024ms linear、引きちぎる操作は限界の位置で 192ms 保持、一括実行はカバー・トグル・実行の 3 段階。代替手段（ボタンや Space・Enter の 1024ms の長押し）にも同じルールを適用する。"
}

ael.Constraint("motion_budget") {
    title = "動きの時間の上限"
    statement = "通常の操作は 96〜256ms、特別なエフェクトでも 384ms 以内に収め、動きで利用者を待たせない。"
    category = "policy"
    scope = [ref.component("motion_prototype"), ref.component("ui_fx"), ref.component("plastic_ui")]
    description = "時間は移動距離から計算する（24 × √距離 px を、2^k か 3×2^k の近い値にする。最小 96ms、最大 384ms）。位置が変わらない変化（色・不透明度・くぼみ）は 128ms、押下時は 96ms、連続する動きの間隔は 16ms。用途によって変えない。次の時間は上限に含めない: 誤操作を防ぐために利用者が押し続ける時間（長押しの 1024ms、引きちぎる操作の 192ms）、触れると止まる慣性スクロール、停止ボタンのある動き続ける装飾（a11y/checklist.md の H7）。"
}

ael.Constraint("reduced_motion") {
    title = "動きを減らす設定に従う"
    statement = "利用者が動きを減らす設定にしているときは、位置・大きさ・回転を変えず、色と不透明度の変化だけで結果を示す（時間と長押しの手順は変えない）。"
    category = "compatibility"
    scope = [ref.component("motion_prototype"), ref.component("ui_fx"), ref.component("plastic_ui")]
}

# ---------- Architecture ----------

ael.Component("motion_prototype") {
    title = "操作できるアニメーションのデモ"
    statement = "examples/motion-touch.html が、磁石の吸着と反発の動きを試せるデモを提供する。"
    runtime = "single_html_file"
    satisfies = [ref.requirement("reversible_ops_snap"), ref.requirement("irreversible_ops_repel"), ref.requirement("touch_first"), ref.requirement("non_drag_alternative")]
    preserves = [ref.invariant("no_single_tap_destruction")]
}

ael.Component("ui_fx") {
    title = "削除・通知・読み込みのエフェクト"
    statement = "ui-fx/ui-fx.js が、行を割って消す削除のエフェクト、帯で表示する完了の通知、立方体が動く読み込みのアニメーションを、1 つのファイルで提供する。"
    runtime = "browser_script"
}

ael.Component("theme_color") {
    title = "配色の計算"
    statement = "color/color.js が、テーマごとの差し色と地の色の 2 つから、面・文字・状態・分類・コードの色をすべて計算し、文字と地のコントラスト比を常に 4.5 以上にする。"
    runtime = "browser_script"
    description = "デモは color/index.html。成功と失敗の色は、どのテーマでも同じくらい目立つ明るさにする。コントラスト比を検査するツール color/contrast.mjs も含む。"
}

ael.Component("plastic_ui") {
    title = "Proto（白いプラスチック調の UI）"
    statement = "plastic-ui/ の plastic-ui.css・plastic-ui.js（基本の部品）と plastic-ops.css・plastic-ops.js（読み込み表示と操作の部品）、plastic-tools.css・plastic-tools.js（数値入力・表・図形の編集・グラフなどの部品とコンパクト版）が、操作する部分がくぼみ、中のチップが磁石のように動く部品を提供する。"
    runtime = "browser_script"
    description = "見た目の値は、この CSS を基準にする。デモは index.html。1 回の操作で確定する「スワイプできる行」とメニューは、元に戻せる操作だけに使う。"
    satisfies = [ref.requirement("reversible_ops_snap"), ref.requirement("irreversible_ops_repel"), ref.requirement("touch_first"), ref.requirement("non_drag_alternative")]
    preserves = [ref.invariant("no_single_tap_destruction")]
}

ael.Component("tokens") {
    title = "色と数値の一覧"
    statement = "scripts/ が、配色と数値の計算式から tokens.json・a11y/contrast.json・docs/contrast.md の表を生成し、リリースに添付するファイルを作る。"
    runtime = "node_script"
    uses = [
        ael.Use(ref.component("theme_color")) {purpose = "テーマごとの色を計算する"}
        ael.Use(ref.component("plastic_ui")) {purpose = "Proto の色を CSS から読み取る"}
    ]
}

# ---------- Behavior ----------

ael.Operation(ref.component("motion_prototype"), "swap_chip") {
    title = "ドラッグでチップを入れ替える"
    statement = "チップを 1 マス以内に近づけると移動先のチップが 4px 近づき、離すと 192ms で入れ替わって十字のエフェクトを表示する。"
    description = "代替手段: チップを選んで矢印キーを押すと、隣のマスと同じ動きで入れ替わる。元に戻せる操作なので、1 回で確定してよい。"
    satisfies = [ref.requirement("reversible_ops_snap"), ref.requirement("non_drag_alternative")]
}

ael.Operation(ref.component("motion_prototype"), "tear_delete") {
    title = "ワイヤーを引きちぎって消す"
    statement = "ワイヤーを限界まで引いて 192ms 保持すると切れて削除が確定し、途中で離すと元の位置に戻る。"
    errors = {released_early = "削除しない。tsume 192ms で元の位置に戻る。"}
    description = "代替手段: 「外す」ボタンを 1024ms 長押しする（Space・Enter も可）。短く押しただけでは押し返され、削除しない。"
    satisfies = [ref.requirement("irreversible_ops_repel"), ref.requirement("non_drag_alternative")]
    preserves = [ref.invariant("no_single_tap_destruction")]
}

ael.Operation(ref.component("motion_prototype"), "guarded_run") {
    title = "安全カバーを開けて実行する"
    statement = "一括実行は、カバーを開け、赤いトグルを入れ、実行ボタンを押す 3 段階の操作で実行される。"
    satisfies = [ref.requirement("irreversible_ops_repel")]
    preserves = [ref.invariant("no_single_tap_destruction")]
}

ael.Operation(ref.component("motion_prototype"), "hold_to_break") {
    title = "長押しで封印を破る"
    statement = "封印されたボタンは、タップでは押し返され、1024ms 長押ししたときだけ確定する。"
    errors = {tapped = "確定しない。push 192ms で押し返され、tsume 192ms で戻る。"}
    description = "代替手段: ボタンにフォーカスして、Space か Enter を 1024ms 長押しする。"
    satisfies = [ref.requirement("irreversible_ops_repel"), ref.requirement("non_drag_alternative")]
    preserves = [ref.invariant("no_single_tap_destruction")]
}

# ---------- Reasoning ----------

ael.Decision("magnet_metaphor") {
    title = "安全性を磁石の動きで表す"
    statement = "操作が元に戻せるかどうかを、磁石の吸着と反発の動きで区別できるようにする。"
    rationale = "危険な操作だけ動きを変えると、文字を読まなくても誤操作に気づける。"
    motivated_by = [ref.requirement("reversible_ops_snap"), ref.requirement("irreversible_ops_repel")]
    governs = [ref.component("motion_prototype"), ref.component("plastic_ui")]
}

ael.Decision("named_easings") {
    title = "2 種類の名前付きイージング"
    statement = "イージングは tsume と push の 2 種類だけを使い、押し返す動きの行きは push、ほかはすべて tsume にする。"
    rationale = "少数のイージングに名前を付けて使うと、すべてのデモと部品で同じ操作感を保ちやすい。"
    description = "tsume (.16,1,.3,1) は速く始まり、最後に吸い付くように止まる。push は (.1,.5,.5,1)。長押しの進み具合だけ linear。Proto（plastic_ui）は独自のイージングを使うため、対象外。"
    governs = [ref.component("motion_prototype"), ref.component("ui_fx")]
    motivated_by = [ref.constraint("motion_budget")]
    assumes = [ref.assumption("motion_values_in_sync")]
}

ael.Decision("source_of_truth_order") {
    title = "説明より値を優先する"
    statement = "値と説明が食い違っている場合は、色の計算式と plastic-ui.css、tokens.json、docs/ の説明の順に優先する。"
    rationale = "値は部品で実際に使われているが、説明は更新漏れが起きやすい。"
    governs = [ref.component("theme_color"), ref.component("plastic_ui"), ref.component("tokens")]
}

ael.Assumption("motion_values_in_sync") {
    title = "デモとトークンの値が一致"
    statement = "デモとエフェクトの時間とイージングは、tokens.json の motion と一致している。"
    if_broken = "デモの操作感とトークンの値が異なり、どちらを使うべきか判断できなくなる。"
    description = "HTML は ael check の解析対象ではないため、不一致を検出できない。動きの値を変更するときは、両方を更新する。"
}

# ---------- Bindings ----------

impl.Bind(ref.component("ui_fx")) {
    owns = [impl.glob("ui-fx/**", "エフェクトの実装・デモ・テスト")]
}

impl.Bind(ref.component("theme_color")) {
    owns = [impl.glob("color/**", "計算・デモ・ツール・テスト")]
}

impl.Bind(ref.component("plastic_ui")) {
    owns = [impl.glob("plastic-ui/**", "部品・デモ・テスト")]
}

impl.Bind(ref.component("tokens")) {
    owns = [impl.glob("scripts/**", "生成スクリプトとテスト")]
}

impl.Bind(ref.invariant("no_single_tap_destruction")) {
    unverified = [impl.Gap {reason = "Proto の長押しは plastic-ui/plastic-ui.test.mjs で確認している。examples/motion-touch.html には自動テストがないため、1 回のタップで確定する不具合を検出できない。"}]
}
