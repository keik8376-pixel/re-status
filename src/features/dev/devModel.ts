/**
 * Developer-only screens (docs/17 §5): 収益設計 and リスク. Never part of the user-facing app:
 * the screens are reachable only in a development build (import.meta.env.DEV).
 */
import type { DevBusiness, DevRisks } from '../../data/schemas.ts';
import type { AppState } from '../../lib/appState.ts';
import { roundHalfUp } from '../../domain/math.ts';

/** The stored selection, or the data's default before anything was chosen. */
export function selectedRevenueIds(state: AppState, business: DevBusiness): string[] {
  return state.dev.businessSelectedIds.length > 0
    ? state.dev.businessSelectedIds
    : business.defaultSelectedIds;
}

export function toggleRevenue(state: AppState, business: DevBusiness, id: string): AppState {
  const current = selectedRevenueIds(state, business);
  const next = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
  return { ...state, dev: { ...state.dev, businessSelectedIds: next } };
}

export interface Portfolio {
  count: number;
  /** Mean of the selected options' alignment (5-point hypothesis), one decimal; null if none. */
  averageAlignment: number | null;
  /** business.portfolioRules: options with ads or affiliate need disclosure and separation. */
  needsDisclosureWarning: boolean;
}

/** Options whose model is advertising or affiliate referral (portfolio rule 2). */
const DISCLOSURE = /広告|アフィリエイト|送客/;

export function portfolio(state: AppState, business: DevBusiness): Portfolio {
  const ids = selectedRevenueIds(state, business);
  const chosen = business.revenueOptions.filter((o) => ids.includes(o.id));
  const sum = chosen.reduce((s, o) => s + o.alignment, 0);
  return {
    count: chosen.length,
    averageAlignment: chosen.length ? roundHalfUp((sum / chosen.length) * 10) / 10 : null,
    needsDisclosureWarning: chosen.some((o) => DISCLOSURE.test(`${o.name} ${o.unit}`)),
  };
}

export function toggleGate(state: AppState, gateId: string): AppState {
  const ids = state.dev.riskGateIds;
  return {
    ...state,
    dev: {
      ...state.dev,
      riskGateIds: ids.includes(gateId) ? ids.filter((x) => x !== gateId) : [...ids, gateId],
    },
  };
}

export function gateProgress(state: AppState, risks: DevRisks) {
  return risks.gates.map((g) => ({
    phase: g.phase,
    title: g.title,
    done: g.items.filter((i) => state.dev.riskGateIds.includes(i.id)).length,
    total: g.items.length,
  }));
}

export function risksByCategory(risks: DevRisks) {
  return risks.categories
    .map((c) => ({ ...c, items: risks.items.filter((i) => i.category === c.id) }))
    .filter((c) => c.items.length > 0);
}
