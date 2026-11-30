import React, { useState } from 'react';
import { RefreshCw, Trash2 } from 'lucide-react';

export function HistoryLedgerSection({
  history,
  lastCheckClock,
  onSyncNow,
  onResetLedger,
  onQuickSettle,
}) {
  const [filterVal, setFilterVal] = useState('ALL');
  const [settlingId, setSettlingId] = useState(null);
  const [scoreInput, setScoreInput] = useState('1 - 0');

  const won = history.filter((h) => h.status === 'WON');
  const lost = history.filter((h) => h.status === 'LOST');
  const pending = history.filter((h) => h.status === 'PENDING');
  const totalSettled = won.length + lost.length;
  const winRate = totalSettled > 0 ? ((won.length / totalSettled) * 100).toFixed(1) : '0.0';
  const netUnits =
    won.reduce((acc, h) => acc + (Number(h.odd) - 1) * 100, 0) - lost.length * 100;

  const rows = history.filter((h) => (filterVal === 'ALL' ? true : h.status === filterVal));

  // Group ledger entries by date (sorted newest date first)
  const groupsMap = new Map();
  rows.forEach((item) => {
    const groupKey = item.isoDate || item.date || 'Unknown Date';
    if (!groupsMap.has(groupKey)) {
      groupsMap.set(groupKey, {
        isoDate: groupKey,
        displayDate: item.date || groupKey,
        items: [],
      });
    }
    groupsMap.get(groupKey).items.push(item);
  });

  const sortedGroups = Array.from(groupsMap.values()).sort((a, b) =>
    String(b.isoDate).localeCompare(String(a.isoDate))
  );

  function submitQuickSettle(entry) {
    if (!scoreInput.trim()) return;
    onQuickSettle(entry.id, scoreInput.trim());
    setSettlingId(null);
  }

  return (
    <section className="glass-panel rounded-2xl p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-white">
            Win / Loss History &amp; Settlement Ledger
          </h2>
          <p className="text-xs text-slate-400">
            Finished matches are automatically graded{' '}
            <span className="text-emerald-300 font-semibold">WON</span> or{' '}
            <span className="text-rose-300 font-semibold">LOST</span> and counted toward Win Rate % &amp; Net P/L (100u flat stake).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 font-bold text-emerald-300">
            {won.length}W - {lost.length}L · Win Rate: {winRate}% · Net:{' '}
            {netUnits >= 0 ? '+' : ''}
            {netUnits.toFixed(0)}u
          </span>
          <select
            value={filterVal}
            onChange={(e) => setFilterVal(e.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
          >
            <option value="ALL">All Entries ({history.length})</option>
            <option value="PENDING">PENDING ({pending.length})</option>
            <option value="WON">WON Only ({won.length})</option>
            <option value="LOST">LOST Only ({lost.length})</option>
          </select>
          <button
            type="button"
            onClick={onResetLedger}
            className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Reset Ledger
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5 sm:items-center">
          <span className="relative mt-1 flex h-2.5 w-2.5 shrink-0 sm:mt-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-emerald-300">
              Automatic Results Logger &amp; Auto-Settlement Active
            </p>
            <p className="mt-0.5 text-[11px] text-slate-300">
              Auto-Settlement Active · {totalSettled} Settled in History · {pending.length} Pending · Last check {lastCheckClock}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSyncNow}
          className="inline-flex items-center gap-1.5 self-start rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400 sm:self-center cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Auto-Log Results Now
        </button>
      </div>

      <div className="mt-4 space-y-3">
        {sortedGroups.length === 0 ? (
          <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4 text-center text-xs text-slate-400">
            No ledger entries matching filter &quot;{filterVal}&quot;.
          </div>
        ) : (
          sortedGroups.map((group) => {
            const gWon = group.items.filter((x) => x.status === 'WON');
            const gLost = group.items.filter((x) => x.status === 'LOST');
            const gPending = group.items.filter((x) => x.status === 'PENDING');
            const gNet =
              gWon.reduce((acc, x) => acc + (Number(x.odd) - 1) * 100, 0) -
              gLost.length * 100;

            return (
              <div
                key={group.isoDate}
                className="rounded-2xl border border-slate-800/90 bg-slate-900/45 p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2 px-1">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    <h3 className="text-xs font-black uppercase tracking-wider text-white">
                      {group.displayDate}
                    </h3>
                    <span className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                      {group.items.length} Match{group.items.length === 1 ? '' : 'es'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className="text-emerald-300">
                      {gWon.length}W - {gLost.length}L
                    </span>
                    {gPending.length > 0 && (
                      <span className="text-amber-300">· {gPending.length} Pending</span>
                    )}
                    <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-300">
                      Day Net: {gNet >= 0 ? '+' : ''}
                      {gNet.toFixed(0)}u
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  {group.items.map((h) => {
                    const badge =
                      h.status === 'WON'
                        ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : h.status === 'LOST'
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                        : 'border-amber-500/40 bg-amber-500/15 text-amber-300';

                    return (
                      <div
                        key={h.id}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-400">{h.time || ''}</span>
                            <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                              {h.leagueLabel}
                            </span>
                            {h.source && (
                              <span className="rounded bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-300">
                                {h.source}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-extrabold text-white">
                            {h.match} —{' '}
                            <span className="text-emerald-300">
                              {h.pick} @ {Number(h.odd).toFixed(2)}
                            </span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                          {settlingId === h.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={scoreInput}
                                onChange={(e) => setScoreInput(e.target.value)}
                                placeholder="e.g. 2 - 1"
                                className="w-20 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] text-white"
                              />
                              <button
                                type="button"
                                onClick={() => submitQuickSettle(h)}
                                className="rounded-lg bg-emerald-500 px-2 py-1 text-[10px] font-extrabold text-slate-950 cursor-pointer"
                              >
                                Grade
                              </button>
                              <button
                                type="button"
                                onClick={() => setSettlingId(null)}
                                className="rounded-lg border border-slate-700 px-2 py-1 text-[10px] text-slate-300 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              <span className="text-[11px] font-semibold text-slate-300">
                                {h.score || ''}
                              </span>
                              {h.status === 'PENDING' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSettlingId(h.id);
                                    setScoreInput('1 - 0');
                                  }}
                                  className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-semibold text-slate-300 hover:border-emerald-500/40 hover:text-emerald-300 cursor-pointer"
                                >
                                  Settle FT
                                </button>
                              )}
                              <span className={`rounded-lg border px-2.5 py-1 text-[11px] font-black ${badge}`}>
                                {h.status}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
