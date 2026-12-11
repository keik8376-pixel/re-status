// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { diagnosis, gamification, quests, routes, taxonomy } from './index.ts';
import { catalog } from './catalog.ts';
import { ledger } from './ledger.ts';
import { evolution } from './index.ts';
import { world } from './world.ts';
import { modelCases } from './modelCases.ts';
import { devBusiness, devDesign, devRisks } from './dev.ts';
import { ROUTE_IDS } from './schemas.ts';

// Vitest runs from the project root (vite.config.ts).
const root = process.cwd();
const readJson = (rel: string): unknown =>
  JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

interface ExportShape {
  meta: { counts: Record<string, number | Record<string, number>> };
  recommendations: { items: { id: string; name: string; by: string; link: { url: string } }[] };
}
const exported = readJson('data/prototype_export.json') as ExportShape;
const counts = exported.meta.counts;

const USER_FACING_FILES = [
  'taxonomy.json',
  'diagnosis.json',
  'routes.json',
  'quests.json',
  'catalog.json',
  'world.json',
  'gamification.json',
  'seed_model_cases.json',
  'ledger.json',
  'evolution.json',
];
const ALL_FILES = [...USER_FACING_FILES, 'dev/business.json', 'dev/risks.json', 'dev/design.json'];

const skillIds = new Set(taxonomy.skills.map((s) => s.id));
const occupationIds = new Set(taxonomy.occupations.map((o) => o.id));
const allQuests = Object.values(quests.chains).flat();

function collectStrings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

function expectUnique(ids: string[]) {
  expect(new Set(ids).size).toBe(ids.length);
}

describe('counts match the prototype export (no data lost in migration)', () => {
  it.each([
    ['diagnosisQuestions', diagnosis.questions.length],
    ['skills', taxonomy.skills.length],
    ['skillCategories', taxonomy.skillCategories.length],
    ['occupations', taxonomy.occupations.length],
    ['routes', routes.items.length],
    ['modelCases', modelCases.cases.length],
    ['routeQuests', allQuests.filter((q) => q.routeId !== null).length],
    ['commonQuests', quests.chains.common.length],
    ['recommendations', catalog.items.length],
    ['badges', gamification.badges.length],
    ['levelTitles', gamification.levels.length],
    ['worldUpdates', world.items.length],
    ['revenueOptions', devBusiness.revenueOptions.length],
    ['risks', devRisks.items.length],
    ['riskGates', devRisks.gates.flatMap((g) => g.items).length],
    ['designReferences', devDesign.references.length],
  ])('%s', (key, actual) => {
    expect(actual).toBe(counts[key]);
  });

  it('catalog counts by kind', () => {
    const byKind: Record<string, number> = {};
    for (const item of catalog.items) byKind[item.kind] = (byKind[item.kind] ?? 0) + 1;
    expect(byKind).toEqual(counts.recommendationsByKind);
    expect(byKind).toEqual(catalog.meta.byKind);
  });
});

describe('ids are unique', () => {
  it.each([
    ['skills', taxonomy.skills.map((s) => s.id)],
    ['occupations', taxonomy.occupations.map((o) => o.id)],
    ['questions', diagnosis.questions.map((q) => q.id)],
    ['routes', routes.items.map((r) => r.id)],
    ['quests', allQuests.map((q) => q.id)],
    ['quest sources', quests.sources.map((s) => s.id)],
    ['catalog', catalog.items.map((i) => i.id)],
    ['world', world.items.map((w) => w.id)],
    ['model cases', modelCases.cases.map((c) => c.id)],
  ])('%s', (_name, ids) => expectUnique(ids));
});

describe('referential integrity', () => {
  it('skills reference known categories and skills', () => {
    const categories = new Set(taxonomy.skillCategories.map((c) => c.id));
    for (const s of taxonomy.skills) {
      expect(categories).toContain(s.category);
      for (const adj of s.adjacentSkillIds) expect(skillIds).toContain(adj);
    }
    for (const e of taxonomy.treeEdges) {
      expect(skillIds).toContain(e.from);
      expect(skillIds).toContain(e.to);
    }
  });

  it('every skill has exactly one placeholder default and a base level in every occupation', () => {
    expect(taxonomy.skillDefaults.items.map((d) => d.skillId).sort()).toEqual([...skillIds].sort());
    for (const o of taxonomy.occupations) {
      expect(Object.keys(o.baseSkillLevels).sort()).toEqual([...skillIds].sort());
    }
  });

  it('diagnosis mappings point at known skills', () => {
    for (const group of Object.values(diagnosis.mappings)) {
      for (const list of Object.values(group)) for (const s of list) expect(skillIds).toContain(s);
    }
    expect(Object.keys(diagnosis.firstQuestsBySkill).sort()).toEqual([...skillIds].sort());
    expect(Object.keys(diagnosis.classPhrasesByCategory).sort()).toEqual(
      taxonomy.skillCategories.map((c) => c.id).sort(),
    );
  });

  it('diagnosis option values cover every mapping key', () => {
    const options = (qid: string) =>
      new Set(diagnosis.questions.find((q) => q.id === qid)?.options.map((o) => String(o.value)));
    expect(options('occupation')).toEqual(occupationIds);
    expect(new Set(Object.keys(diagnosis.mappings.strengthSkills))).toEqual(options('strengths'));
    expect(new Set(Object.keys(diagnosis.mappings.valueSkills))).toEqual(options('values'));
    expect(new Set(Object.keys(diagnosis.mappings.goalSkills))).toEqual(options('goal'));
    expect(new Set(Object.keys(diagnosis.epithetsByGoal))).toEqual(options('goal'));
  });

  it('routes reference known skills, values and life stages', () => {
    const values = new Set(Object.keys(diagnosis.labels.values));
    const stages = new Set(Object.keys(diagnosis.labels.lifeStage));
    expect(routes.items.map((r) => r.id)).toEqual([...ROUTE_IDS]);
    for (const r of routes.items) {
      for (const req of r.requiredSkills) expect(skillIds).toContain(req.skillId);
      expect(new Set(Object.keys(r.valueAlignmentByValue))).toEqual(values);
      for (const stage of Object.keys(r.lifeStageAdjustments)) expect(stages).toContain(stage);
    }
  });

  it('quests reference known skills, categories and sources', () => {
    const categories = new Set(quests.categories.map((c) => c.id));
    const sources = new Set(quests.sources.map((s) => s.id));
    for (const q of allQuests) {
      expect(categories).toContain(q.category);
      expect(sources).toContain(q.sourceId);
      for (const s of q.skillIds) expect(skillIds).toContain(s);
    }
    expect(sources).toContain(quests.rules.customQuest.defaults.sourceId);
    for (const s of Object.values(catalog.questConversion.sourceIdByKind)) expect(sources).toContain(s);
    for (const c of Object.values(catalog.questConversion.categoryByKind)) expect(categories).toContain(c);
  });

  it('catalog items reference known skills and occupations', () => {
    for (const item of catalog.items) {
      for (const s of item.skillIds) expect(skillIds).toContain(s);
      for (const o of item.occupations) expect(occupationIds).toContain(o);
    }
  });

  it('world updates reference known skills', () => {
    for (const w of world.items) for (const s of w.affectedSkillIds) expect(skillIds).toContain(s);
  });

  it('model case answers use valid options', () => {
    for (const c of modelCases.cases) {
      for (const q of diagnosis.questions) {
        if (q.kind === 'energy') continue;
        const allowed = new Set(q.options.map((o) => o.value));
        const answer = c.answers[q.id as keyof typeof c.answers];
        const picked = Array.isArray(answer) ? answer : [answer];
        for (const v of picked) expect(allowed).toContain(v);
        if (q.max !== undefined && Array.isArray(answer)) expect(answer.length).toBeLessThanOrEqual(q.max);
      }
    }
  });
});

describe('quest model (docs/12)', () => {
  it('each route chain follows the 7→30×2→90×2→180×2→365 rhythm', () => {
    for (const r of ROUTE_IDS) {
      const chain = quests.chains[r];
      expect(chain.map((q) => q.dueInDays)).toEqual([7, 30, 30, 90, 90, 180, 180, 365]);
      for (const q of chain) expect(q.routeId).toBe(r);
    }
  });

  it('common quests belong to no route and include a rest quest', () => {
    for (const q of quests.chains.common) expect(q.routeId).toBeNull();
    expect(quests.chains.common.some((q) => q.category === 'rest')).toBe(true);
  });

  it('every horizon used has an EXP definition', () => {
    const horizons = new Set(quests.horizons.map((h) => h.id));
    for (const q of allQuests) expect(horizons).toContain(q.horizon);
  });
});

describe('principle guards', () => {
  it('no concrete name or URL was invented: catalog matches the export field by field', () => {
    const source = new Map(exported.recommendations.items.map((i) => [i.id, i]));
    for (const item of catalog.items) {
      const original = source.get(item.id);
      expect(original).toBeDefined();
      expect(item.name).toBe(original?.name);
      expect(item.by).toBe(original?.by);
      expect(item.link.url).toBe(original?.link.url);
    }
  });

  it('every URL in the data appears in the prototype export or in a source check (docs/20)', () => {
    const checked = fs.readFileSync(path.join(root, 'docs/20_WORLD_SOURCES.md'), 'utf8');
    const checkedUrls = [...checked.matchAll(/https?:\/\/\S+/g)].map((m) => m[0]);
    const knownUrls = new Set([
      ...collectStrings(exported).filter((s) => s.startsWith('http')),
      ...checkedUrls,
    ]);
    for (const file of ALL_FILES) {
      for (const s of collectStrings(readJson(`data/${file}`))) {
        if (s.startsWith('http')) expect(knownUrls, `${file}: ${s}`).toContain(s);
      }
    }
  });

  it('world items shown to users are primary sources checked in docs/20', () => {
    const checked = fs.readFileSync(path.join(root, 'docs/20_WORLD_SOURCES.md'), 'utf8');
    for (const w of world.items.filter((i) => i.isPrimarySource)) {
      expect(checked, w.id).toContain(w.sourceUrl);
      expect(checked, w.id).toContain(w.title);
    }
  });

  it('the ledger describes the evidence rule that actually runs (data/evolution.json), not an unimplemented one', () => {
    const item = ledger.pipeline.find((p) => p.title.startsWith('4.'));
    const g = evolution.growth;
    expect(item?.body).toContain(`週${g.gainByHorizon.weekly}・月${g.gainByHorizon.monthly}・90日${g.gainByHorizon.quarterly90}・1年${g.gainByHorizon.boss}`);
    expect(item?.body).toContain(`+${g.perSkillCap}まで`);
    expect(item?.body).toContain(`${g.ceiling}まで`);
    expect(item?.body).toContain('まだ実装していません');
    expect(item?.status).not.toMatch(/実装済み/);
  });

  it('the ledger uses the official ESCO figures and one wording for how career data is collected', () => {
    const text = JSON.stringify(ledger);
    expect(text).toContain('3,039職業・13,939スキル');
    expect(text).not.toMatch(/約3,000|13,500|公開経歴|公開プロフィール/);
    expect(ledger.collectionPolicy).toBe(
      '本人の同意を得て収集した経歴データと、利用規約で許可された統計データから推定する',
    );
  });

  it('income ranges carry no numbers until real data is connected', () => {
    for (const r of routes.items) {
      expect(r.incomeRange.min).toBeNull();
      expect(r.incomeRange.max).toBeNull();
    }
  });

  it('placeholder coefficients are flagged', () => {
    expect(taxonomy.skillDefaults.isPlaceholder).toBe(true);
    expect(diagnosis.scoring.isPlaceholder).toBe(true);
    expect(catalog.scoring.isPlaceholder).toBe(true);
    expect(modelCases.meta.isPlaceholder).toBe(true);
    for (const r of routes.items) expect(r.isPlaceholder).toBe(true);
  });

  it('unofficial catalog links are marked as such', () => {
    const unofficial = catalog.items.filter((i) => !i.link.isOfficial);
    for (const i of unofficial) expect(i.link.linkType).toMatch(/非公式/);
  });

  it('user-facing text does not frame the next chapter as starting over (principle 8)', () => {
    const banned = [/転生/, /人生をやり直/, /やりなおす/, /やり直し(?!ではなく)/];
    for (const file of USER_FACING_FILES) {
      for (const s of collectStrings(readJson(`data/${file}`))) {
        for (const re of banned) expect(s, `${file}: ${s}`).not.toMatch(re);
      }
    }
  });

  it('the data source ledger admits that statistics are not connected yet', () => {
    expect(ledger.sources.some((s) => s.sampleSize.includes('未接続'))).toBe(true);
  });
});
