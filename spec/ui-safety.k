import ael
import ael.ref
import ael.impl

# 画面のある作品に追加する、UI の安全性に関する共通の仕様。
#
# 使い方: 必要なものを .ael/system.k にコピーし、ref.component("ui") を
# 画面を担当する Component の ID に変更する。
# その Component（または Operation）に、次のように関連付ける:
#   satisfies = [ref.requirement("non_drag_alternative")]
#   preserves = [ref.invariant("no_single_tap_destruction")]
# 時間の値は docs/foundations.md の「動き」に合わせる。

ael.Requirement("non_drag_alternative") {
    title = "ドラッグや長押しの代替手段"
    statement = "ドラッグや長押しで行う操作は、キーボードやボタンなど、ドラッグを使わない方法でも同じ結果にできる。"
    description = "WCAG 2.2 AA の 2.5.7（ドラッグの代わり）と 2.1.1（キーボード）に合わせる。"
}

ael.Invariant("no_single_tap_destruction") {
    title = "1 回のタップで確定しない"
    statement = "元に戻せない操作は、1 回のタップや短い押下では決して確定しない。"
    category = "safety"
    scope = [ref.component("ui")]
    description = "確定の方法は、長押し（1024ms）、段階的な確認、取り消し期間のいずれか。代替手段（キーボード操作）にも同じルールを適用する。"
}

ael.Constraint("reduced_motion") {
    title = "動きを減らす設定に従う"
    statement = "利用者が動きを減らす設定にしているときは、位置・大きさ・回転を変えず、色と不透明度の変化だけで結果を示す（時間と長押しの手順は変えない）。"
    category = "compatibility"
    scope = [ref.component("ui")]
}

ael.Constraint("motion_budget") {
    title = "動きの時間の上限"
    statement = "通常の操作は 96〜256ms、特別なエフェクトでも 384ms 以内に収め、動きで利用者を待たせない。"
    category = "policy"
    scope = [ref.component("ui")]
    description = "時間は移動距離から計算する（24 × √距離 px。最小 96ms、最大 384ms）。利用者が押し続ける時間（長押しなど）は上限に含めない。停止ボタンのある動き続ける装飾にも適用しない（a11y/checklist.md の H7）。"
}

# テストがない間は unverified に理由を書く（書かないと ael check --strict が警告で失敗する）。
# テストを追加したら verified_by に変更する。
impl.Bind(ref.invariant("no_single_tap_destruction")) {
    unverified = [impl.Gap {reason = "テストがないため、1 回のタップで確定する不具合を検出できない。"}]
}
