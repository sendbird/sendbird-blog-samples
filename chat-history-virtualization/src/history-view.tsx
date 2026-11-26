import { useEffect, useRef, useState } from 'react';
import { Virtuoso } from 'react-virtuoso';
import type { VirtuosoHandle } from 'react-virtuoso';
import { createHistory } from './collection';
import type { HistoryChannel, HistoryRow } from './collection';

type LoadFailure = { phase: 'initial' | 'older'; message: string };

const startIndex = 100_000;
const order = (a: HistoryRow, b: HistoryRow) => a.time - b.time || a.id - b.id;

function orderedUnique(rows: HistoryRow[]) {
  return [...new Map(rows.map((row) => [row.id, row])).values()].sort(order);
}

export function HistoryView({ channel }: { channel: HistoryChannel }) {
  const [page, setPage] = useState({ rows: [] as HistoryRow[], firstItemIndex: startIndex, hasPrevious: false });
  const [loading, setLoading] = useState(false);
  const [failure, setFailure] = useState<LoadFailure | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const active = useRef<ReturnType<typeof createHistory> | null>(null);
  const fetching = useRef(false);
  const list = useRef<VirtuosoHandle>(null);

  useEffect(() => {
    const history = createHistory(channel, 20);
    active.current = history;
    fetching.current = false;
    setLoading(false);
    setFailure(null);
    setPage({ rows: [], firstItemIndex: startIndex, hasPrevious: false });
    history.initialize((rows, hasPrevious) => {
      if (active.current === history) {
        setPage({ rows: orderedUnique(rows), firstItemIndex: startIndex, hasPrevious });
      }
    }, (message) => {
      if (active.current === history) setFailure({ phase: 'initial', message });
    });
    return () => {
      if (active.current === history) active.current = null;
      history.dispose();
    };
  }, [channel, loadAttempt]);

  async function loadOlder() {
    const history = active.current;
    if (!history || fetching.current || !page.hasPrevious) return;
    fetching.current = true;
    setLoading(true);
    setFailure(null);
    try {
      const next = await history.older();
      if (active.current !== history) return;
      setPage((previous) => {
        const known = new Set(previous.rows.map((row) => row.id));
        const oldest = previous.rows[0];
        const older = orderedUnique(next.rows).filter((row) => !known.has(row.id) && (!oldest || order(row, oldest) < 0));
        return {
          rows: [...older, ...previous.rows],
          firstItemIndex: previous.firstItemIndex - older.length,
          hasPrevious: next.hasPrevious,
        };
      });
    } catch {
      if (active.current === history) {
        setFailure({ phase: 'older', message: 'Unable to load older messages. Try again.' });
      }
    } finally {
      if (active.current === history) {
        fetching.current = false;
        setLoading(false);
      }
    }
  }

  return (
    <section aria-label="Chat history">
      <div className="toolbar">
        <button type="button" onClick={() => void loadOlder()} disabled={!page.hasPrevious || loading}>
          {loading ? 'Loading older messages…' : 'Load older messages'}
        </button>
        <button type="button" disabled={page.rows.length === 0}
          onClick={() => list.current?.scrollToIndex({ index: 'LAST', align: 'end' })}>
          Jump to latest
        </button>
        <output aria-live="polite">{page.rows.length} messages loaded</output>
      </div>
      {failure && <p role="alert">{failure.message}</p>}
      {failure?.phase === 'initial' && (
        <button type="button" onClick={() => setLoadAttempt(attempt => attempt + 1)}>
          Retry loading history
        </button>
      )}
      {page.rows.length > 0 && (
        <Virtuoso
          ref={list}
          aria-label="Message history"
          className="history"
          style={{ height: "min(57vh, 520px)" }}
          data={page.rows}
          firstItemIndex={page.firstItemIndex}
          defaultItemHeight={70}
          computeItemKey={(_, row) => row.id}
          itemContent={(_, row) => {
            const timestamp = new Date(row.time).toISOString();
            return (
              <article data-history-row={row.id}>
                <p>{row.body}</p>
                <time dateTime={timestamp}>{timestamp.slice(11, 16)} UTC</time>
              </article>
            );
          }}
        />
      )}
    </section>
  );
}
