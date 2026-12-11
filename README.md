# RE:STATUS（仮称）

現実世界のステータス可視化・育成シミュレーター。

いわゆる「なろう系」作品におけるステータス表示・スキルツリー・努力による成長体験を、現実のキャリアと人生設計に翻訳するツール／アプリ。

## 一文定義

登録時の「これまでの道のり鑑定」でキャリアと価値観を回答してもらい、類似した経歴の人々のキャリア履歴と市場データに基づく統計的アルゴリズムで、異世界風ステータス、進化ルート、伸ばすべきスキル、手に入り得る成果、期限付きクエストを提示する、現実世界の育成シミュレーター。人生をやり直すのではなく、これまでの経験を持ち越して次の章を設計する。

## これは何ではないか

- RPG風の自己診断アプリではない
- 習慣トラッカーではない（Habiticaの代替ではない）
- 転職マッチング／転職エージェントではない
- 占い・性格診断で才能を断定するものではない
- 総合スコアで人を格付けするものではない

## 中核体験

1. **ホーム「今日の冒険」**: 1タップチェックイン、休んでも消えない連続記録、HP申告、今日のクエストの次の一手、明日の予告、称号コレクション
2. **ステータス画面**: 汎用12スキルごとに現在値・証拠強度・伸びしろ・市場の追い風・本人の好みを表示
3. **進化ルート画面**: 深める／掛ける／広げる／越える／整えるの5ルート原型と解放条件を表示。価値観・ライフステージ・方向はいつでも変更でき、履歴が残る
4. **クエスト画面**: ルートから逆算した今週→1年の行動を、具体名・期限・完了条件・証拠・進捗率付きで表示
5. **おすすめ画面**: 書籍・資格・講座・コミュニティを具体名と公式概要リンク付きで提示
6. **世界情勢画面**: 制度・市場・AIなど外部環境の変化を、選択中ルートへの関係度順に提示

## 最初のユーザー

25〜44歳の社会人全般。特定個人・特定職種仕様にせず、汎用12スキル・12職種群テンプレート・5ルート原型で一般的な社会人キャリアを扱う。深く正確に作る職種群から順に横展開する。

## 開発体制の前提

- Muse（企画・調査・市場・ユーザー文脈・意思決定支援）
- Claude Code（このリポジトリ内での実装・テスト・リファクタリング）
- GitHub等のGitリポジトリを唯一の共有ソースとする
- 詳細は `docs/00_HANDOFF.md` を参照

## ドキュメント

| ファイル | 内容 |
|---|---|
| `CLAUDE.md` | Claude Codeが毎セッション読むプロジェクト指示 |
| `docs/00_HANDOFF.md` | MuseとClaude Codeの役割分担・連携手順 |
| `docs/01_PRD.md` | プロダクト要求定義 |
| `docs/02_MVP_SPEC.md` | MVPの画面・機能・受け入れ条件 |
| `docs/03_DATA_MODEL.md` | データモデルとスコアリング設計 |
| `docs/04_TECH_ARCHITECTURE.md` | 技術構成案と意思決定事項 |
| `docs/05_RESEARCH_NOTES.md` | 周辺調査メモと出典 |
| `docs/06_ROADMAP_TASKS.md` | フェーズ別タスク一覧 |
| `docs/07_CLAUDE_CODE_PROMPTS.md` | Claude Codeへ渡すコピペ用プロンプト |
| `docs/08_ALGORITHM_AND_DATA.md` | 診断・提案アルゴリズムとデータ戦略 |
| `docs/09_PLAN_SPEC_V02.md` | 企画・仕様 統合版 v0.2（最新・優先） |
| `docs/10_BUSINESS_MODEL.md` | 収益モデルと新規事業検討 |
| `docs/11_SPEC_V03_REVISIONS.md` | 言葉・汎用モデル・変化への対応（v0.3改訂） |
| `docs/12_QUEST_MODEL.md` | クエスト設計モデル（期限・完了条件・進捗・根拠） |
| `docs/13_RECOMMENDATION_CATALOG.md` | 具体名推薦カタログ（書籍・資格・行動と概要リンク） |
| `docs/14_RISK_COMPLIANCE_SECURITY.md` | 法令・コンプライアンス・情報セキュリティ論点と解決策 |
| `docs/15_UIUX_DESIGN.md` | UI/UXデザイン方針（異世界モチーフ、文字量削減、継続設計） |
| `docs/18_VALIDATION_KIT.md` | 10人検証キット（募集文・同意文・台本・判定基準。v0.4対応版） |
| `docs/17_PHASE0_ANSWERS.md` | Claude Code Phase 0への回答と決定 |
| `docs/16_HANDOFF_SUMMARY.md` | Claude Code引き継ぎサマリー（最初に読む統合版） |
| `data/README.md` | データ一覧（鑑定・スキル・ルート・クエスト・カタログ等。v0.4、仮置き係数を含む） |

## 起動手順

### 必要なもの

- Node.js 22以上（動作確認は v26）。`node --version` で確認する
- Git

### はじめて動かす

```bash
git clone <このリポジトリのURL>
cd re-status
npm install        # 依存関係のインストール（初回と package.json が変わったとき）
npm run dev        # 開発サーバーを起動
```

ターミナルに表示される URL（通常は http://localhost:5173 ）をブラウザで開く。止めるときは Ctrl+C。
5173番が使用中のときは、Vite が別の番号（5174 など）で起動するので、表示された URL を使う。
スマートフォン幅の見た目は、ブラウザの開発者ツールで幅375〜390pxにして確かめる。

### 本番と同じ形で確かめる

```bash
npm run build      # 型チェックのうえ dist/ に書き出す
npm run preview    # dist/ を http://localhost:4173 で表示
```

### 確認コマンド

```bash
npm run check      # 型チェック → lint → フォーマット確認 → テスト（変更のたびに通す）
```

個別コマンド: `npm run typecheck` / `npm run lint` / `npm run test` / `npm run format`（整形を直す）

### 知っておくこと

- 記録（鑑定の答え・クエスト・証拠など）はブラウザの中（localStorage の `re-status:state`）だけに保存され、外へは送られない。
  書き出し・読み込み・全削除は、画面右上の「手帳」から行う
- 開発者向けの「収益設計」「リスク」は `npm run dev` のときだけ手帳に出る。`npm run build` の成果物には含まれない
- データを変えるときは `data/README.md` を先に読む（`data/*.json` は `scripts/migrate-prototype-export.mjs` で作る）

### 技術構成

Vite + React + TypeScript（strict）、CSS Modules＋デザイントークン（`src/styles/tokens.css`）、
Zod、Vitest＋Testing Library、ESLint、Prettier（2026-12-11承認）。ダークテーマのみ。
データは `data/` のJSONと端末内保存（localStorage）のみで、認証・DB・課金・外部送信・AI連携はない。

```text
src/
  app/         画面の骨組み（下部タブ: ホーム/マップ/クエスト/図鑑/世界、ヘッダーの手帳）
  features/    画面ごとのフォルダ（画面モデルの純粋関数＋画面＋CSS＋テスト）
               home / diagnosis / map / quest / codex / world / notebook / promises / dev（開発者向け）
  components/  共通UI（線画アイコンなど）
  domain/      スコアリング等の純粋関数＋ユニットテスト
  data/        data/*.json の読み込みとZodスキーマ
  lib/         端末内保存（形式の移行・書き出し・読み込み・削除）
  styles/      デザイントークンと共通CSS
```

## 現在のステータス

- フェーズ: Phase 1 実装中。ホーム、鑑定、マップ／ステータス、クエスト、図鑑、世界、冒険の手帳、安心と約束まで実装（2026-12-11）
- 市場係数・価格は仮置きで、実統計データは未接続。世界情勢は一次情報の出典が確認できた知らせだけを表示する（WEF・O*NET・ESCOの3件、docs/20）
- 進捗と次の一手は `docs/SESSION_LOG.md` と `docs/06_ROADMAP_TASKS.md` を参照
