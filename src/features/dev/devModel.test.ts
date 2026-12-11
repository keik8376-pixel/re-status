// @vitest-environment node
import { devBusiness, devRisks } from '../../data/dev.ts';
import { defaultState } from '../../lib/defaultStore.ts';
import { must } from '../../test/must.ts';
import {
  gateProgress,
  portfolio,
  risksByCategory,
  selectedRevenueIds,
  toggleGate,
  toggleRevenue,
} from './devModel.ts';

describe('revenue portfolio (developer only)', () => {
  it('starts from the data default selection', () => {
    expect(selectedRevenueIds(defaultState(), devBusiness)).toEqual(devBusiness.defaultSelectedIds);
  });

  it('averages the alignment of the selected options', () => {
    const p = portfolio(defaultState(), devBusiness);
    const chosen = devBusiness.revenueOptions.filter((o) =>
      devBusiness.defaultSelectedIds.includes(o.id),
    );
    const mean = chosen.reduce((s, o) => s + o.alignment, 0) / chosen.length;
    expect(p.count).toBe(chosen.length);
    expect(p.averageAlignment).toBeCloseTo(mean, 1);
    expect(p.needsDisclosureWarning).toBe(false);
  });

  it('warns when ads or affiliate are in the mix', () => {
    const s = toggleRevenue(defaultState(), devBusiness, 'affiliate');
    expect(selectedRevenueIds(s, devBusiness)).toContain('affiliate');
    expect(portfolio(s, devBusiness).needsDisclosureWarning).toBe(true);
    const off = toggleRevenue(s, devBusiness, 'affiliate');
    expect(portfolio(off, devBusiness).needsDisclosureWarning).toBe(false);
  });
});

describe('risk gates (developer only)', () => {
  it('counts checked gates per phase and toggles back', () => {
    const first = must(must(devRisks.gates[0]).items[0]);
    const s = toggleGate(defaultState(), first.id);
    expect(must(gateProgress(s, devRisks)[0]).done).toBe(1);
    expect(toggleGate(s, first.id).dev.riskGateIds).toEqual([]);
  });

  it('every risk item belongs to a listed category', () => {
    const grouped = risksByCategory(devRisks).flatMap((c) => c.items);
    expect(grouped).toHaveLength(devRisks.items.length);
  });
});
