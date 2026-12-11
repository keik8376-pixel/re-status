# 03_DATA_MODEL — データモデルとスコアリング

作成日: 2026-12-10 / ステータス: ドラフト v0.1

## 基本方針

- スキル分類の土台は公開分類（ESCO等）を参考にしつつ、初期はコンサルタント職種に絞った自前タクソノミーで深く作る
- すべての数値は「値・根拠・更新日・確からしさ」をセットで持つ
- 仮置きデータには `isPlaceholder: true` を付ける

## 主要エンティティ

### UserProfile
- id, displayName, occupation, summary
- uniqueSkills: string[]（固有スキル）
- scarcityNotes: string[]（希少性の根拠）
- preferences: { workStyle, incomeGoal, freedomGoal, location, languages }

### Skill
- id, name, category（例: domain / business / tech / language / soft）
- description
- adjacentSkillIds: string[]（隣接スキル。習得しやすさの根拠）

### UserSkill（ステータスの核）
- userId, skillId
- currentLevel: 0-100（現在値）
- evidenceStrength: 0-4（0=未申告, 1=自己申告, 2=成果物, 3=第三者評価, 4=市場結果）
- growthPotential: 0-100（伸びしろ推定）+ confidence: low|medium|high
- marketTailwind: 0-100（市場の追い風）+ sourceUrl + updatedAt
- preference: 0-100（本人の好み・継続可能性）
- learningCost: 0-100（習得コスト。高いほど重い）
- isPlaceholder: boolean
- rationale: string（なぜこの数値か）

### Evidence
- id, userId, skillId
- type: self_report | artifact | certification | third_party | market_result
- title, url?, date, note
- 証拠が追加されると UserSkill.evidenceStrength と currentLevel の確からしさが更新される

### EvolutionRoute（進化ルート）
- id, name, type: royal | rare | global | slow_life | other
- description
- requiredSkills: { skillId, targetLevel }[]
- unlockConditions: string[]
- incomeRange: { min, max, currency, isPlaceholder, sourceUrl?, updatedAt? }
- freedomScore, estimatedMonths, risks: string[]

### Quest
- id, routeId?, horizon: daily | weekly | quarterly90 | boss | rest
- title, description, skillIds: string[]
- evidenceRequired: string（完了に必要な証拠の説明）
- status: todo | doing | done
- completedAt?, evidenceNote?

### WorldUpdate（世界情勢）
- id, date, title, summary, sourceUrl
- affectedSkillIds: string[]
- impact: positive | negative | neutral
- note（自分のステータスへの影響）

## スコアリング

### 投資優先度
```text
investmentPriority =
  (marketTailwind / 100)
  * (scarcity / 100)          # 希少性。初期は marketTailwind に含めてもよい
  * (adjacency / 100)         # 既存スキルとの近さ
  * (preference / 100)
  / max(learningCost / 100, 0.1)
```
- 結果は0-100に正規化して表示
- 各入力の根拠（rationale, sourceUrl, updatedAt）をUIで確認できること
- 計算は純粋関数として実装し、ユニットテストを書く

### 現在値の更新ルール（案）
- 自己申告のみ: currentLevel は上限を設ける（例: 証拠強度1では最大60）
- 成果物・資格: 上限を引き上げ
- 第三者評価・市場結果: 上限をさらに引き上げ、confidence を上げる
- 数値を下げる場合は、理由（市場変化・ブランク等）を履歴に残す

### 伸びしろの更新ルール（案）
- 初期値は隣接スキルと好みから推定し、confidence=low
- クエスト完了速度・証拠の質で推定を更新する（ベイズ的に少しずつ）
- 断定表現を使わない。「伸びやすい可能性が高い」等の表現にする

## シードデータ

- 2026-12-11: `data/prototype_export.json` から v0.4 構成へ移植。ファイル構成と課題は `data/README.md`、スキーマは `src/data/schemas.ts` を正とする
- `data/seed_model_cases.json`: 実在しないモデルケース5件（鑑定回答と期待値）。数値はすべて仮置き・未検証であり、実在の評価ではない
- 旧 `data/seed_kasai_profile.json`（コンサル向け9スキル・旧4ルート）は移植後に削除した（記録は SESSION_LOG 2026-12-11）

## v0.4での差分（2026-12-11）

- スキルは汎用12スキル・6カテゴリ、職種は12職種群、ルートは5原型（deepen / multiply / expand / cross / sustain）。旧 royal / rare / global / slow_life は `diagnosis.legacyGoalMapping` で対応付ける
- 投資優先度はプロトタイプの式を正とする: `min(100, round(追い風 × 隣接性 × 好み × (100−現在値)/100 ÷ max(習得コスト, 0.1) × 100))`（各因子は/100）。上記「スコアリング」の希少性因子は現時点で使わない
- クエストのhorizonに monthly を追加。status は todo / doing / done / dismissed（見送り）とし、ユーザー記録として端末内に保存する
- ドメイン関数は `src/domain/`（appraisal / quests / gamification / world / recommendations）。鑑定はモデルケース5件でプロトタイプの出力と完全一致することをテストで担保する
- 連続記録の解釈（2026-12-11 承認）: チェックインした日数を数える。1日の空きは1回だけ許し、その後6日連続で記録すると再び許す。最後の記録から「1日＋未使用の猶予」以内なら連続中として表示する
- 信頼度の上限75は、現行の13問では最大74のため実際には効かない（係数変更時の保険）
- おすすめの理由は理由コードと点数で返す。文言は画面で「なぜ、あなたに」が分かる短い一文とし、根拠らしく見せすぎない（2026-12-11 承認）。おすすめをクエスト化するときの「なぜ」はカタログ項目の概要を使う
- 実ユーザーのデータをシードに混ぜない
- 鑑定のとばし（2026-12-11、作業5）: どの問もとばせる。とばした問1つにつき確からしさを3下げる（下限0、仮置き。`diagnosis.scoring.confidence.skip`）。証拠の問をとばすと証拠0（自己申告のみ）、HPの問をとばすと中立の60として計算し、ホームのHPは変えない。とばした問は結果画面から答え直せる
- 道の選択（2026-12-11、作業6）: 選ぶ・選び直すたびに chapterHistory へ { 日付, ライフステージ, 価値観, 目指す方向, 選んだ道, 任意の理由 } を追加する。同じ道を選び直しても記録しない。クエストの記録・証拠はそのまま残る
- 到達度（2026-12-11 笠井さん決定）: 画面に出す到達度は、必要スキルごとの clamp((現在値−30) ÷ (目標値−30), 0, 1) の平均 × 100。ルート適合度の中で使う値は従来の min(1, 現在値 ÷ 目標値)（起点0）のまま。起点30を適合度にも使うと service のモデルケースで最適ルートが deepen→sustain に変わるため分けた。起点は `diagnosis.scoring.routeProgress` の displayBaseline / fitBaseline。地図の「合う理由の内訳」では適合度側の値を「スキルの近さ」と呼ぶ
- 図鑑（2026-12-11、作業8）: 順位はカタログの式のまま、HPだけホームの現在値で計算する。保存は savedRecommendationIds、クエスト化は customQuests に id `rec-{項目id}` で追加し、期限は追加した日から数える（dueInDays を計画開始日からの日数に換算）。理由1行の対応は docs/19 §7
- ステータスのレーダーはカテゴリ6軸（taxonomy.skillCategories の radarLabel）で、各軸は属するスキルの現在値の平均（四捨五入）
- 鑑定のHPの問はホームと同じ3択（絶好調90／ふつう60／つかれた30）とし、答えるとホームのHPにも反映する
- 進化ツリー（2026-12-11、docs/21）: data/evolution.json。各ルートに 第1進化・第2進化・最終真価 の3段階（名称は docs/21 の例、英語＋日本語、紋章）。最終真価は「目指す姿」と表示し、到達を約束しない。段階は順に進み、各段階は (1) その段階の道のクエスト（チェーンのうち期限の目安が7〜30日＝第1、90〜180日＝第2、365日＝最終）を証拠つき（休養は記録だけ）で 2／3／1件クリアし、(2) 必要スキルがそれぞれ 30 + (目標値−30) × 0.34／0.67／1（四捨五入）以上のとき達成。計算は src/domain/evolution.ts
- 証拠によるスキル値の伸び（2026-12-11 笠井さん決定、仮置き）: 証拠つきでクリアしたクエスト1件ごとに、そのクエストのスキルへ 週1・月2・90日3・1年5 を足す（休養は0）。スキルごとの上乗せは+30まで、値は85まで、鑑定の値がそれ以上なら変えない。チェックだけ・証拠なしでは上がらない。ステータス・必要スキル・到達度・進化の条件・図鑑と世界の計算はこの値を使い、クラス名と「いちばん合う道」は鑑定の値のまま（道を選んでいない人のホームのクエストが入れ替わらないように）。鑑定結果の再現テストは、伸びがないとき従来と一致することで担保
- 実データでの目安（モデルケース5件×5ルート）: 1本の道の8件をすべて証拠つきでクリアすると、全員が第1進化以上、多くは第2進化まで。最終真価には図鑑から足したクエストなど、さらに長い積み重ねが要る

## ユーザー記録（端末内保存、2026-12-11）

- 型とスキーマ: `src/lib/appState.ts`。鑑定の回答と途中位置、問ごとの回答／とばしの記録（schemaVersion 2 で追加）、目指すルート、章の更新履歴（任意の理由メモ）、HP（数値の自己申告のみ）、計画開始日、クエストごとの記録（状態・手順チェック・証拠メモ・延長日数・完了日）、自作クエスト、保存したおすすめ、チェックイン日、開発者向け画面の選択
- 保存: `src/lib/storage.ts`。localStorage の `re-status:state` に { schemaVersion, savedAt, state }。形式変更時は MIGRATIONS に変換関数を追加する。読めないデータは `re-status:state:unreadable-backup` に退避する
- 書き出し／読み込み: `kind: re-status-user-data` のJSON。読み込みは検証のみ行い、置き換えは画面で確認してから行う
- 全削除: 上記2キーを削除する。削除後は初期状態で表示し、次に何か記録するまで保存しない（store.deleteAll）
- 鑑定のやり直し（2026-12-11、作業9）: diagnosis の currentStep を0、responses を空、completedAt を null に戻し、answers は前回のまま残す（最初の選択として表示）。ほかの記録は変えない
- やり直し中の表示（2026-12-11 笠井さん決定、保存形式v3）: やり直しを始めるときに、前回の鑑定（answers・responses・completedAt）を diagnosis.previous に残す。答え終わるまで、ホーム・マップ・ステータス・図鑑・章の記録は previous を使い、答え終わったら previous を消して新しい鑑定に切り替える。v2 のデータは previous: null として読み込む
- 開発者向け（dev.businessSelectedIds / riskGateIds）: 収益の選択が空なら business.defaultSelectedIds を表示に使う
