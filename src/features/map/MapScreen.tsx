import { useState } from 'react';
import { diagnosis, quests, routes, taxonomy } from '../../data/index.ts';
import type { RouteId } from '../../data/schemas.ts';
import { Emblem } from '../../components/Emblem.tsx';
import { Icon } from '../../components/Icon.tsx';
import { EvolutionTree } from '../evolution/EvolutionTree.tsx';
import { useAppState, useAppStore } from '../../lib/appStoreContext.ts';
import {
  buildMapModel,
  buildStatusModel,
  chooseRoute,
  type MapData,
  type RouteView,
  type SkillView,
} from './mapModel.ts';
import { shownAppraisal } from '../diagnosis/diagnosisModel.ts';
import styles from './Map.module.css';

const data: MapData = { taxonomy, diagnosis, routes, quests };
const PLACEHOLDER_NOTE =
  '鑑定の回答からの推定です。係数は仮置きで、実統計にはまだつながっていません';

const shortLabel = (r: RouteView) => r.route.shortName.replace(/ルート$/, '');

function dueLabel(days: number): string {
  if (days > 0) return `あと${days}日`;
  if (days === 0) return '今日まで';
  return '期限を見直せます';
}

// ---------- map ----------

const CAMP = { x: 170, y: 232 };

/** Destinations spread on an arc above the camp, in the data's route order. */
function destination(i: number, n: number) {
  const angle = Math.PI - ((i + 0.5) * Math.PI) / n;
  return { x: 170 + 140 * Math.cos(angle), y: 222 - 165 * Math.sin(angle) };
}

function roadPath(to: { x: number; y: number }) {
  const cx = CAMP.x + (to.x - CAMP.x) * 0.15;
  const cy = to.y + 70;
  return `M${CAMP.x} ${CAMP.y} Q${cx} ${cy} ${to.x} ${to.y}`;
}

function RouteMap({
  views,
  selected,
  onSelect,
}: {
  views: RouteView[];
  selected: RouteId;
  onSelect: (id: RouteId) => void;
}) {
  return (
    <figure className={styles.mapFigure}>
      <svg className={styles.map} viewBox="0 -26 340 288" role="group" aria-label="5つの道の地図">
        {views.map((v, i) => {
          const d = roadPath(destination(i, views.length));
          return (
            <g key={v.route.id} aria-hidden="true">
              <path d={d} className={styles.road} />
              <path
                d={d}
                pathLength={100}
                className={v.isChosen ? styles.roadProgressChosen : styles.roadProgress}
                strokeDasharray={`${v.progress} 100`}
              />
            </g>
          );
        })}

        <g aria-hidden="true">
          <circle cx={CAMP.x} cy={CAMP.y} r={9} className={styles.camp} />
          <text x={CAMP.x} y={CAMP.y + 24} className={styles.campLabel}>
            現在地
          </text>
        </g>

        {views.map((v, i) => {
          const p = destination(i, views.length);
          const isSelected = v.route.id === selected;
          return (
            <g
              key={v.route.id}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              aria-label={`${v.route.shortName} 到達度${v.progress}%${v.isChosen ? '、選んでいる道' : ''}${v.isBestFit ? '、いちばん合う道' : ''}`}
              className={styles.node}
              onClick={() => onSelect(v.route.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(v.route.id);
                }
              }}
            >
              {/* Generous invisible hit area (44px+). */}
              <circle cx={p.x} cy={p.y} r={26} className={styles.hit} />
              {isSelected && <circle cx={p.x} cy={p.y} r={23} className={styles.selectedRing} />}
              {/* The far goal of the selected road, faint beyond its destination (docs/21 §4). */}
              {isSelected && v.evolution && (
                <g className={styles.farGoal} aria-hidden="true">
                  <path d={`M${p.x} ${p.y - 36}V${p.y - 44}`} />
                  <Emblem
                    kind={v.evolution.emblem}
                    tier={3}
                    locked={v.evolution.reached < 3}
                    size={30}
                    x={p.x - 15}
                    y={p.y - 75}
                  />
                </g>
              )}
              <circle
                cx={p.x}
                cy={p.y}
                r={17}
                className={v.isChosen ? styles.destChosen : styles.dest}
              />
              {v.isChosen ? (
                <path d={`M${p.x - 4} ${p.y + 7}V${p.y - 8}l9 4-9 4`} className={styles.flag} />
              ) : (
                <text x={p.x} y={p.y + 4} className={styles.destPercent}>
                  {v.progress}
                </text>
              )}
              <text x={p.x} y={p.y - 25} className={styles.destLabel}>
                {shortLabel(v)}
              </text>
              {v.isBestFit && (
                <text x={p.x + 19} y={p.y + 27} className={styles.bestFit}>
                  合う
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <figcaption className={styles.caption}>
        金の線は到達度、旗は選んだ道、「合う」はいまの回答にいちばん合う道
      </figcaption>
    </figure>
  );
}

function RouteCard({
  view,
  today,
  hereLabel,
}: {
  view: RouteView;
  today: string;
  hereLabel: string;
}) {
  const store = useAppStore();
  const [choosing, setChoosing] = useState(false);
  const [note, setNote] = useState('');
  const { route, fit } = view;
  const w = diagnosis.scoring.routeFit.weights;
  const hasChosen = useAppState().chosenRouteId !== null;

  return (
    <section className={styles.card} aria-labelledby="route-heading">
      <div className={styles.chips}>
        {view.isChosen && <span className={styles.chipChosen}>進んでいる道</span>}
        {view.isBestFit && <span className={styles.chip}>いちばん合う</span>}
      </div>
      <h2 id="route-heading" className={styles.routeName}>
        {route.name}
      </h2>

      {view.evolution && <EvolutionTree status={view.evolution} hereLabel={hereLabel} />}

      <div className={styles.meterRow}>
        <span className={styles.meterLabel}>到達度</span>
        <span className={styles.meter}>
          <span style={{ width: `${view.progress}%` }} />
        </span>
        <span className={styles.num}>{view.progress}%</span>
      </div>

      {view.nextCheckpoint && (
        <div className={styles.checkpoint}>
          <p className={styles.label}>次のチェックポイント</p>
          <p className={styles.checkpointTitle}>{view.nextCheckpoint.title}</p>
          <p className={styles.muted}>{dueLabel(view.nextCheckpoint.daysLeft)}</p>
        </div>
      )}

      <div>
        <p className={styles.label}>必要なスキル</p>
        <ul className={styles.required}>
          {view.requiredSkills.map((s) => (
            <li key={s.skillId}>
              <span className={styles.requiredName}>
                {s.reached && <Icon name="check" size={14} />}
                {s.name}
              </span>
              <span
                className={styles.targetGauge}
                role="img"
                aria-label={`現在 ${s.current}、目標 ${s.target}`}
              >
                <span style={{ width: `${s.current}%` }} />
                <i style={{ left: `${s.target}%` }} />
              </span>
              <span className={styles.numSmall}>
                {s.current}/{s.target}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <details className={styles.fold}>
        <summary>手に入り得るもの・リスク</summary>
        <p className={styles.desc}>{route.description}</p>
        <p className={styles.label}>手に入り得るもの</p>
        <ul className={styles.bullets}>
          {route.gains.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
        <p className={styles.label}>リスク</p>
        <ul className={styles.bullets}>
          {route.risks.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className={styles.label}>解放条件</p>
        <ul className={styles.bullets}>
          {route.unlockConditions.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <p className={styles.muted}>期間の目安 {route.estimatedMonths}か月（仮置き）</p>
        <p className={styles.muted}>収入レンジ: {route.incomeRange.note}</p>
      </details>

      <details className={styles.fold}>
        <summary>合う理由の内訳</summary>
        <dl className={styles.breakdown}>
          <dt>スキルの近さ</dt>
          <dd>
            {fit.proximity} <span className={styles.muted}>×{w.progress}</span>
          </dd>
          <dt>価値観との近さ</dt>
          <dd>
            {fit.valueAlign} <span className={styles.muted}>×{w.valueAlign}</span>
          </dd>
          <dt>目指す方向</dt>
          <dd>
            {fit.goalMatch} <span className={styles.muted}>×{w.goal}</span>
          </dd>
          <dt>続けやすさ</dt>
          <dd>
            {fit.feasibility} <span className={styles.muted}>×{w.feasibility}</span>
          </dd>
          <dt>合計</dt>
          <dd>{fit.score}</dd>
        </dl>
        <p className={styles.muted}>
          係数は仮置きです。道の良し悪しではなく、いまの回答との近さです
        </p>
      </details>

      {!view.isChosen &&
        (choosing ? (
          <div className={styles.choose}>
            <p className={styles.sub}>
              {hasChosen
                ? '次の章の道を選び直します。これまでの記録と実績はそのまま残ります'
                : 'この道で次の章を始めます。道はいつでも選び直せます'}
            </p>
            <label className={styles.noteLabel}>
              選んだ理由（任意）
              <textarea
                className={styles.textarea}
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <button
              type="button"
              className={styles.primary}
              onClick={() => {
                store.update((s) => chooseRoute(s, route.id, today, note));
                setChoosing(false);
                setNote('');
              }}
            >
              この道で進む
            </button>
            <button type="button" className={styles.textButton} onClick={() => setChoosing(false)}>
              やめる
            </button>
          </div>
        ) : (
          <button type="button" className={styles.secondary} onClick={() => setChoosing(true)}>
            {hasChosen ? 'この道を選び直す' : 'この道を選ぶ'}
          </button>
        ))}
    </section>
  );
}

function MapView({ today }: { today: string }) {
  const state = useAppState();
  const model = buildMapModel(state, data, today);
  const initial =
    model.chosenRouteId ??
    model.routes.find((r) => r.isBestFit)?.route.id ??
    model.routes[0]?.route.id ??
    'deepen';
  const [selected, setSelected] = useState<RouteId>(initial);
  const view = model.routes.find((r) => r.route.id === selected) ?? model.routes[0];

  return (
    <>
      <RouteMap views={model.routes} selected={selected} onSelect={setSelected} />
      {view && (
        <RouteCard key={view.route.id} view={view} today={today} hereLabel={model.hereLabel} />
      )}
      {model.history.length > 0 && (
        <details className={styles.fold}>
          <summary>道の記録（{model.history.length}）</summary>
          <ol className={styles.history}>
            {model.history.map((h, i) => (
              <li key={`${h.date}-${i}`}>
                <span className={styles.numSmall}>{h.date}</span> {h.routeName}
                {h.note && <span className={styles.historyNote}>{h.note}</span>}
              </li>
            ))}
          </ol>
        </details>
      )}
    </>
  );
}

// ---------- status ----------

function Radar({ axes }: { axes: { label: string; value: number }[] }) {
  const c = { x: 150, y: 120 };
  const R = 82;
  const point = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
    return { x: c.x + R * (v / 100) * Math.cos(a), y: c.y + R * (v / 100) * Math.sin(a) };
  };
  const polygon = (v: (i: number) => number) =>
    axes.map((_, i) => `${point(i, v(i)).x},${point(i, v(i)).y}`).join(' ');

  return (
    <svg
      className={styles.radar}
      viewBox="0 0 300 240"
      role="img"
      aria-label={`能力のバランス: ${axes.map((a) => `${a.label} ${a.value}`).join('、')}`}
    >
      {[25, 50, 75, 100].map((ring) => (
        <polygon key={ring} points={polygon(() => ring)} className={styles.radarRing} />
      ))}
      {axes.map((_, i) => {
        const end = point(i, 100);
        return (
          <line key={i} x1={c.x} y1={c.y} x2={end.x} y2={end.y} className={styles.radarRing} />
        );
      })}
      <polygon points={polygon((i) => axes[i]?.value ?? 0)} className={styles.radarShape} />
      {axes.map((a, i) => {
        const p = point(i, 122);
        return (
          <text key={a.label} x={p.x} y={p.y + 4} className={styles.radarLabel}>
            {a.label}
            <tspan className={styles.radarValue}> {a.value}</tspan>
          </text>
        );
      })}
    </svg>
  );
}

function Axis({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className={styles.axis}>
      <dt>{label}</dt>
      <dd>
        <span className={styles.axisBar}>
          <span style={{ width: `${value}%` }} />
        </span>
        <span className={styles.numSmall}>{value}</span>
        {note && <span className={styles.axisNote}>{note}</span>}
      </dd>
    </div>
  );
}

function SkillRow({ v }: { v: SkillView }) {
  const s = v.skill;
  const confidence = { low: '低', medium: '中', high: '高' }[s.growthConfidence];
  return (
    <li>
      <details className={styles.skill}>
        <summary className={styles.skillSummary}>
          <span className={styles.skillName}>
            {v.topRank !== null && <span className={styles.topTag}>鍛える{v.topRank}</span>}
            {v.name}
          </span>
          <span className={styles.gauge} aria-hidden="true">
            <span style={{ width: `${s.currentLevel}%` }} />
          </span>
          <span className={styles.num}>{s.currentLevel}</span>
        </summary>
        <dl className={styles.axes}>
          <Axis label="現在値" value={s.currentLevel} />
          <div className={styles.axis}>
            <dt>証拠の強さ</dt>
            <dd>
              <span className={styles.evidence}>
                {[1, 2, 3, 4].map((n) => (
                  <i key={n} className={n <= s.evidenceStrength ? styles.pipOn : styles.pip} />
                ))}
              </span>
              <span className={styles.axisNote}>{v.evidenceLabel}</span>
            </dd>
          </div>
          <Axis
            label="伸びしろ"
            value={s.growthPotential}
            note={`推定・確からしさ ${confidence}`}
          />
          <Axis label="市場の追い風" value={s.marketTailwind} note="仮置き・出典未接続" />
          <Axis label="好み" value={s.preference} />
        </dl>
        <p className={styles.priority}>
          投資優先度 <span className={styles.num}>{v.priority}</span>
          <span className={styles.muted}> ・ 習得の重さ {s.learningCost}</span>
        </p>
        <p className={styles.muted}>{s.rationale}</p>
      </details>
    </li>
  );
}

function StatusView() {
  const state = useAppState();
  const model = buildStatusModel(state, data);
  const top = model.skills
    .filter((s) => s.topRank !== null)
    .sort((a, b) => (a.topRank ?? 0) - (b.topRank ?? 0));
  const rest = model.skills.filter((s) => s.topRank === null);

  return (
    <>
      <div className={styles.card}>
        <Radar axes={model.radar} />
        <p className={styles.placeholder}>{PLACEHOLDER_NOTE}</p>
      </div>
      <section aria-labelledby="skills-heading">
        <h2 id="skills-heading" className={styles.label}>
          スキル（タップで5つの内訳）
        </h2>
        <ul className={styles.skills}>
          {[...top, ...rest].map((v) => (
            <SkillRow key={v.skillId} v={v} />
          ))}
        </ul>
        <p className={styles.muted}>スキル値は証拠で上がります。ひとつの総合点にはまとめません</p>
      </section>
    </>
  );
}

// ---------- screen ----------

export function MapScreen({
  today,
  onStartDiagnosis,
}: {
  today: string;
  onStartDiagnosis: () => void;
}) {
  const state = useAppState();
  const [view, setView] = useState<'map' | 'status'>('map');

  if (!shownAppraisal(state)) {
    return (
      <section className={styles.empty} aria-labelledby="map-empty-heading">
        <h2 id="map-empty-heading" className={styles.routeName}>
          地図はまだ白紙です
        </h2>
        <p className={styles.sub}>鑑定すると、5つの道と現在地が描かれます</p>
        <button type="button" className={styles.primary} onClick={onStartDiagnosis}>
          鑑定をはじめる
        </button>
      </section>
    );
  }

  return (
    <div className={styles.screen}>
      <div className={styles.switch} role="group" aria-label="表示の切り替え">
        <button type="button" aria-pressed={view === 'map'} onClick={() => setView('map')}>
          地図
        </button>
        <button type="button" aria-pressed={view === 'status'} onClick={() => setView('status')}>
          ステータス
        </button>
      </div>
      {view === 'map' ? <MapView today={today} /> : <StatusView />}
    </div>
  );
}
