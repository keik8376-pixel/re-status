// One-time migration: data/prototype_export.json (Muse prototype, schemaVersion 1)
// -> normalized v0.4 data files under data/.
//
// Rules (docs/17, CLAUDE.md principle 10):
// - Every name, URL, label and number is copied from the export. Nothing is invented here.
// - Display-only duplicates (skillNames, categoryLabel, routeShortName, ...) are dropped;
//   the app derives them from ids.
// - Prototype hex colors and Lucide icon names are dropped: colors come from the design
//   tokens (docs/15 forbids the purple accents the prototype used) and no icon library is approved.
// - Prose scoring rules are converted to structured numbers, and the original sentence is kept
//   next to them in `rule` so the conversion can be reviewed.
//
// After the migration the files in data/ are the source of truth and are edited directly.
// Re-running this script overwrites them: run it only to redo the migration.
//
// Usage: node scripts/migrate-prototype-export.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = 'data/prototype_export.json';

const pick = (obj, keys) => Object.fromEntries(keys.map((k) => [k, obj[k]]));

/** @param {any} x */
export function migrate(x) {
  const provenance = {
    source: SOURCE,
    exportedAt: x.meta.exportedAt,
    exportSchemaVersion: x.meta.schemaVersion,
    migratedAt: '2026-12-11',
  };

  // ---------- taxonomy ----------
  const taxonomy = {
    meta: {
      ...provenance,
      version: '0.4',
      note: '汎用12スキル・6カテゴリ・12職種群。初期値と市場係数は仮置き・未検証。',
    },
    skillCategories: x.skills.categories.map((c) => pick(c, ['id', 'label', 'radarLabel'])),
    skills: x.skills.skillOrder.map((id) => {
      const s = x.skills.items.find((i) => i.id === id);
      return {
        id: s.id,
        name: s.name,
        shortName: s.shortName,
        category: s.category,
        adjacentSkillIds: s.adjacentSkillIds,
        treePosition: s.treePositionPercent,
      };
    }),
    treeEdges: x.skills.treeEdges,
    evidenceLevels: x.skills.evidenceLabels,
    rankThresholds: x.skills.rankThresholds,
    // Per-skill defaults used before / alongside the diagnosis. All placeholder.
    skillDefaults: {
      isPlaceholder: true,
      sourceId: null,
      note: x.skills.items[0].templateUserSkill.rationale,
      items: x.skills.skillOrder.map((id) => {
        const t = x.skills.items.find((i) => i.id === id).templateUserSkill;
        return pick(t, [
          'skillId',
          'currentLevel',
          'evidenceStrength',
          'growthPotential',
          'growthConfidence',
          'learningCost',
          'marketTailwind',
          'preference',
        ]);
      }),
    },
    occupations: x.occupations.map((o) => ({
      id: o.id,
      label: o.label,
      desc: o.desc,
      baseSkillLevels: o.baseSkillLevels,
    })),
    occupationsNote: x.occupations[0].note,
    formulas: x.skills.formulas,
  };

  // ---------- diagnosis ----------
  const sc = x.diagnosis.scoring;
  const rf = sc.routeFit;
  const diagnosis = {
    meta: { ...provenance, version: '0.4' },
    title: x.diagnosis.title,
    premise: x.diagnosis.premise,
    questions: x.diagnosis.questions.map((q) => {
      const out = { order: q.order, id: q.id, kind: q.kind };
      if (q.max !== undefined) out.max = q.max;
      out.title = q.title;
      out.subtitle = q.subtitle;
      out.options = q.options.map((o) => {
        const opt = { value: q.kind === 'evidence' ? Number(o.value) : o.value, label: o.label };
        if (o.desc !== undefined) opt.desc = o.desc;
        return opt;
      });
      return out;
    }),
    defaultAnswers: x.diagnosis.defaultAnswers,
    labels: x.diagnosis.labels,
    legacyGoalMapping: x.diagnosis.legacyGoalMapping,
    mappings: x.diagnosis.mappings,
    classPhrasesByCategory: x.diagnosis.classPhrasesByCategory,
    epithetsByGoal: x.diagnosis.epithetsByGoal,
    firstQuestsBySkill: x.diagnosis.firstQuestsBySkill,
    scoring: {
      isPlaceholder: true,
      note: sc.note,
      yearsBonus: {
        byAnswer: { y11: sc.yearsBonus.y11, y6: sc.yearsBonus.y6, y3: sc.yearsBonus.y3 },
        default: sc.yearsBonus.other,
        currentLevelMultiplier: 0.7,
        rule: sc.yearsBonusApplication,
      },
      studyBonus: {
        byAnswer: { h15: sc.studyBonus.h15, h7: sc.studyBonus.h7, h3: sc.studyBonus.h3 },
        default: sc.studyBonus.other,
        learningCostMultiplier: 1,
        growthPotentialMultiplier: 0.8,
        feasibilityMultiplier: 1,
        rules: sc.studyBonusApplications,
      },
      english: {
        levelByAnswer: {
          fluent: sc.englishLevel.fluent,
          work: sc.englishLevel.work,
          read: sc.englishLevel.read,
        },
        defaultLevel: sc.englishLevel.other,
        expressionBaseline: 40,
        expressionMultiplier: 0.25,
        learningCostBaseline: 40,
        learningCostMultiplier: 0.3,
        learningCostSkillIds: ['english', 'expression'],
        rules: sc.englishApplications,
      },
      tech: {
        boostByAnswer: {
          build: sc.techBoost.build,
          automate: sc.techBoost.automate,
          use: sc.techBoost.use,
        },
        defaultBoost: sc.techBoost.other,
        fullBoostSkillIds: ['ai'],
        partialBoostSkillIds: ['digital', 'data'],
        partialMultiplier: 0.6,
        learningCostSkillIds: ['ai', 'data', 'digital'],
        learningCostMultiplier: 0.5,
        rules: sc.techApplications,
      },
      strengthBonus: { primary: 16, secondary: 8, rule: sc.strengthBonus },
      currentLevelClamp: { min: sc.currentLevelClamp.min, max: sc.currentLevelClamp.max },
      preference: {
        base: sc.preference.base,
        strengthSkill: sc.preference.strengthSkill,
        goalSkill: sc.preference.goalSkill,
        valueSkill: sc.preference.valueSkill,
        clamp: sc.preference.clamp,
        rule: sc.preference.note,
      },
      learningCostClamp: sc.learningCostClamp,
      evidenceStrength: {
        strengthSkillOffset: 1,
        otherSkillOffset: -1,
        max: 4,
        rule: sc.evidenceStrength,
      },
      growthPotential: {
        base: 38,
        adjacencyMultiplier: 0.42,
        studyBonusMultiplier: 0.8,
        currentLevelMultiplier: -0.12,
        clamp: { min: 15, max: 95 },
        rule: x.skills.formulas.growthPotential,
      },
      investmentPriority: {
        minLearningCostRatio: 0.1,
        max: 100,
        rule: x.skills.formulas.investmentPriority,
      },
      className: { topCategories: 2, rule: sc.className },
      uniqueSkill: { topSkills: 2, rule: sc.uniqueSkill },
      scarcityNoteTemplates: sc.scarcityNoteTemplates,
      // Output wording appears only in modelCases[].derived, not in the rule prose (added 2026-12-11).
      templates: {
        className: '{a} × {b}者',
        uniqueSkill: '{a} × {b}を掛け合わせ、他者が真似しにくい価値を生む力',
        userSkillRationale: x.modelCases[0].derived.userSkills[0].rationale,
        growthConfidence: 'low',
        note: 'prototype_export.json の modelCases[].derived の出力文言から複写（2026-12-11）。配点ルールの文章には文言そのものが含まれていなかったため。',
      },
      topSkills: { count: 3, rule: sc.topSkills },
      // Changed 2026-12-11 (笠井さん決定): progress is measured from a baseline of 30, because the
      // export's min(1, current ÷ target) put most routes at 70-90% right after the diagnosis.
      routeProgress: {
        displayBaseline: 30,
        displayRule:
          '画面の到達度: 必要スキルごとの clamp((現在値−30) ÷ (目標値−30), 0, 1) の平均 × 100（四捨五入）',
        fitBaseline: 0,
        fitRule: sc.routeProgress,
        note: '鑑定直後に多くの道が70〜90%台になり差が見えにくかったため、画面の到達度は起点30を引く式に変更（2026-12-11 笠井さん決定）。ルート適合度に使うと service のモデルケースで最適ルートが変わる（deepen→sustain）ため、適合度の計算は従来の式（起点0）のまま分けている。仮置き。',
      },
      routeFit: {
        weights: { progress: 0.4, valueAlign: 0.3, goal: 0.2, feasibility: 0.1 },
        valueAlignDefault: 50,
        goalMatch: rf.goalMatch,
        feasibility: {
          base: 48,
          estimatedMonthsMultiplier: -0.7,
          energyBaseline: 50,
          energyMultiplier: 0.15,
          clamp: { min: 10, max: 95 },
          rule: rf.feasibility,
        },
        riskBonus: {
          byAnswer: {
            independent: rf.riskBonus.independent,
            change: rf.riskBonus.change,
            side: rf.riskBonus.side,
          },
          default: rf.riskBonus.other,
        },
        rule: rf.formula,
        valueAlignRule: rf.valueAlign,
      },
      confidence: {
        base: 34,
        perEvidence: 9,
        perStrength: 3,
        yearsAnswered: 4,
        cap: 75,
        labels: sc.confidence.labels,
        rule: sc.confidence.formula,
        capNote: sc.confidence.capNote,
        // Not in the export (added 2026-12-11, 作業5): docs/09 §2.1 asks that skipped questions
        // lower the confidence. Placeholder coefficient, like every other one here.
        skip: {
          perSkipped: 3,
          min: 0,
          rule: 'max(0, 上記の値 − 飛ばした問の数×3)',
          note: '飛ばした問の数だけ確からしさを下げる（仮置き、2026-12-11 追加）。証拠の問を飛ばした場合は証拠0（自己申告のみ）として計算する。',
        },
      },
    },
  };

  // ---------- routes ----------
  const routes = {
    meta: {
      ...provenance,
      version: '0.4',
      note: '5ルート原型。収入レンジは未検証のため数値を持たない。',
    },
    items: x.routes.items.map((r) => ({
      id: r.id,
      name: r.name,
      shortName: r.shortName,
      subtitle: r.subtitle,
      description: r.description,
      estimatedMonths: r.estimatedMonths,
      freedomScore: r.freedomScore,
      requiredSkills: r.requiredSkills,
      unlockConditions: r.unlockConditions,
      risks: r.risks,
      gains: r.gains,
      incomeRange: r.incomeRange,
      valueAlignmentByValue: r.valueAlignmentByValue,
      lifeStageAdjustments: r.lifeStageAdjustments,
      isPlaceholder: true,
    })),
  };

  // ---------- quests ----------
  const questFields = [
    'id',
    'routeId',
    'category',
    'horizon',
    'dueInDays',
    'title',
    'skillIds',
    'effort',
    'doneWhen',
    'steps',
    'why',
    'sourceId',
    'evidenceRequired',
  ];
  const quests = {
    meta: { ...provenance, version: '0.4' },
    categories: x.quests.categories.map((c) => pick(c, ['id', 'label', 'blurb'])),
    horizons: x.quests.horizons.map((h) => pick(h, ['id', 'label', 'exp', 'difficultyStars'])),
    phases: x.quests.phases,
    sources: x.quests.sources,
    chains: Object.fromEntries(
      Object.entries(x.quests.routeChains).map(([k, list]) => [
        k,
        list.map((q) => pick(q, questFields)),
      ]),
    ),
    rules: {
      chainRhythm: x.quests.rules.chainRhythm,
      deadline: x.quests.rules.deadline,
      extension: { days: 30, rule: x.quests.rules.extension },
      progress: x.quests.rules.progress,
      clearCondition: { evidenceExemptCategories: ['rest'], rule: x.quests.rules.clearCondition },
      exp: x.quests.rules.exp,
      dismiss: x.quests.rules.dismiss,
      routeProgress: { nextActionsMax: 3, rule: x.quests.rules.routeProgress },
      customQuest: {
        formDefaults: x.quests.rules.customQuest.formDefaults,
        dueDayOptions: x.quests.rules.customQuest.dueDayOptions,
        horizonByMaxDueDays: [
          { maxDays: 7, horizon: 'weekly' },
          { maxDays: 30, horizon: 'monthly' },
          { maxDays: 180, horizon: 'quarterly90' },
          { maxDays: null, horizon: 'boss' },
        ],
        horizonRule: x.quests.rules.customQuest.horizonByDueDays,
        defaults: x.quests.rules.customQuest.defaults,
      },
      notes: x.quests.rules.notes,
    },
  };

  // ---------- catalog ----------
  const r = x.recommendations;
  const sr = r.scoringRules;
  const catalog = {
    meta: {
      ...provenance,
      version: '0.4',
      count: r.catalogMeta.count,
      byKind: r.catalogMeta.byKind,
      linkCheckedPeriod: r.catalogMeta.linkCheckedPeriod,
      linkPolicy: r.catalogMeta.linkPolicy,
      excludedVolatileData: r.catalogMeta.excludedVolatileData,
      affiliate: r.catalogMeta.affiliate,
      evidenceLabel: '編集部選定（仮）',
    },
    kinds: r.kinds.map((k) => pick(k, ['id', 'label', 'blurb'])),
    items: r.items.map((i) => ({
      id: i.id,
      kind: i.kind,
      name: i.name,
      by: i.by,
      summary: i.summary,
      skillIds: i.skillIds,
      routeIds: i.routeIds,
      occupations: i.occupations,
      level: i.level,
      effort: i.effort,
      heavy: i.heavy,
      firstStep: i.firstStep,
      link: {
        url: i.link.url,
        label: i.link.urlLabel,
        isOfficial: i.link.isOfficial,
        linkType: i.link.linkType,
        checkedAt: i.link.checkedAt,
      },
    })),
    linkCheckedAtNote: r.items[0].link.checkedAtNote,
    scoring: {
      isPlaceholder: true,
      note: sr.note,
      baseScore: sr.baseScore,
      targetRoute: {
        inRoute: 30,
        fallbackFitThreshold: 65,
        fallbackBonus: 10,
        rule: sr.targetRoute,
      },
      goalRoute: { bonus: 8, rule: sr.goalRoute },
      perSkill: {
        topRankBase: 26,
        topRankStep: 5,
        gapThreshold: 15,
        gapMultiplier: 0.4,
        gapMax: 14,
        priorityMultiplier: 0.12,
        rules: sr.perSkill,
      },
      occupationAffinity: { bonus: 10, rule: sr.occupationAffinity },
      values: {
        bonus: 6,
        pairs: [
          { value: 'freedom', routeId: 'cross' },
          { value: 'peace', routeId: 'sustain' },
          { value: 'stability', kind: 'credential' },
          { value: 'income', routeId: 'multiply' },
        ],
        rules: sr.values,
      },
      english: {
        bonusAnswers: ['read', 'work'],
        bonus: 8,
        penaltyAnswers: ['fluent'],
        penalty: -6,
        rule: sr.english,
      },
      tech: {
        skillIds: ['ai', 'data', 'digital'],
        bonusAnswers: ['use', 'automate'],
        bonus: 7,
        penaltyAnswers: ['avoid'],
        penaltyLevelKeyword: '専門',
        penalty: -8,
        rule: sr.tech,
      },
      lifeLoad: {
        lifeStages: ['family', 'caregiving', 'health'],
        heavyPenalty: -16,
        sustainBonus: 8,
        rule: sr.lifeLoad,
      },
      lowTime: { answers: ['h1', ''], heavyPenalty: -10, rule: sr.lowTime },
      risk: { answers: ['side', 'independent'], kind: 'community', bonus: 7, rule: sr.risk },
      energy: { threshold: 40, heavyPenalty: -10, rule: sr.energy },
      finalScore: { min: 1, rule: sr.finalScore },
      relativeScore: sr.relativeScore,
      fallbackReason: sr.fallbackReason,
      reasonsMax: 3,
    },
    presentation: r.presentationRules,
    questConversion: {
      note: r.questConversion.note,
      titleByKind: r.questConversion.titleByKind,
      dueByKind: {
        book: { horizon: 'monthly', dueInDays: 30 },
        credential: { horizon: 'monthly', dueInDays: 30 },
        course: { horizon: 'weekly', dueInDays: 14 },
        community: { horizon: 'weekly', dueInDays: 14 },
      },
      dueRule: r.questConversion.horizonAndDue,
      categoryByKind: r.questConversion.categoryByKind,
      routeRule: r.questConversion.routeId,
      steps: r.questConversion.steps,
      doneWhenByKind: r.questConversion.doneWhenByKind,
      evidenceByKind: r.questConversion.evidenceByKind,
      sourceIdByKind: r.questConversion.sourceIdByKind,
    },
  };

  // ---------- world ----------
  const ws = x.worldUpdates.relevanceScoring;
  // The export's three items cite secondary sources (an explainer, a research firm's sales page,
  // another project's notes). Each is replaced by the primary source checked in
  // docs/20_WORLD_SOURCES.md (2026-12-11). Only items with isPrimarySource true are shown.
  const checkedAt = '2026-12-11';
  const primaryReplacements = {
    'w-2026-12-10-wef': {
      id: 'w-wef-future-of-jobs-2025',
      title: 'AIとデータの需要が最も伸びる見通し',
      relation: '伸ばすスキルにAI活用が入る人ほど、追い風が強い領域です',
      summary:
        '22業種・1,000社超（1,400万人超の雇用を代表）の雇用主調査では、2030年までに働く人のコアスキルの39%が変わる見通しです。AIとビッグデータは需要の伸びが最も大きいスキル群の筆頭で、分析的思考は雇用主の7割が不可欠と答えた最重要のコアスキルです。',
      sourceName: '世界経済フォーラム「Future of Jobs Report 2025」第3章',
      sourceUrl:
        'https://www.weforum.org/publications/the-future-of-jobs-report-2025/3-skills-outlook',
      affectedSkillIds: ['ai', 'data', 'numbers'],
      impact: 'positive',
      note: '雇用主調査に基づく見通しであり、雇用を保証するものではありません。',
      sourceKind: '発表元の報告書（WEF）',
    },
    // The research firm's item had no primary source; docs/20 puts O*NET in its place.
    'w-2026-12-10-1': {
      id: 'w-onet-database',
      title: '職業ごとの必要スキルが公開データで確認できる',
      relation: '目指す道に必要なスキルを、感覚ではなく公開データで確かめられます',
      summary:
        'O*NETは米国の職業情報データベースで、仕事と働く人の特性やスキル要件を収めています。四半期ごとに更新され、31.0版では208職業が更新されました。CC BY 4.0で公開されています。',
      sourceName: 'O*NET Resource Center「O*NET Database」',
      sourceUrl: 'https://www.onetcenter.org/database.html',
      affectedSkillIds: ['expertise', 'learning'],
      impact: 'neutral',
      note: '米国の職業データです。日本の職種に当てはめるときは目安として見てください。',
      sourceKind: '発表元の公式サイト（O*NET）',
    },
    'w-2026-12-10-esco': {
      id: 'w-esco',
      title: '職業とスキルの共通言語が整備されている',
      relation: '自分のスキルを言葉で示せるほど、国や業界を越えて伝わりやすくなります',
      summary:
        'ESCOは欧州委員会（雇用・社会問題・包摂総局）が運営する分類で、3,039の職業と13,939のスキルを28言語で提供しています（公式表示）。労働市場と教育をつなぐ共通言語として作られています。',
      sourceName: '欧州委員会 ESCO「What is ESCO?」',
      sourceUrl: 'https://esco.ec.europa.eu/en/about-esco/what-esco',
      affectedSkillIds: ['learning', 'expertise'],
      impact: 'neutral',
      note: '分類体系の参考情報で、需要予測そのものではありません。',
      sourceKind: '発表元の公式サイト（欧州委員会）',
    },
  };
  const world = {
    meta: { ...provenance, version: '0.4' },
    displayRule:
      '一次情報（発表元の公式資料）と確認できた項目（isPrimarySource: true）だけを利用者に表示する。各項目に確認日を付け、四半期ごとにリンクと内容を再確認する（docs/20）。',
    items: x.worldUpdates.items.map((w) => {
      const r = primaryReplacements[w.id];
      if (!r) throw new Error(`world item ${w.id}: no primary source checked`);
      return { ...r, date: checkedAt, checkedAt, isPrimarySource: true };
    }),
    impactLabels: Object.fromEntries(x.worldUpdates.items.map((w) => [w.impact, w.impactLabel])),
    relevance: {
      topSkillWeight: 2,
      routeSkillWeight: 3,
      labels: [
        { min: 5, label: '深い' },
        { min: 1, label: 'ある' },
        { min: 0, label: '薄い' },
      ],
      filters: ws.filters,
      rule: ws.formula,
      sortRule: ws.sort,
      labelRule: ws.relationLabels,
    },
    notes: x.worldUpdates.notes,
  };

  // ---------- gamification ----------
  const g = x.gamification;
  const gamification = {
    meta: { ...provenance, version: '0.4' },
    levelNote: x.titles.levelNote,
    checkinExpPerDay: g.checkinExpPerDay,
    hp: {
      default: x.app.defaults.hp,
      choices: g.hpChoices.map((c) => pick(c, ['value', 'label'])),
      displayThresholds: [
        { min: 75, label: '絶好調' },
        { min: 45, label: 'ふつう' },
        { min: 0, label: 'つかれた' },
      ],
      restPriorityBelow: 40,
      rule: g.hpDisplayThresholds,
    },
    streak: { graceDays: 1, graceRecoveryDays: 6, rules: g.streakRules },
    levels: x.titles.levels,
    badges: x.titles.badges.map((b) => pick(b, ['name', 'condition', 'metric', 'threshold'])),
    badgeMetrics: x.titles.badgeMetrics,
    rejectedMechanics: g.rejectedMechanics,
  };

  // ---------- model cases (replaces seed_kasai_profile.json) ----------
  const seedModelCases = {
    meta: {
      ...provenance,
      version: '0.4',
      isPlaceholder: true,
      note: '実在の人物ではないモデルケース。answers は鑑定13問への回答例。expected はプロトタイプの配点ルールで計算された値（仮置き係数）で、src/domain の再現テストの期待値として使う。実在の評価・年収予測ではない。',
    },
    cases: x.modelCases.map((m) => ({
      id: m.id,
      label: m.label,
      answers: m.answers,
      expected: m.derived,
    })),
  };

  // ---------- data source ledger ----------
  // Fixed per docs/20: ESCO figures as officially stated, and one wording for how career data is
  // collected (the export said "public profiles", which docs/14 does not allow).
  const collectionPolicy =
    '本人の同意を得て収集した経歴データと、利用規約で許可された統計データから推定する';
  const ledger = {
    meta: { ...provenance, version: '0.4' },
    collectionPolicy,
    pipeline: x.diagnosis.algorithm.pipeline.map((p) => {
      const out = pick(p, ['title', 'body', 'status']);
      // The export called this "implemented (Bayesian update, shrinkage)"; neither exists. What
      // runs is the placeholder evidence rule of data/evolution.json (docs/21, 2026-12-11).
      if (out.title.startsWith('4.')) {
        return {
          title: '4. 証拠によるスキル値の更新（仮置きの規則）',
          body: '証拠つきでクリアしたクエストのスキルに、期限の長さに応じた値を足します（週1・月2・90日3・1年5、スキルごとに+30まで、値は85まで）。チェックだけや証拠なしのクリアでは上がりません。係数は仮置きで、ベイズ更新・縮小推定はまだ実装していません。',
          status: '仮置きの規則で稼働',
        };
      }
      if (!out.body.includes('公開プロフィール')) return out;
      return {
        ...out,
        body: `「どのスキル構成の人が、次にどの役割へ移り、単価がどう変わったか」の遷移確率は、${collectionPolicy}方針です。似た経歴のコホートと比較し、個人が特定される形では扱いません。`,
      };
    }),
    sources: x.diagnosis.algorithm.dataSourceLedger.map((s) => {
      if (s.population === '公開経歴の集計') {
        return {
          ...s,
          population: '本人の同意を得て収集した経歴データと、利用規約で許可された統計データ',
        };
      }
      if (s.name === '本人の証拠データ') {
        return { ...s, method: '証拠つきクリアによる加点（仮置きの係数、上限あり）' };
      }
      if (s.name.startsWith('スキル分類')) {
        return {
          ...s,
          population: '3,039職業・13,939スキル（ESCO公式表示）',
          updatedAt: '2026-12-11確認',
          sourceUrl: 'https://esco.ec.europa.eu/en/about-esco/what-esco',
        };
      }
      return s;
    }),
    notes: x.diagnosis.algorithm.notes,
  };

  // ---------- developer-only (docs/17 §5) ----------
  const devBusiness = {
    meta: { ...provenance, version: '0.4', audience: 'developer' },
    framework: x.business.framework,
    revenueOptions: x.business.revenueOptions.map((o) =>
      pick(o, [
        'id',
        'name',
        'payer',
        'unit',
        'fit',
        'alignment',
        'phase',
        'verdict',
        'risk',
        'fitLabel',
        'alignmentLabel',
      ]),
    ),
    phases: x.business.phases,
    defaultSelectedIds: x.business.defaultSelectedIds,
    portfolioRules: x.business.portfolioRules,
    principles: x.business.principles,
  };
  const devRisks = {
    meta: { ...provenance, version: '0.4', audience: 'developer' },
    disclaimer: x.risks.disclaimer,
    categories: x.risks.categories.map((c) => pick(c, ['id', 'label'])),
    principles: x.risks.principles,
    items: x.risks.items.map((i) =>
      pick(i, [
        'id',
        'category',
        'title',
        'severity',
        'timing',
        'issue',
        'impact',
        'measures',
        'residual',
        'sourceLabel',
        'sourceUrl',
      ]),
    ),
    gates: x.risks.gates,
    biggestIssues: x.risks.biggestIssues,
  };
  const devDesign = {
    meta: { ...provenance, version: '0.4', audience: 'developer' },
    concept: x.design.concept,
    references: x.design.references,
    adopted: x.design.adopted,
    rejected: x.design.rejected,
  };

  return {
    'taxonomy.json': taxonomy,
    'diagnosis.json': diagnosis,
    'routes.json': routes,
    'quests.json': quests,
    'catalog.json': catalog,
    'world.json': world,
    'gamification.json': gamification,
    'seed_model_cases.json': seedModelCases,
    'ledger.json': ledger,
    'dev/business.json': devBusiness,
    'dev/risks.json': devRisks,
    'dev/design.json': devDesign,
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const exp = JSON.parse(fs.readFileSync(path.join(root, SOURCE), 'utf8'));
  for (const [file, data] of Object.entries(migrate(exp))) {
    const out = path.join(root, 'data', file);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(data, null, 2) + '\n');
    console.log('wrote', path.relative(root, out));
  }
}
