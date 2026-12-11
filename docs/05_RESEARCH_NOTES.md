# 05_RESEARCH_NOTES — 周辺調査メモ

調査日: 2026-12-10（MuseによるWeb検索ベース。数値は出典先の推計であり、確定値ではない）

## なろう系の世界観

- 「なろう系」は異世界転生・チート能力・主人公最強・ゲームのようなステータス表示などの型を含む作風として定着している。
- 「小説家になろう」は2026年10月時点で約134万作品、登録ユーザー約298万人とされる。
- 出典: https://japic.jp/what-is-narou-kei-meaning/
- 注意: 他社商標・作品名を製品名に使わない。世界観の構造（ステータス、スキルツリー、クエスト）だけを参考にする。

## 既存サービス

### Habitica
- 現実のタスク完了で経験値・ゴールド・アイテムが得られ、レベルで進捗を可視化するRPG型習慣アプリ。
- 出典: https://apps.apple.com/us/app/habitica-gamified-taskmanager/id994882113?at=at%3D1000lwqv
- 空白: 何を鍛えるべきかという方向性、市場接続、証拠による裏付け。

### クリフトンストレングス（ストレングスファインダー）
- 177問で34資質に順位をつけ、強みの型を示す診断。
- 出典: https://library.libecity.com/articles/01M1BKRS7KGPK2EB8Y9JR90ANH
- 空白: 静的診断であり、市場需要・日々の行動・証拠更新に接続しない。

### ミイダス／ビズリーチ等の市場価値診断
- 似た経歴のユーザーの年収実績や中央値から市場価値を示す。
- 出典: https://www.deeptech-tenshoku.com/news/ai-career-diagnosis-deeptech-2026
- 空白: 転職前提の現在価値であり、数年単位の育成ルート設計はない。

### 転職エージェントの報酬構造
- 採用企業が理論年収の30〜35％程度を成功報酬として支払うのが相場とされる。
- 出典: https://tenshoku.mynavi.jp/knowhow/magfaq/13/
- 示唆: 「今転職させる」ことに報酬が発生し、「今の場所で鍛える／副業で試す／平穏を選ぶ」ことには発生しない構造的偏り。ユーザー課金で利害を一致させる差別化の根拠。

## 市場環境

### AIキャリアコーチ市場
- 2025年54.8億ドル→2026年66.9億ドル→2030年148.2億ドルという成長予測（調査会社推計）。
- 出典: https://www.giiresearch.com/report/tbrc2013753-artificial-intelligence-ai-career-coach-global.html
- 注意: 一般的なAI助言はコモディティ化する。差別化は証拠台帳・市場データ・検証可能な数値に置く。

### スキル需要（WEF Future of Jobs 2025）
- AIとビッグデータが最も速く重要性を増すスキル。分析的思考、回復力、リーダーシップ、創造的思考等も上位。
- 出典: https://www.jetlearn.com/blog/wef-future-of-jobs-2025-what-the-report-actually-says-about-your-childs-career
- 示唆: モデルケース（サステナ開示×経営企画）では「開示×データ×AI」への進化ルートが合理的。

### サステナビリティ・コンサル市場
- 市場推計は調査会社により大きく異なる（定義差）。共通する方向性として、仕事の中心が初回報告作成から保証対応・サプライヤーデータ・脱炭素実行支援へ移る分析がある。EU CSRDの対象縮小（Omnibus）や、日本のSSBJ段階適用など制度変化の影響が大きい。
- 出典: https://www.credenceresearch.com/report/sustainability-consulting-and-esg-advisory-services-market
- 出典: https://growthmarketreports.com/report/esg-and-sustainability-consulting-services-market-global-industry-analysis
- 注意: 市場データはレンジと出典・日付を付けて扱い、単一推計を断定に使わない。

### スキル分類の土台
- ESCOは3,039の職業と13,939のスキルを28言語で提供する公開分類（公式表示、2026-12-11確認）。O*NET、LinkedIn Skills Graph等も存在する。
- 出典: https://esco.ec.europa.eu/en/about-esco/what-esco （旧メモの「約3,000職種・13,500以上」は二次資料の数字。詳細は docs/20）
- 示唆: 初期は一職種に絞った自前タクソノミーで深く作り、将来ESCO等と対応付ける。

## Claude Code連携に関する確認事項

- Claude Codeは `CLAUDE.md` を永続的なプロジェクト指示として毎セッション読む。
- 出典: https://code.claude.com/docs/en/memory.md
- インストールはネイティブインストーラ推奨、npm経由はNode.js 22以上が必要とされる（2026-12-10時点の調査）。
- プラン・料金は公式で要確認（本メモでは未検証）。
