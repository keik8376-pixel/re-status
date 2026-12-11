/**
 * 冒険の手帳: re-appraisal and the user's own data (書き出し・読み込み・削除, docs/14 §2 本人の権利).
 * Pure functions; the screen does the file download / upload and the confirmations.
 */
import type { Routes } from '../../data/schemas.ts';
import type { AppState } from '../../lib/appState.ts';

/**
 * Starts the diagnosis again from question 1. The previous answers stay as the starting choices,
 * so only what changed needs a tap. Quest records, evidence, the chosen route and the chapter
 * history are kept (docs/11 §3: 変更は失敗ではない、実績は引き継ぐ).
 */
export function restartDiagnosis(state: AppState): AppState {
  return {
    ...state,
    diagnosis: { ...state.diagnosis, currentStep: 0, responses: {}, completedAt: null },
  };
}

export interface DataSummary {
  /** Date of the last completed diagnosis, or null. */
  appraisedAt: string | null;
  routeName: string | null;
  cleared: number;
  evidence: number;
  checkins: number;
  saved: number;
  ownQuests: number;
}

/** What a data set holds, shown before replacing or deleting (so the user sees what changes). */
export function summarize(state: AppState, routes: Routes): DataSummary {
  const records = Object.values(state.questRecords);
  return {
    appraisedAt: state.diagnosis.completedAt,
    routeName: routes.items.find((r) => r.id === state.chosenRouteId)?.shortName ?? null,
    cleared: records.filter((r) => r.status === 'done').length,
    evidence: records.filter((r) => r.evidence.trim() !== '').length,
    checkins: new Set(state.checkins).size,
    saved: state.savedRecommendationIds.length,
    ownQuests: state.customQuests.length,
  };
}

export const exportFileName = (today: string) => `re-status-${today}.json`;

/** True when nothing has been recorded yet (then delete has nothing to remove). */
export function isEmpty(s: DataSummary): boolean {
  return (
    s.appraisedAt === null &&
    s.routeName === null &&
    s.cleared === 0 &&
    s.evidence === 0 &&
    s.checkins === 0 &&
    s.saved === 0 &&
    s.ownQuests === 0
  );
}
