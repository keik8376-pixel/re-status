/** Developer-only (docs/17 §5). Loaded only from a development build; see App.tsx. */
import { devBusiness, devRisks } from '../../data/dev.ts';
import { useAppState, useAppStore } from '../../lib/appStoreContext.ts';
import {
  gateProgress,
  portfolio,
  risksByCategory,
  selectedRevenueIds,
  toggleGate,
  toggleRevenue,
} from './devModel.ts';
import styles from './Dev.module.css';

function Business() {
  const state = useAppState();
  const store = useAppStore();
  const selected = selectedRevenueIds(state, devBusiness);
  const p = portfolio(state, devBusiness);
  return (
    <>
      <p className={styles.note}>価格・規模・5段階の評価はすべて仮説で、市場データではありません</p>
      <div className={styles.panel}>
        <p className={styles.label}>選んだ組み合わせ</p>
        <p className={styles.big}>
          {p.count}件 ・ 利害一致の平均 {p.averageAlignment ?? '—'} / 5
        </p>
        {p.needsDisclosureWarning && (
          <p className={styles.warn}>
            広告・アフィリエイト・送客を含みます。開示と、推薦順位からの分離が前提です
          </p>
        )}
      </div>
      <ul className={styles.list}>
        {devBusiness.revenueOptions.map((o) => (
          <li key={o.id} className={styles.item}>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={selected.includes(o.id)}
                onChange={() => store.update((s) => toggleRevenue(s, devBusiness, o.id))}
              />
              <span>
                <strong>{o.name}</strong>
                <span className={styles.meta}>
                  {o.payer} ・ {o.unit} ・ {o.phase}
                </span>
                <span className={styles.meta}>
                  {o.alignmentLabel} {o.alignment} ・ {o.fitLabel} {o.fit}
                </span>
              </span>
            </label>
            <details>
              <summary>判断とリスク</summary>
              <p>{o.verdict}</p>
              <p>{o.risk}</p>
            </details>
          </li>
        ))}
      </ul>
      <details className={styles.panel}>
        <summary>段階（{devBusiness.phases.length}）</summary>
        {devBusiness.phases.map((ph) => (
          <div key={ph.phase} className={styles.block}>
            <p className={styles.label}>
              {ph.phase} ・ {ph.title}
            </p>
            <p>{ph.body}</p>
            <p className={styles.meta}>指標: {ph.kpi}</p>
          </div>
        ))}
      </details>
      <details className={styles.panel}>
        <summary>事業の骨格と原則</summary>
        {devBusiness.framework.map((f) => (
          <div key={f.title} className={styles.block}>
            <p className={styles.label}>{f.title}</p>
            <p>{f.body}</p>
          </div>
        ))}
        <ul>
          {devBusiness.principles.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </details>
    </>
  );
}

function Risks() {
  const state = useAppState();
  const store = useAppStore();
  const progress = gateProgress(state, devRisks);
  return (
    <>
      <p className={styles.note}>{devRisks.disclaimer}</p>
      <div className={styles.panel}>
        <p className={styles.label}>いちばん大きな論点</p>
        <ul>
          {devRisks.biggestIssues.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </div>

      <h3 className={styles.heading}>必須ゲート</h3>
      {devRisks.gates.map((g, gi) => (
        <details key={g.phase} className={styles.panel} open={gi === 0}>
          <summary>
            {g.title}（{progress[gi]?.done} / {progress[gi]?.total}）
          </summary>
          <ul className={styles.list}>
            {g.items.map((i) => (
              <li key={i.id}>
                <label className={styles.check}>
                  <input
                    type="checkbox"
                    checked={state.dev.riskGateIds.includes(i.id)}
                    onChange={() => store.update((s) => toggleGate(s, i.id))}
                  />
                  <span>{i.label}</span>
                </label>
              </li>
            ))}
          </ul>
        </details>
      ))}

      <h3 className={styles.heading}>論点（{devRisks.items.length}）</h3>
      {risksByCategory(devRisks).map((c) => (
        <section key={c.id} className={styles.category} aria-label={c.label}>
          <p className={styles.label}>{c.label}</p>
          {c.items.map((i) => (
            <details key={i.id} className={styles.item}>
              <summary>
                <span className={i.severity === '高' ? styles.high : styles.mid}>{i.severity}</span>
                {i.title}
              </summary>
              <p className={styles.meta}>時期: {i.timing}</p>
              <p>{i.issue}</p>
              <p>影響: {i.impact}</p>
              <ul>
                {i.measures.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              {i.residual && <p className={styles.meta}>残る論点: {i.residual}</p>}
              {i.sourceUrl ? (
                <a href={i.sourceUrl} target="_blank" rel="noopener noreferrer">
                  出典: {i.sourceLabel ?? i.sourceUrl}
                </a>
              ) : (
                <p className={styles.meta}>出典: 未記載（データに出典がありません）</p>
              )}
            </details>
          ))}
        </section>
      ))}
    </>
  );
}

export function DevScreen({ view, onBack }: { view: 'business' | 'risks'; onBack: () => void }) {
  return (
    <section className={styles.screen} aria-labelledby="dev-heading">
      <div className={styles.top}>
        <h2 id="dev-heading" className={styles.title}>
          {view === 'business' ? '収益設計' : 'リスク'}
          <span className={styles.badge}>開発者向け</span>
        </h2>
        <button type="button" className={styles.back} onClick={onBack}>
          手帳へ
        </button>
      </div>
      {view === 'business' ? <Business /> : <Risks />}
    </section>
  );
}
