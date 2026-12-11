// @vitest-environment node
import { defaultState } from './defaultStore.ts';
import {
  BACKUP_KEY,
  deleteAllData,
  exportState,
  importState,
  loadState,
  memoryStore,
  saveState,
  SCHEMA_VERSION,
  STORAGE_KEY,
  type KeyValueStore,
} from './storage.ts';
import { createAppStore } from './store.ts';
import type { AppState } from './appState.ts';

const now = new Date('2026-12-11T09:00:00Z');

function withRecords(): AppState {
  const s = defaultState();
  return {
    ...s,
    chosenRouteId: 'multiply',
    hp: 60,
    questPlanStart: '2026-12-11',
    questRecords: {
      'deepen-7': { status: 'doing', checkedSteps: [0, 1], evidence: 'メモ', dueShift: 30 },
    },
    checkins: ['2026-12-10', '2026-12-11'],
    savedRecommendationIds: ['book-issue'],
    chapterHistory: [
      {
        date: '2026-12-11',
        lifeStage: 'family',
        values: ['peace'],
        goal: 'sustain',
        chosenRouteId: 'sustain',
        note: '子育てを優先',
      },
    ],
  };
}

describe('save and load', () => {
  it('returns defaults when nothing is stored', () => {
    const result = loadState(memoryStore(), defaultState);
    expect(result.status).toBe('empty');
    expect(result.state).toEqual(defaultState());
  });

  it('round-trips every field', () => {
    const store = memoryStore();
    const state = withRecords();
    expect(saveState(store, state, now)).toEqual({ ok: true });
    const result = loadState(store, defaultState);
    expect(result).toEqual({ status: 'loaded', state });
  });

  it('migrates v1 data (before skipped questions were recorded) without losing records', () => {
    const v1 = withRecords();
    const diagnosisV1: Partial<AppState['diagnosis']> = { ...v1.diagnosis };
    delete diagnosisV1.responses;
    delete diagnosisV1.previous;
    const text = JSON.stringify({ schemaVersion: 1, state: { ...v1, diagnosis: diagnosisV1 } });
    const result = loadState(memoryStore({ [STORAGE_KEY]: text }), defaultState);
    expect(result).toEqual({ status: 'loaded', state: v1 });
  });

  it('migrates v2 data (before re-appraisal kept the previous result) without losing records', () => {
    const v2 = withRecords();
    const diagnosisV2: Partial<AppState['diagnosis']> = { ...v2.diagnosis };
    delete diagnosisV2.previous;
    const text = JSON.stringify({ schemaVersion: 2, state: { ...v2, diagnosis: diagnosisV2 } });
    const result = loadState(memoryStore({ [STORAGE_KEY]: text }), defaultState);
    expect(result).toEqual({ status: 'loaded', state: v2 });
  });

  it('stores a version and timestamp envelope', () => {
    const store = memoryStore();
    saveState(store, defaultState(), now);
    const envelope = JSON.parse(store.dump()[STORAGE_KEY] ?? '{}');
    expect(envelope.schemaVersion).toBe(SCHEMA_VERSION);
    expect(envelope.savedAt).toBe(now.toISOString());
  });
});

describe('unreadable data is never silently dropped', () => {
  it.each([
    ['broken JSON', '{not json'],
    ['wrong shape', JSON.stringify({ schemaVersion: 1, state: { hp: 'high' } })],
    ['no version', JSON.stringify({ state: {} })],
  ])('%s → defaults + backup + error', (_name, text) => {
    const store = memoryStore({ [STORAGE_KEY]: text });
    const result = loadState(store, defaultState);
    expect(result.status).toBe('recovered');
    expect(result.state).toEqual(defaultState());
    expect(store.dump()[BACKUP_KEY]).toBe(text);
    if (result.status === 'recovered') expect(result.error).not.toBe('');
  });

  it('refuses data from a newer app version instead of guessing', () => {
    const text = JSON.stringify({ schemaVersion: SCHEMA_VERSION + 1, state: defaultState() });
    const result = loadState(memoryStore({ [STORAGE_KEY]: text }), defaultState);
    expect(result.status).toBe('recovered');
    if (result.status === 'recovered') expect(result.error).toMatch(/新しい形式/);
  });

  it('reports a store that throws on read', () => {
    const broken: KeyValueStore = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => undefined,
      removeItem: () => undefined,
    };
    expect(loadState(broken, defaultState).status).toBe('recovered');
  });

  it('reports a failed save (e.g. quota exceeded) instead of throwing', () => {
    const full: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    const result = saveState(full, defaultState(), now);
    expect(result.ok).toBe(false);
  });
});

describe('export and import (データのエクスポート)', () => {
  it('round-trips through the export file', () => {
    const state = withRecords();
    expect(importState(exportState(state, now))).toEqual({ ok: true, state });
  });

  it.each([
    ['not JSON', 'hello'],
    ['another file', JSON.stringify({ kind: 'something-else', schemaVersion: 1, state: {} })],
    [
      'invalid content',
      JSON.stringify({ kind: 're-status-user-data', schemaVersion: 1, state: { hp: 500 } }),
    ],
  ])('rejects %s', (_name, text) => {
    const result = importState(text);
    expect(result.ok).toBe(false);
  });
});

describe('delete all data (削除の導線)', () => {
  it('removes the state and the backup', () => {
    const store = memoryStore({ [STORAGE_KEY]: 'x', [BACKUP_KEY]: 'y', other: 'z' });
    expect(deleteAllData(store)).toEqual({ ok: true });
    expect(store.dump()).toEqual({ other: 'z' });
  });
});

describe('app store', () => {
  it('persists each update and notifies subscribers', () => {
    const store = memoryStore();
    const app = createAppStore({ store, persistent: true, fallback: defaultState, now: () => now });
    let calls = 0;
    const unsubscribe = app.subscribe(() => calls++);
    app.update((s) => ({ ...s, hp: 30 }));
    expect(app.getState().hp).toBe(30);
    expect(calls).toBe(1);
    expect(loadState(store, defaultState).state.hp).toBe(30);
    unsubscribe();
    app.update((s) => ({ ...s, hp: 60 }));
    expect(calls).toBe(1);
  });

  it('skips work when an update returns the same state', () => {
    const app = createAppStore({ store: memoryStore(), persistent: true, fallback: defaultState });
    let calls = 0;
    app.subscribe(() => calls++);
    app.update((s) => s);
    expect(calls).toBe(0);
  });

  it('keeps working in memory and exposes the error when saving fails', () => {
    const full: KeyValueStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    const app = createAppStore({ store: full, persistent: true, fallback: defaultState });
    app.update((s) => ({ ...s, hp: 30 }));
    expect(app.getState().hp).toBe(30);
    expect(app.getSaveError()).toMatch(/保存できませんでした/);
  });
});
