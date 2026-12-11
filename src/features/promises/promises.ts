/**
 * 安心と約束 (docs/14 §9): the boundaries, promises and things this app does not do, for users.
 * Our own policies (CLAUDE.md principles, docs/14), not facts about the world: no statistics,
 * names of outside services or URLs here. Change the policy in docs first, then this copy.
 */
export interface Pledge {
  id: string;
  /** One line, shown always. */
  title: string;
  /** Short detail, folded. */
  body: string;
}

export const PROMISES: readonly Pledge[] = [
  {
    id: 'no-placement',
    title: '転職をすすめて報酬を受け取りません',
    body: '求人の紹介、応募の代行、企業への推薦はしません。「今の場所で続ける」「休む」も、正解のひとつです。',
  },
  {
    id: 'no-guarantee',
    title: '収入や昇進を約束しません',
    body: 'まだ統計データにつないでいないため、収入の数字は出していません。仮置きの数値には「仮置き」と表示します。',
  },
  {
    id: 'no-verdict',
    title: '才能を断定せず、ひとつの点数で格付けしません',
    body: '伸びしろは推定で、確からしさと一緒に示します。LvやEXPは続けた記録で、能力の評価ではありません。',
  },
  {
    id: 'your-data',
    title: '記録はあなたのものです',
    body: '記録はこの端末の中だけにあり、外へ送りません。企業へ個人の情報を渡さず、データを売りません。書き出しと削除は、手帳からいつでもできます。',
  },
  {
    id: 'no-ads',
    title: '広告・アフィリエイトはありません',
    body: 'おすすめの順位に、収益は関係しません。将来入れる場合は「広告」と表示し、順位とは切り離します。',
  },
  {
    id: 'not-advice',
    title: '専門家の助言の代わりではありません',
    body: '医療・法律・税務・投資について、個別の判断はできません。HPは体調の自己申告で、診断ではありません。',
  },
  {
    id: 'side-work',
    title: '副業は、勤務先の決まりを確かめてから',
    body: '副業や社外活動のクエストは、就業規則や契約を確かめてから進めてください。',
  },
];

/** Shown last, on its own: where to turn when things are hard (no service names invented). */
export const CARE_NOTE =
  'つらさが続くときは、ひとりで抱えず、医療機関や公的な相談窓口に相談してください。';
