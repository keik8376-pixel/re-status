# 00_HANDOFF — Muse と Claude Code の連携設計

作成日: 2026-12-10
対象: 笠井さん（プロダクトオーナー）、Muse（企画・調査担当）、Claude Code（実装担当）

## 前提確認（2026-12-10時点）

- Muse側の作業環境（このVM）には `claude` コマンドはインストールされていない（`which claude` で未検出）。
- したがって現時点では、MuseからClaude Codeを直接操作する連携は成立していない。
- 連携の実体は「共有リポジトリ＋ドキュメント」である。Claude Codeはプロジェクト直下の `CLAUDE.md` を毎セッション読み、永続的な指示として使う仕組みを持つ。
- 参照: https://code.claude.com/docs/en/memory.md

## 役割分担

| 担当 | 役割 | 成果物 |
|---|---|---|
| 笠井さん | 最終意思決定、実ユーザーとしての検証、優先順位 | 承認、フィードバック |
| Muse | 企画具体化、市場・競合調査、PRD/仕様策定、意思決定の整理、進捗の壁打ち | `docs/` 配下の仕様・調査メモ |
| Claude Code | リポジトリ内での実装、テスト、リファクタリング、技術的実現性の検証 | コード、テスト、SESSION_LOG |

重要な境界:
- Museはコードの最終形を保証しない。実装の正はリポジトリのコードとテスト。
- Claude Codeはプロダクト原則（CLAUDE.md）を上書きしない。原則に反する実装提案は、理由と代替案を添えて笠井さんに確認する。
- どちらも、仕様変更をしたらドキュメントを更新する。チャット履歴だけに決定を残さない。

## 連携フロー

```text
1. Museで企画・調査・仕様を更新（docs/）
2. 笠井さんがGitHubリポジトリへ反映（またはClaude Code側の作業フォルダへ同期）
3. Claude Codeをリポジトリ直下で起動し、CLAUDE.md + docs/ を読ませる
4. Claude Codeが計画提示 → 笠井さん承認 → 実装 → テスト → SESSION_LOG追記
5. 結果・課題をClaude（企画側）へ持ち帰り、次の仕様・優先順位を決める
```

## セットアップ手順（笠井さんのPC側）

### 1. Claude Code のインストール

公式ドキュメントで最新手順を確認すること。2026-12-10時点の調査では、ネイティブインストーラが推奨とされている。

- macOS / Linux / WSL: `curl -fsSL https://claude.ai/install.sh | bash`
- Windows PowerShell: `irm https://claude.ai/install.ps1 | iex`
- npm経由（Node.js 22以上）: `npm install -g @anthropic-ai/claude-code@latest`（`sudo` は使わない）

インストール後: `claude --version` で確認し、初回起動で認証する。
プラン・料金・利用条件はAnthropic公式で確認すること（本ドキュメントでは未検証）。

### 2. リポジトリの用意

```bash
# このフォルダ一式を作業PCへ持ってきたうえで
cd re-status
git init
git add .
git commit -m "docs: initial handoff package for Claude Code"
# GitHubにリポジトリを作る場合は remote を追加して push
```

### 3. 最初のセッション

`docs/07_CLAUDE_CODE_PROMPTS.md` の「Phase 0 プロンプト」をそのまま渡す。
いきなりコードを書かせず、理解の確認と計画提示から始める。

## 現在地（2026-12-11更新）
- Muse側プロトタイプは改修済みで、ホーム「今日の冒険」、鑑定13問、汎用モデル、具体名カタログ38件、クエストチェーン、世界情勢、収益・リスク画面、UI/UXリデザインまで反映済み
- 実統計データは未接続で、市場係数・価格は仮置き。認証・課金・AI APIは未実装
- まず `docs/16_HANDOFF_SUMMARY.md` を読み、次に必読docsを読むこと

## 同期ルール

- 仕様の正: `docs/16_HANDOFF_SUMMARY.md` と新しい日付のdocs（矛盾時は新しい方を優先）
- 実装の正: コード＋テスト
- 決定の記録: `docs/04_TECH_ARCHITECTURE.md` の決定ログ / ADR
- 進捗の記録: `docs/SESSION_LOG.md`（Claude Codeが各セッション末に追記）
- Muse側で新しい調査・決定が出たら、チャットで終わらせず該当docsへ反映してからClaude Codeへ渡す

## 将来の直接連携の選択肢（未決定）

- GitHubリポジトリを介した非同期連携（推奨・まずこれ）
- 同じPC／同じフォルダをClaude Codeと共有する運用
- MCP等のツール連携（必要性が出てから検討。初期は過剰）

直接連携を検討する前に、まずドキュメント駆動で1サイクル回し、どこがボトルネックかを確認する。
