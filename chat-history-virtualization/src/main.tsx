import { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { HistoryView } from './history-view';
import { fixtureChannel } from './fixture';
import './style.css';

const simulateLoadErrors = new URLSearchParams(window.location.search).has('simulate-load-errors');

function Demo() {
  const [open, setOpen] = useState(true);
  const [disposed, setDisposed] = useState(0);
  const channel = useMemo(() => fixtureChannel((event) => {
    if (event === 'disposed') setDisposed((count) => count + 1);
  }, simulateLoadErrors), []);
  return (
    <main>
      <h1>Virtualize Sendbird chat history</h1>
      <p>Local fixture · Chat SDK collection interface · React Virtuoso renderer</p>
      <button type="button" onClick={() => setOpen(!open)}>{open ? 'Close history' : 'Reopen history'}</button>
      <output className="disposal">{disposed} collections disposed</output>
      {open && <HistoryView channel={channel} />}
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Demo />);
