// @vitest-environment node
import { catalog } from '../../data/catalog.ts';
import { diagnosis, routes, taxonomy } from '../../data/index.ts';
import { modelCases } from '../../data/modelCases.ts';
import type { Answers, CatalogItem } from '../../data/schemas.ts';
import type { Reason } from '../../domain/recommendations.ts';
import { must } from '../../test/must.ts';
import {
  reasonCandidates,
  reasonLine,
  spreadLines,
  SPREAD_CLOSE_POINTS,
  type CopyData,
} from './reasonCopy.ts';

const data: CopyData = { taxonomy, routes, diagnosis, catalog };
const light = must(catalog.items.find((i) => !i.heavy));
const heavy = must(catalog.items.find((i) => i.heavy));
const answers: Answers = { ...must(modelCases.cases[0]).answers, studyTime: 'h7', energy: 60 };
const line = (reasons: Reason[], a: Answers = answers, item: CatalogItem = light) =>
  reasonLine(item, reasons, a, data).text;

describe('docs/19 wording for each reason type', () => {
  it('skill (TOP3) uses the skill short name', () => {
    expect(line([{ code: 'topSkill', points: 21, skillId: 'data' }])).toBe(
      'データ活用を伸ばす次の一手に',
    );
  });

  it('route reasons use the route word without ルート', () => {
    expect(line([{ code: 'targetRoute', points: 30, routeId: 'multiply' }])).toBe(
      '「掛ける」の道の装備として',
    );
    expect(line([{ code: 'nearRoute', points: 10, routeId: 'cross' }])).toBe(
      '「越える」の道の装備として',
    );
  });

  it('occupation → the experience of the answered occupation', () => {
    const label = diagnosis.questions
      .find((q) => q.id === 'occupation')
      ?.options.find((o) => o.value === answers.occupation)?.label;
    expect(line([{ code: 'occupation', points: 10 }])).toBe(`${label}の経験を活かして広げる`);
  });

  it('skill gap → leave evidence', () => {
    expect(line([{ code: 'skillGap', points: 8, skillId: 'english' }])).toBe(
      '英語の証拠を残す一歩に',
    );
  });

  it('values use the value label', () => {
    expect(line([{ code: 'values', points: 6, valueId: 'freedom' }])).toBe(
      `大事にしたい「${diagnosis.labels.values['freedom']}」に沿って`,
    );
  });

  it('little time and a light item → fits the time', () => {
    expect(line([], { ...answers, studyTime: 'h1' })).toBe('週1時間未満でも進められる大きさ');
    expect(line([], { ...answers, studyTime: 'h1' }, heavy)).not.toMatch(/進められる大きさ/);
  });

  it('life-stage bonus → preparing the next chapter', () => {
    expect(line([{ code: 'lifeStage', points: 8 }])).toBe('次の章の準備として');
  });

  it('nothing that matches a type → the fixed line', () => {
    expect(
      line([
        { code: 'english', points: 8 },
        { code: 'tech', points: 7 },
        { code: 'riskStyle', points: 6 },
        { code: 'skillPriority', points: 5, skillId: 'ai' },
      ]),
    ).toBe('気になったら、道具屋をのぞいてみて');
  });

  it('english / tech / risk fall through to the next reason that has a type', () => {
    expect(
      line([
        { code: 'english', points: 8 },
        { code: 'values', points: 6, valueId: 'peace' },
      ]),
    ).toBe(`大事にしたい「${diagnosis.labels.values['peace']}」に沿って`);
  });
});

describe('choosing one line (docs/19 §4)', () => {
  it('follows the type order, not the points', () => {
    expect(
      line([
        { code: 'targetRoute', points: 30, routeId: 'deepen' },
        { code: 'topSkill', points: 11, skillId: 'expertise' },
      ]),
    ).toBe('専門知識を伸ばす次の一手に');
  });

  it('with low HP, a light item gets the HP line first', () => {
    const tired = { ...answers, energy: 30 };
    expect(line([{ code: 'topSkill', points: 21, skillId: 'data' }], tired)).toBe(
      '今は軽めに。回復しながら進める',
    );
    // A heavy item does not claim to be light.
    expect(line([{ code: 'topSkill', points: 21, skillId: 'data' }], tired, heavy)).toBe(
      'データ活用を伸ばす次の一手に',
    );
  });

  it('never puts numbers or forbidden phrasing in a line', () => {
    const forbidden = /最適|向いて|人気|みんな|年収|弱点|スコア|\d+点/;
    const all: Reason[] = [
      { code: 'topSkill', points: 21, skillId: 'ai' },
      { code: 'targetRoute', points: 30, routeId: 'sustain' },
      { code: 'occupation', points: 10 },
      { code: 'skillGap', points: 9, skillId: 'english' },
      { code: 'values', points: 6, valueId: 'income' },
      { code: 'lifeStage', points: 8 },
    ];
    for (const c of reasonCandidates(
      light,
      all,
      { ...answers, studyTime: 'h1', energy: 30 },
      data,
    )) {
      expect(c.text).not.toMatch(forbidden);
      expect(c.text).not.toMatch(/\{|\}/);
      expect(c.text.length).toBeLessThanOrEqual(40);
    }
  });
});

describe('spreading the lines of a short list (docs/19 §4-2)', () => {
  const items = catalog.items.filter((i) => !i.heavy).slice(0, 4);
  const at = (n: number) => must(items[n]);
  const skill = (p: number, id = 'ai'): Reason => ({ code: 'topSkill', points: p, skillId: id });
  const route = (p: number): Reason => ({ code: 'targetRoute', points: p, routeId: 'multiply' });
  const gap = (p: number): Reason => ({ code: 'skillGap', points: p, skillId: 'english' });

  it('the first item keeps its normal line', () => {
    const reasons = [route(30), skill(21)];
    const [first] = spreadLines([{ item: at(0), reasons }], answers, data);
    expect(first).toEqual(reasonLine(at(0), reasons, answers, data));
  });

  it('a repeated type moves to an unused type close in points', () => {
    const lines = spreadLines(
      [
        { item: at(0), reasons: [skill(21), route(30)] },
        { item: at(1), reasons: [skill(21), route(30)] },
        { item: at(2), reasons: [skill(21), route(30), gap(14)] },
      ],
      answers,
      data,
    );
    expect(lines.map((l) => l.type)).toEqual(['skill', 'route', 'evidence']);
  });

  it('keeps the repeated line when the other reasons are far below it', () => {
    const lines = spreadLines(
      [
        { item: at(0), reasons: [skill(21)] },
        { item: at(1), reasons: [skill(21), { code: 'values', points: 6, valueId: 'peace' }] },
      ],
      answers,
      data,
    );
    expect(lines.map((l) => l.type)).toEqual(['skill', 'skill']);
  });

  it('a gap of exactly the closeness limit still counts as close', () => {
    const lines = spreadLines(
      [
        { item: at(0), reasons: [skill(21)] },
        { item: at(1), reasons: [skill(21), gap(21 - SPREAD_CLOSE_POINTS)] },
      ],
      answers,
      data,
    );
    expect(lines[1]?.type).toBe('evidence');
  });

  it('the HP line is never replaced', () => {
    const tired = { ...answers, energy: 30 };
    const lines = spreadLines(
      [
        { item: at(0), reasons: [skill(21)] },
        { item: at(1), reasons: [skill(21), route(30)] },
      ],
      tired,
      data,
    );
    expect(lines.map((l) => l.type)).toEqual(['hp', 'hp']);
  });
});
