import { useRef, useState } from 'react';
import { routes } from '../../data/index.ts';
import { useAppState, useAppStore } from '../../lib/appStoreContext.ts';
import type { AppState } from '../../lib/appState.ts';
import { exportState, importState } from '../../lib/storage.ts';
import { isInProgress } from '../diagnosis/diagnosisModel.ts';
import {
  exportFileName,
  isEmpty,
  restartDiagnosis,
  summarize,
  type DataSummary,
} from './notebookModel.ts';
import styles from './Notebook.module.css';

export type DevView = 'business' | 'risks';

type Pending =
  | { kind: 'restart' }
  | { kind: 'import'; state: AppState; fileName: string }
  | { kind: 'delete' }
  | null;

function SummaryList({ s }: { s: DataSummary }) {
  const rows: [string, string][] = [
    ['鑑定', s.appraisedAt ?? 'まだ'],
    ['進んでいる道', s.routeName ?? 'まだ選んでいません'],
    ['クリアしたクエスト', `${s.cleared}件`],
    ['証拠のメモ', `${s.evidence}件`],
    ['冒険を記録した日', `${s.checkins}日`],
    ['保存したおすすめ', `${s.saved}件`],
  ];
  return (
    <dl className={styles.summary}>
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function Confirm({
  children,
  ok,
  onOk,
  onCancel,
  danger = false,
}: {
  children: React.ReactNode;
  ok: string;
  onOk: () => void;
  onCancel: () => void;
  danger?: boolean;
}) {
  return (
    <div className={styles.confirm} role="group" aria-label="確認">
      {children}
      <div className={styles.confirmActions}>
        <button type="button" className={danger ? styles.danger : styles.primary} onClick={onOk}>
          {ok}
        </button>
        <button type="button" className={styles.secondary} onClick={onCancel}>
          やめる
        </button>
      </div>
    </div>
  );
}

function download(text: string, fileName: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export function NotebookScreen({
  today,
  onClose,
  onStartDiagnosis,
  onOpenPromises,
  onOpenDev,
}: {
  today: string;
  onClose: () => void;
  onStartDiagnosis: () => void;
  onOpenPromises?: () => void;
  onOpenDev?: (view: DevView) => void;
}) {
  const state = useAppState();
  const store = useAppStore();
  const [pending, setPending] = useState<Pending>(null);
  const [message, setMessage] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const summary = summarize(state, routes);
  const appraised = state.diagnosis.completedAt !== null;

  const say = (m: string) => {
    setPending(null);
    setMessage(m);
  };

  async function readFile(file: File) {
    const result = importState(await file.text());
    if (result.ok) {
      setMessage(null);
      setPending({ kind: 'import', state: result.state, fileName: file.name });
    } else {
      say(`読み込めませんでした: ${result.error}`);
    }
  }

  return (
    <section className={styles.screen} aria-labelledby="notebook-heading">
      <div className={styles.top}>
        <h2 id="notebook-heading" className={styles.heading}>
          冒険の手帳
        </h2>
        <button type="button" className={styles.secondary} onClick={onClose}>
          閉じる
        </button>
      </div>

      {message && (
        <p className={styles.message} role="status">
          {message}
        </p>
      )}

      <section className={styles.panel} aria-labelledby="nb-appraisal">
        <h3 id="nb-appraisal" className={styles.label}>
          道のり鑑定
        </h3>
        {pending?.kind === 'restart' ? (
          <Confirm
            ok="1問目から答える"
            onOk={() => {
              store.update(restartDiagnosis);
              setPending(null);
              onStartDiagnosis();
            }}
            onCancel={() => setPending(null)}
          >
            <p className={styles.text}>
              前回の答えを選んだ状態で、1問目から聞き直します。クエストの記録・証拠・選んだ道は残ります
            </p>
          </Confirm>
        ) : isInProgress(state) ? (
          <button type="button" className={styles.primary} onClick={onStartDiagnosis}>
            鑑定のつづきへ
          </button>
        ) : appraised ? (
          <>
            <p className={styles.text}>
              価値観や暮らしが変わったら、いつでも鑑定し直せます（前回 {state.diagnosis.completedAt}
              ）
            </p>
            <button
              type="button"
              className={styles.primary}
              onClick={() => {
                setMessage(null);
                setPending({ kind: 'restart' });
              }}
            >
              鑑定をやり直す
            </button>
          </>
        ) : (
          <button type="button" className={styles.primary} onClick={onStartDiagnosis}>
            鑑定をはじめる
          </button>
        )}
      </section>

      <section className={styles.panel} aria-labelledby="nb-data">
        <h3 id="nb-data" className={styles.label}>
          あなたの記録
        </h3>
        <SummaryList s={summary} />
        <p className={styles.note}>記録はこの端末の中だけにあり、外へは送りません</p>

        {pending?.kind === 'import' ? (
          <Confirm
            ok="置き換える"
            onOk={() => {
              store.replace(pending.state);
              say('読み込みました');
            }}
            onCancel={() => setPending(null)}
          >
            <p className={styles.text}>いまの記録を「{pending.fileName}」の内容に置き換えます</p>
            <SummaryList s={summarize(pending.state, routes)} />
          </Confirm>
        ) : pending?.kind === 'delete' ? (
          <Confirm
            danger
            ok="すべて削除する"
            onOk={() => {
              const r = store.deleteAll();
              say(r.ok ? 'この端末の記録をすべて削除しました' : r.error);
            }}
            onCancel={() => setPending(null)}
          >
            <p className={styles.text}>
              この端末の記録をすべて削除します。元に戻せません。先に書き出しておけば、あとで読み込めます
            </p>
          </Confirm>
        ) : (
          <div className={styles.dataActions}>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => {
                download(exportState(state, new Date()), exportFileName(today));
                say(`${exportFileName(today)} を書き出しました`);
              }}
            >
              書き出す
            </button>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => fileInput.current?.click()}
            >
              読み込む
            </button>
            <input
              ref={fileInput}
              className={styles.file}
              type="file"
              accept="application/json,.json"
              aria-label="書き出したファイルを選ぶ"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void readFile(file);
              }}
            />
            <button
              type="button"
              className={styles.deleteLink}
              disabled={isEmpty(summary)}
              onClick={() => {
                setMessage(null);
                setPending({ kind: 'delete' });
              }}
            >
              記録をすべて削除
            </button>
          </div>
        )}
      </section>

      {onOpenPromises && (
        <button type="button" className={styles.linkRow} onClick={onOpenPromises}>
          安心と約束
          <span className={styles.muted}>この冒険が約束すること・しないこと</span>
        </button>
      )}

      {onOpenDev && (
        <section className={styles.panel} aria-labelledby="nb-dev">
          <h3 id="nb-dev" className={styles.label}>
            開発者向け（利用者には表示されません）
          </h3>
          <div className={styles.dataActions}>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => onOpenDev('business')}
            >
              収益設計
            </button>
            <button type="button" className={styles.secondary} onClick={() => onOpenDev('risks')}>
              リスク
            </button>
          </div>
        </section>
      )}
    </section>
  );
}
