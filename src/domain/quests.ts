/**
 * Quest progress (docs/12): deadline, progress, next step, extension, clear condition, EXP.
 * No penalties: overdue quests can be extended, dismissed quests can be restored (principle 4).
 */
import type { Quest, Quests } from '../data/schemas.ts';
import { addDays, daysBetween, type IsoDate } from './date.ts';
import { roundHalfUp } from './math.ts';

export type QuestStatus = 'todo' | 'doing' | 'done' | 'dismissed';

/** What the user has recorded for one quest (stored on the device). */
export interface QuestRecord {
  status: QuestStatus;
  /** Indexes of checked steps. */
  checkedSteps: number[];
  /** Evidence note (成果物URL、読了メモ、合格通知など). */
  evidence: string;
  /** Days added by extensions. */
  dueShift: number;
  completedAt?: IsoDate;
}

export const emptyRecord = (): QuestRecord => ({
  status: 'todo',
  checkedSteps: [],
  evidence: '',
  dueShift: 0,
});

export function dueDate(quest: Quest, record: QuestRecord, planStart: IsoDate): IsoDate {
  return addDays(planStart, quest.dueInDays + record.dueShift);
}

/** Days left until the due date; negative when overdue. */
export function daysLeft(
  quest: Quest,
  record: QuestRecord,
  planStart: IsoDate,
  today: IsoDate,
): number {
  return daysBetween(today, dueDate(quest, record, planStart));
}

export const isOpen = (record: QuestRecord): boolean =>
  record.status !== 'done' && record.status !== 'dismissed';

export function isOverdue(
  quest: Quest,
  record: QuestRecord,
  planStart: IsoDate,
  today: IsoDate,
): boolean {
  return isOpen(record) && daysLeft(quest, record, planStart, today) < 0;
}

/** Share of checked steps as 0-100; 100 once cleared. */
export function progress(quest: Quest, record: QuestRecord): number {
  if (record.status === 'done') return 100;
  const checked = new Set(record.checkedSteps.filter((i) => i >= 0 && i < quest.steps.length));
  return roundHalfUp((checked.size / quest.steps.length) * 100);
}

/** The first unchecked step, or null when every step is checked. */
export function nextStep(quest: Quest, record: QuestRecord): string | null {
  const index = quest.steps.findIndex((_, i) => !record.checkedSteps.includes(i));
  return index === -1 ? null : (quest.steps[index] ?? null);
}

export function toggleStep(record: QuestRecord, index: number): QuestRecord {
  const checked = record.checkedSteps.includes(index)
    ? record.checkedSteps.filter((i) => i !== index)
    : [...record.checkedSteps, index].sort((a, b) => a - b);
  const status: QuestStatus =
    record.status === 'done' || record.status === 'dismissed'
      ? record.status
      : checked.length > 0
        ? 'doing'
        : 'todo';
  return { ...record, checkedSteps: checked, status };
}

/** +N days (rules.extension), no penalty. */
export function extend(record: QuestRecord, rules: Quests['rules']): QuestRecord {
  return { ...record, dueShift: record.dueShift + rules.extension.days };
}

export const dismiss = (record: QuestRecord): QuestRecord => ({ ...record, status: 'dismissed' });

export const restore = (record: QuestRecord): QuestRecord => ({
  ...record,
  status: record.checkedSteps.length > 0 ? 'doing' : 'todo',
});

/** Evidence is required to clear, except for rest quests (principle 3). */
export function requiresEvidence(quest: Quest, rules: Quests['rules']): boolean {
  return !rules.clearCondition.evidenceExemptCategories.includes(quest.category);
}

export type ClearResult =
  { ok: true; record: QuestRecord } | { ok: false; reason: 'evidence-required' };

export function clear(
  quest: Quest,
  record: QuestRecord,
  rules: Quests['rules'],
  today: IsoDate,
): ClearResult {
  if (requiresEvidence(quest, rules) && record.evidence.trim() === '') {
    return { ok: false, reason: 'evidence-required' };
  }
  return { ok: true, record: { ...record, status: 'done', completedAt: today } };
}

/** EXP for a cleared quest. Completion without evidence (other than rest) counts as 0. */
export function questExp(
  quest: Quest,
  record: QuestRecord,
  data: Pick<Quests, 'horizons' | 'rules'>,
): number {
  if (record.status !== 'done') return 0;
  if (requiresEvidence(quest, data.rules) && record.evidence.trim() === '') return 0;
  return data.horizons.find((h) => h.id === quest.horizon)?.exp ?? 0;
}

export interface QuestWithRecord {
  quest: Quest;
  record: QuestRecord;
}

/** Open quests by nearest due date (ties keep the given order), at most `rules.routeProgress.nextActionsMax`. */
export function nextActions(
  items: readonly QuestWithRecord[],
  planStart: IsoDate,
  rules: Quests['rules'],
): QuestWithRecord[] {
  return items
    .filter((i) => isOpen(i.record))
    .map((i, order) => ({ i, order, due: dueDate(i.quest, i.record, planStart) }))
    .sort((a, b) => (a.due === b.due ? a.order - b.order : a.due < b.due ? -1 : 1))
    .slice(0, rules.routeProgress.nextActionsMax)
    .map((x) => x.i);
}

/** Average progress of the shown route's quests (rounded) and the number cleared. */
export function routeQuestProgress(items: readonly QuestWithRecord[]): {
  percent: number;
  cleared: number;
} {
  if (items.length === 0) return { percent: 0, cleared: 0 };
  const total = items.reduce((sum, i) => sum + progress(i.quest, i.record), 0);
  return {
    percent: roundHalfUp(total / items.length),
    cleared: items.filter((i) => i.record.status === 'done').length,
  };
}

/** Quests shown for a route: its chain plus the common quests (rest, weekly review). */
export function questsForRoute(routeId: keyof Quests['chains'], quests: Quests): Quest[] {
  return routeId === 'common'
    ? quests.chains.common
    : [...quests.chains[routeId], ...quests.chains.common];
}

/** Horizon for a user-made quest from its due days (rules.customQuest.horizonByMaxDueDays). */
export function horizonForDueDays(dueInDays: number, rules: Quests['rules']): Quest['horizon'] {
  const match = rules.customQuest.horizonByMaxDueDays.find(
    (h) => h.maxDays === null || dueInDays <= h.maxDays,
  );
  return match?.horizon ?? 'boss';
}
