/**
 * 冒険の記録 and 今週進んだこと (docs/21 §3): everything the user has built up, by date, derived
 * only from what is stored with a date (clears, check-ins, chapter entries). Titles are dated by
 * replaying those records; a title whose metric has no date (saving recommendations) is left out
 * rather than given an invented date. Nothing here is a penalty: a quiet week is shown as rest.
 */
import type { Gamification, Quests, RouteId } from '../../data/schemas.ts';
import { addDays, type IsoDate } from '../../domain/date.ts';
import { countsAsCleared } from '../../domain/evolution.ts';
import { levelFor, normalizeCheckins, streak } from '../../domain/gamification.ts';
import { questExp } from '../../domain/quests.ts';
import type { AppState } from '../../lib/appState.ts';
import {
  grownAppraisal,
  levelsOf,
  questItems,
  roadEvolution,
  type EvolutionData,
} from '../evolution/evolutionModel.ts';
import { activeRouteId } from '../home/homeModel.ts';

export interface LogData extends EvolutionData {
  gamification: Gamification;
}

export type LogKind = 'clear' | 'evolution' | 'level' | 'title' | 'chapter';

export interface LogEntry {
  date: IsoDate;
  kind: LogKind;
  title: string;
  /** Evidence (入れた材料), a chapter note, or what a title was for. */
  detail: string | null;
}

/** The state as it was at the end of a day: quests cleared later are taken as not yet cleared. */
function asOf(state: AppState, day: IsoDate): AppState {
  const questRecords = Object.fromEntries(
    Object.entries(state.questRecords).map(([id, r]) => [
      id,
      r.status === 'done' && (r.completedAt ?? '') > day
        ? { ...r, status: 'doing' as const, completedAt: undefined }
        : r,
    ]),
  );
  return {
    ...state,
    questRecords,
    checkins: state.checkins.filter((d) => d <= day),
    chapterHistory: state.chapterHistory.filter((c) => c.date <= day),
  };
}

function clears(state: AppState, quests: Quests) {
  return questItems(state, quests)
    .filter((i) => i.record.status === 'done' && i.record.completedAt)
    .map((i) => ({ ...i, date: i.record.completedAt as IsoDate }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Every dated moment, newest first. */
export function adventureLog(state: AppState, data: LogData): LogEntry[] {
  const g = data.gamification;
  const entries: LogEntry[] = [];
  const done = clears(state, data.quests);
  const checkins = normalizeCheckins(state.checkins);

  for (const c of done) {
    const counted = countsAsCleared(c.quest, c.record, data.quests.rules);
    entries.push({
      date: c.date,
      kind: 'clear',
      title: c.quest.title,
      detail: c.record.evidence.trim()
        ? c.record.evidence.trim()
        : counted
          ? '休養（記録のみ）'
          : '証拠なし（EXPと液面には数えていません）',
    });
  }

  state.chapterHistory.forEach((c, i) => {
    const name = data.routes.items.find((r) => r.id === c.chosenRouteId)?.shortName ?? '';
    entries.push({
      date: c.date,
      kind: 'chapter',
      title: i === 0 ? `${name}で次の章へ` : `${name}へ道を選び直した`,
      detail: c.note ?? null,
    });
  });

  // Days on which something dated happened, in order: replay EXP, titles and evolution on them.
  const days = [...new Set([...checkins, ...done.map((c) => c.date)])].sort();

  // Level-ups: EXP from check-ins and clears up to each day.
  let lastLevel = levelFor(0, g).level;
  for (const day of days) {
    const s = asOf(state, day);
    const exp =
      normalizeCheckins(s.checkins).length * g.checkinExpPerDay +
      clears(s, data.quests).reduce((sum, c) => sum + questExp(c.quest, c.record, data.quests), 0);
    const info = levelFor(exp, g);
    if (info.level > lastLevel) {
      entries.push({
        date: day,
        kind: 'level',
        title: `Lv${info.level} ${info.title}`,
        detail: null,
      });
      lastLevel = info.level;
    }
  }

  // Titles whose metric has dates.
  for (const b of g.badges) {
    let date: IsoDate | undefined;
    if (b.metric === 'checkinTotal') date = checkins[b.threshold - 1];
    if (b.metric === 'clearedCount') date = done[b.threshold - 1]?.date;
    if (b.metric === 'chosenRoute') date = state.chapterHistory.find((c) => c.chosenRouteId)?.date;
    if (b.metric === 'streak') date = checkins.find((d) => streak(checkins, d, g) >= b.threshold);
    if (date) entries.push({ date, kind: 'title', title: b.name, detail: b.condition });
  }

  // Evolution on the road the user follows now, replayed over the clear days.
  const routeId = activeRouteId(state, data);
  if (routeId) {
    let reached = 0;
    for (const day of [...new Set(done.map((c) => c.date))]) {
      const status = roadEvolution(asOf(state, day), data, routeId);
      if (!status) continue;
      for (const gate of status.gates) {
        if (gate.stage <= status.reached && gate.stage > reached) {
          entries.push({
            date: day,
            kind: 'evolution',
            title: `${gate.label} ${gate.nameEn}（${gate.nameJa}）`,
            detail: null,
          });
        }
      }
      reached = Math.max(reached, status.reached);
    }
  }

  const order: Record<LogKind, number> = { evolution: 0, level: 1, title: 2, clear: 3, chapter: 4 };
  return entries.sort((a, b) =>
    a.date !== b.date ? (a.date < b.date ? 1 : -1) : order[a.kind] - order[b.kind],
  );
}

export interface WeeklyReview {
  from: IsoDate;
  to: IsoDate;
  checkinDays: number;
  clears: number;
  /** Clears with evidence this week (材料を入れた数). */
  evidence: number;
  exp: number;
  /** Skills that rose this week through evidence, with the values before and now. */
  skills: { skillId: string; name: string; from: number; to: number }[];
  /** Evolution, level-ups and titles this week. */
  moments: LogEntry[];
  routeId: RouteId | null;
}

/** 今週進んだこと: the last 7 days, today included. */
export function weeklyReview(state: AppState, data: LogData, today: IsoDate): WeeklyReview {
  const from = addDays(today, -6);
  const inWeek = (d: IsoDate) => d >= from && d <= today;
  const before = asOf(state, addDays(from, -1));
  const g = data.gamification;

  const weekClears = clears(state, data.quests).filter((c) => inWeek(c.date));
  const checkinDays = normalizeCheckins(state.checkins).filter(inWeek).length;
  const exp =
    checkinDays * g.checkinExpPerDay +
    weekClears.reduce((sum, c) => sum + questExp(c.quest, c.record, data.quests), 0);

  const hasAppraisal = state.diagnosis.completedAt !== null || state.diagnosis.previous !== null;
  const now = hasAppraisal ? levelsOf(grownAppraisal(state, data)) : new Map<string, number>();
  const then = hasAppraisal ? levelsOf(grownAppraisal(before, data)) : new Map<string, number>();
  const skills = [...now]
    .filter(([id, v]) => v > (then.get(id) ?? v))
    .map(([skillId, to]) => ({
      skillId,
      name: data.taxonomy.skills.find((s) => s.id === skillId)?.shortName ?? skillId,
      from: then.get(skillId) ?? to,
      to,
    }));

  return {
    from,
    to: today,
    checkinDays,
    clears: weekClears.length,
    evidence: weekClears.filter((c) => c.record.evidence.trim() !== '').length,
    exp,
    skills,
    moments: adventureLog(state, data).filter(
      (e) => inWeek(e.date) && (e.kind === 'evolution' || e.kind === 'level' || e.kind === 'title'),
    ),
    routeId: activeRouteId(state, data),
  };
}
