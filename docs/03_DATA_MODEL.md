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

- `data/seed_kasai_profile.json`: モデルケース。数値はすべて仮置き・未検証であり、実在の評価ではない
- 実ユーザーのデータをシードに混ぜない
