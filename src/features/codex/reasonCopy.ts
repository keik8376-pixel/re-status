/**
 * One short line for 「なぜ、あなたに」 under each recommendation (docs/19 is the source of the
 * wording; change it there first). Pure: reason codes from src/domain/recommendations.ts → text.
 *
 * Mapping of the 14 reason codes to the 9 types of docs/19 §3 (approved 2026-12-11):
 * - skill (TOP3との一致)   ← topSkill
 * - route (ルートとの一致)  ← targetRoute, nearRoute, goalRoute
 * - adjacent (強みとの隣接) ← occupation (the occupation the user answered)
 * - evidence (証拠がまだ薄い) ← skillGap (skill levels rise only with evidence, principle 3)
 * - values (価値観との一致) ← values
 * - time (使える時間に合う)  ← derived: little study time answered and the item is not heavy
 * - hp (HPが低めの時期)     ← derived: HP below the catalog threshold and the item is not heavy;
 *                             it wins over the others (docs/19 §4)
 * - transition (ライフステージの転機) ← lifeStage (positive only)
 * - fallback (決まり文句)
 * english, tech, riskStyle and skillPriority have no type: the next reason, else the fallback.
 * (time and hp are only penalties in the scoring, so the positive wording is derived here from
 * the same thresholds.)
 */
import type { CatalogItem, Catalog, Diagnosis, Routes, Taxonomy } from '../../data/schemas.ts';
import type { Reason } from '../../domain/recommendations.ts';
import type { Answers } from '../../data/schemas.ts';

export type ReasonType =
  | 'skill'
  | 'route'
  | 'adjacent'
  | 'evidence'
  | 'values'
  | 'time'
  | 'hp'
  | 'transition'
  | 'fallback';

/** docs/19 §4: when several apply, the first in this order is shown. */
export const REASON_ORDER: readonly ReasonType[] = [
  'skill',
  'route',
  'adjacent',
  'evidence',
  'values',
  'time',
  'hp',
  'transition',
];

/** docs/19 §3, word for word. */
const TEMPLATES: Record<ReasonType, string> = {
  skill: '{skill}を伸ばす次の一手に',
  route: '「{route}」の道の装備として',
  adjacent: '{strength}の経験を活かして広げる',
  evidence: '{skill}の証拠を残す一歩に',
  values: '大事にしたい「{value}」に沿って',
  time: '週{time}でも進められる大きさ',
  hp: '今は軽めに。回復しながら進める',
  transition: '次の章の準備として',
  fallback: '気になったら、道具屋をのぞいてみて',
};

export interface CopyData {
  taxonomy: Taxonomy;
  routes: Routes;
  diagnosis: Diagnosis;
  catalog: Catalog;
}

export interface ReasonLine {
  type: ReasonType;
  text: string;
  /** Points of the strongest reason behind this line; 0 for lines derived here (time, hp, fallback). */
  points: number;
}

const optionLabel = (diagnosis: Diagnosis, questionId: string, value: string) =>
  diagnosis.questions
    .find((q) => q.id === questionId)
    ?.options.find((o) => String(o.value) === value)?.label;

/** Route short name without the trailing ルート: 深めるルート → 深める. */
const routeWord = (routes: Routes, id: string | undefined) =>
  routes.items.find((r) => r.id === id)?.shortName.replace(/ルート$/, '');

const skillWord = (taxonomy: Taxonomy, id: string | undefined) =>
  taxonomy.skills.find((s) => s.id === id)?.shortName;

function fill(type: ReasonType, values: Record<string, string>, points: number): ReasonLine {
  const text = TEMPLATES[type].replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? '');
  return { type, text, points };
}

/** Every type that applies to this item, each with its text (no duplicates, first wins). */
export function reasonCandidates(
  item: CatalogItem,
  reasons: readonly Reason[],
  answers: Answers,
  data: CopyData,
): ReasonLine[] {
  const out = new Map<ReasonType, ReasonLine>();
  // Reasons come highest points first, so the first reason of a type is its strongest.
  const put = (type: ReasonType, values: Record<string, string | undefined>, points = 0) => {
    if (out.has(type) || Object.values(values).some((v) => !v)) return;
    out.set(type, fill(type, values as Record<string, string>, points));
  };
  const sorted = [...reasons].sort((x, y) => y.points - x.points);

  for (const r of sorted) {
    switch (r.code) {
      case 'topSkill':
        put('skill', { skill: skillWord(data.taxonomy, r.skillId) }, r.points);
        break;
      case 'targetRoute':
      case 'nearRoute':
      case 'goalRoute':
        put('route', { route: routeWord(data.routes, r.routeId) }, r.points);
        break;
      case 'occupation':
        put(
          'adjacent',
          { strength: optionLabel(data.diagnosis, 'occupation', answers.occupation) },
          r.points,
        );
        break;
      case 'skillGap':
        put('evidence', { skill: skillWord(data.taxonomy, r.skillId) }, r.points);
        break;
      case 'values':
        put(
          'values',
          { value: r.valueId ? data.diagnosis.labels.values[r.valueId] : undefined },
          r.points,
        );
        break;
      case 'lifeStage':
        put('transition', {}, r.points);
        break;
      default:
        // english, tech, riskStyle, skillPriority, lowTime, energy: no wording of their own.
        break;
    }
  }

  const sc = data.catalog.scoring;
  if (!item.heavy && answers.studyTime && sc.lowTime.answers.includes(answers.studyTime)) {
    const label = optionLabel(data.diagnosis, 'studyTime', answers.studyTime);
    put('time', { time: label?.replace(/^週/, '').replace(/くらい$/, '') });
  }
  if (!item.heavy && answers.energy < sc.energy.threshold) put('hp', {});
  return REASON_ORDER.flatMap((t) => out.get(t) ?? []);
}

/** The one line shown: HP first when it applies (docs/19 §4), else by type order, else fallback. */
export function reasonLine(
  item: CatalogItem,
  reasons: readonly Reason[],
  answers: Answers,
  data: CopyData,
): ReasonLine {
  return pickLine(reasonCandidates(item, reasons, answers, data));
}

const FALLBACK: ReasonLine = { type: 'fallback', text: TEMPLATES.fallback, points: 0 };

/** HP first when it applies (docs/19 §4), else by type order, else the fixed line. */
function pickLine(candidates: readonly ReasonLine[]): ReasonLine {
  return candidates.find((c) => c.type === 'hp') ?? candidates[0] ?? FALLBACK;
}

/**
 * docs/19 §4-2: an alternative counts as "close" when its points are at most this far below the
 * line it replaces. Wording rule, not a statistic.
 */
export const SPREAD_CLOSE_POINTS = 10;

export interface LineInput {
  item: CatalogItem;
  reasons: readonly Reason[];
}

/**
 * Lines for a short list shown together (図鑑の上位5件, 鑑定結果の3件), so the same type does not
 * repeat down the list (docs/19 §4-2). The first item keeps its normal line. A later item whose
 * type is already shown takes another type of its own that is not shown yet and is close in
 * points (the strongest of those). With none, it keeps its line. The HP line is never replaced.
 */
export function spreadLines(
  list: readonly LineInput[],
  answers: Answers,
  data: CopyData,
): ReasonLine[] {
  const shown = new Set<ReasonType>();
  return list.map(({ item, reasons }, i) => {
    const candidates = reasonCandidates(item, reasons, answers, data);
    let line = pickLine(candidates);
    if (i > 0 && shown.has(line.type) && line.type !== 'hp' && line.type !== 'fallback') {
      const base = line.points;
      const alt = candidates
        .filter((c) => !shown.has(c.type) && c.points > 0 && c.points >= base - SPREAD_CLOSE_POINTS)
        .sort((x, y) => y.points - x.points)[0];
      if (alt) line = alt;
    }
    shown.add(line.type);
    return line;
  });
}
