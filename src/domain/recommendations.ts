/**
 * 図鑑のおすすめ順位 (data/catalog.json scoring). Deterministic; no revenue condition enters the
 * ranking (catalog.meta.affiliate). Reasons are returned as codes with their points: the
 * prototype's per-reason wording is not in the export, so the UI decides the wording.
 */
import type { Answers, Catalog, CatalogItem, Quest, RouteId, Routes } from '../data/schemas.ts';
import type { RouteFit, UserSkill } from './appraisal.ts';
import { roundHalfUp } from './math.ts';

export type ReasonCode =
  | 'targetRoute'
  | 'nearRoute'
  | 'goalRoute'
  | 'topSkill'
  | 'skillGap'
  | 'skillPriority'
  | 'occupation'
  | 'values'
  | 'english'
  | 'tech'
  | 'lifeStage'
  | 'lowTime'
  | 'riskStyle'
  | 'energy';

export interface Reason {
  code: ReasonCode;
  points: number;
  /** Skill the reason is about, for skill-based reasons. */
  skillId?: string;
  /** Route the reason is about, for route reasons (targetRoute, nearRoute, goalRoute). */
  routeId?: RouteId;
  /** Value (価値観) the reason is about, for the values reason. */
  valueId?: string;
}

export interface RankedItem {
  item: CatalogItem;
  score: number;
  /** Relative to the best item (best = 100, minimum 1). */
  relativeScore: number;
  /** Positive reasons, highest points first, at most scoring.reasonsMax. Empty → use scoring.fallbackReason. */
  reasons: Reason[];
  /** Every positive reason, highest points first (the wording picks one by type, docs/19 §4). */
  allReasons: Reason[];
}

export interface RecommendationContext {
  answers: Answers;
  userSkills: readonly UserSkill[];
  routeFits: readonly RouteFit[];
  topSkillIds: readonly string[];
  priorities: ReadonlyMap<string, number>;
  /** Chosen route, or null to use the best-fitting route. */
  chosenRouteId: RouteId | null;
  routes: Routes;
}

export function targetRouteId(
  ctx: Pick<RecommendationContext, 'chosenRouteId' | 'routeFits'>,
): RouteId | null {
  return ctx.chosenRouteId ?? ctx.routeFits[0]?.routeId ?? null;
}

export function scoreItem(
  item: CatalogItem,
  ctx: RecommendationContext,
  catalog: Catalog,
): { score: number; reasons: Reason[]; allReasons: Reason[] } {
  const s = catalog.scoring;
  const a = ctx.answers;
  const target = targetRouteId(ctx);
  const reasons: Reason[] = [];
  const add = (code: ReasonCode, points: number, about: Omit<Reason, 'code' | 'points'> = {}) => {
    if (points !== 0) reasons.push({ code, points, ...about });
  };

  if (target && item.routeIds.includes(target)) {
    add('targetRoute', s.targetRoute.inRoute, { routeId: target });
  } else {
    // routeFits is ordered best first, so the first match is the item's best-fitting route.
    const near = ctx.routeFits.find((f) => item.routeIds.includes(f.routeId));
    if (near && near.score >= s.targetRoute.fallbackFitThreshold)
      add('nearRoute', s.targetRoute.fallbackBonus, { routeId: near.routeId });
  }

  const goal = ctx.routes.items.find((r) => r.id === a.goal)?.id;
  if (goal && goal !== target && item.routeIds.includes(goal)) {
    add('goalRoute', s.goalRoute.bonus, { routeId: goal });
  }

  const targetRoute = ctx.routes.items.find((r) => r.id === target);
  for (const skillId of item.skillIds) {
    const rank = ctx.topSkillIds.indexOf(skillId) + 1;
    if (rank > 0)
      add('topSkill', s.perSkill.topRankBase - rank * s.perSkill.topRankStep, { skillId });

    const required = targetRoute?.requiredSkills.find((r) => r.skillId === skillId);
    const current = ctx.userSkills.find((u) => u.skillId === skillId)?.currentLevel ?? 0;
    const gap = required ? required.targetLevel - current : 0;
    if (gap >= s.perSkill.gapThreshold) {
      add('skillGap', Math.min(s.perSkill.gapMax, gap * s.perSkill.gapMultiplier), { skillId });
    }

    add(
      'skillPriority',
      roundHalfUp((ctx.priorities.get(skillId) ?? 0) * s.perSkill.priorityMultiplier),
      { skillId },
    );
  }

  if (item.occupations.includes(a.occupation)) add('occupation', s.occupationAffinity.bonus);

  for (const pair of s.values.pairs) {
    if (!a.values.includes(pair.value)) continue;
    const matches =
      (pair.routeId !== undefined && item.routeIds.includes(pair.routeId)) ||
      (pair.kind !== undefined && item.kind === pair.kind);
    if (matches) add('values', s.values.bonus, { valueId: pair.value });
  }

  if (item.skillIds.includes('english')) {
    if (s.english.bonusAnswers.includes(a.english)) add('english', s.english.bonus);
    else if (s.english.penaltyAnswers.includes(a.english)) add('english', s.english.penalty);
  }

  if (item.skillIds.some((id) => s.tech.skillIds.includes(id))) {
    if (s.tech.bonusAnswers.includes(a.tech)) add('tech', s.tech.bonus);
    else if (
      s.tech.penaltyAnswers.includes(a.tech) &&
      item.level.includes(s.tech.penaltyLevelKeyword)
    ) {
      add('tech', s.tech.penalty);
    }
  }

  if (s.lifeLoad.lifeStages.includes(a.lifeStage)) {
    if (item.heavy) add('lifeStage', s.lifeLoad.heavyPenalty);
    if (item.routeIds.includes('sustain')) add('lifeStage', s.lifeLoad.sustainBonus);
  }

  if (item.heavy && s.lowTime.answers.includes(a.studyTime)) add('lowTime', s.lowTime.heavyPenalty);

  if (s.risk.answers.includes(a.risk) && item.kind === s.risk.kind) add('riskStyle', s.risk.bonus);

  if (item.heavy && a.energy < s.energy.threshold) add('energy', s.energy.heavyPenalty);

  const raw = s.baseScore + reasons.reduce((sum, r) => sum + r.points, 0);
  const score = Math.max(s.finalScore.min, roundHalfUp(raw));
  const positive = reasons.filter((r) => r.points > 0).sort((x, y) => y.points - x.points);
  return { score, reasons: positive.slice(0, s.reasonsMax), allReasons: positive };
}

/** Whole catalog ranked by score; ties in Japanese name order. */
export function rankCatalog(catalog: Catalog, ctx: RecommendationContext): RankedItem[] {
  const scored = catalog.items.map((item) => ({ item, ...scoreItem(item, ctx, catalog) }));
  const best = Math.max(1, ...scored.map((x) => x.score));
  return scored
    .map((x) => ({ ...x, relativeScore: Math.max(1, roundHalfUp((x.score / best) * 100)) }))
    .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name, 'ja'));
}

/** 図鑑のTOP5: the best of each kind, plus the best remaining item (presentation.libraryTopPicks). */
export function libraryTopPicks(ranked: readonly RankedItem[], catalog: Catalog): RankedItem[] {
  const picks = catalog.kinds
    .map((k) => ranked.find((r) => r.item.kind === k.id))
    .filter((r): r is RankedItem => r !== undefined);
  const extra = ranked.find((r) => !picks.includes(r));
  return [...picks, ...(extra ? [extra] : [])].sort((a, b) => b.score - a.score);
}

/** 鑑定結果画面: the best book, credential and community (presentation.diagnosisPicks). */
export function diagnosisPicks(ranked: readonly RankedItem[]): RankedItem[] {
  return (['book', 'credential', 'community'] as const)
    .map((kind) => ranked.find((r) => r.item.kind === kind))
    .filter((r): r is RankedItem => r !== undefined);
}

/** Turns a catalog item into a quest (questConversion). The item summary is used as "why". */
export function questFromItem(
  item: CatalogItem,
  chosenRouteId: RouteId | null,
  catalog: Catalog,
): Quest {
  const c = catalog.questConversion;
  const fill = (t: string) =>
    t
      .replaceAll('{name}', item.name)
      .replaceAll('{urlLabel}', item.link.label)
      .replaceAll('{url}', item.link.url)
      .replaceAll('{firstStep}', item.firstStep);
  const routeId =
    chosenRouteId && item.routeIds.includes(chosenRouteId)
      ? chosenRouteId
      : (item.routeIds[0] ?? null);
  return {
    id: `rec-${item.id}`,
    routeId,
    category: c.categoryByKind[item.kind],
    horizon: c.dueByKind[item.kind].horizon,
    dueInDays: c.dueByKind[item.kind].dueInDays,
    title: fill(c.titleByKind[item.kind]),
    skillIds: item.skillIds,
    effort: item.effort,
    doneWhen: c.doneWhenByKind[item.kind],
    steps: c.steps.map(fill),
    why: item.summary,
    sourceId: c.sourceIdByKind[item.kind],
    evidenceRequired: c.evidenceByKind[item.kind],
  };
}
