import React, { useState } from 'react';
import { BarChart3, RefreshCw, Trash2 } from 'lucide-react';
import { computeBrierScore, computeClvPct } from '../engine/quant.js';

export function HistoryLedgerSection({
  history,
  storageMode = 'LOCAL_PERSISTENT_JSON',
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
  const settled = [...won, ...lost];
  const totalSettled = settled.length;
  const winRate = totalSettled > 0 ? ((won.length / totalSettled) * 100).toFixed(1) : '0.0';
  const netUnits =
    won.reduce((acc, h) => acc + (Number(h.odd) - 1) * 100, 0) - lost.length * 100;
  const totalStaked = totalSettled * 100;
  const roiPct = totalStaked > 0 ? ((netUnits / totalStaked) * 100).toFixed(2) : '0.00';

  const clvValues = settled
    .map((h) => computeClvPct(h.odd, h.closingOdd))
    .filter((v) => v !== null);
  const avgClvPct =
    clvValues.length > 0
      ? (clvValues.reduce((a, b) => a + b, 0) / clvValues.length).toFixed(2)
      : null;

  const brierScore = computeBrierScore(settled);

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
    <section className="glass-panel rounded-2xl p-5 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-extrabold uppercase tracking-wide text-white flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-emerald-400" />
              Win / Loss History, CLV &amp; Quant Calibration Ledger
            </h2>
            <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-sky-300">
              {storageMode.replace(/_/g, ' ')}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Tracks Opening → Tip → Closing Odds for true{' '}
            <span className="text-emerald-300 font-semibold">CLV %</span>,{' '}
            <span className="text-sky-300 font-semibold">ROI %</span>, and{' '}
            <span className="text-purple-300 font-semibold">Brier Calibration Score</span> automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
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

      {/* Quant Calibration & CLV Telemetry Strip */}
      <div className="num-tabular grid grid-cols-2 gap-2.5 sm:grid-cols-5 text-xs">
        <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
          <p className="text-[10px] font-bold uppercase text-slate-400">Record &amp; Win Rate</p>
          <p className="mt-1 text-base font-black text-emerald-300">
            {won.length}W–{lost.length}L ({winRate}%)
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
          <p className="text-[10px] font-bold uppercase text-slate-400">ROI % (100u Flat)</p>
          <p className={`mt-1 text-base font-black ${Number(roiPct) >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
            {Number(roiPct) >= 0 ? '+' : ''}
            {roiPct}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
          <p className="text-[10px] font-bold uppercase text-slate-400">Avg Closing Line Value</p>
          <p className={`mt-1 text-base font-black ${avgClvPct !== null && Number(avgClvPct) >= 0 ? 'text-sky-300' : 'text-amber-300'}`}>
            {avgClvPct !== null ? `${Number(avgClvPct) >= 0 ? '+' : ''}${avgClvPct}%` : '--'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
          <p className="text-[10px] font-bold uppercase text-slate-400">Brier Score (&lt;0.18 Sharp)</p>
          <p className="mt-1 text-base font-black text-purple-300">
            {brierScore !== null ? brierScore.toFixed(4) : '--'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3 col-span-2 sm:col-span-1">
          <p className="text-[10px] font-bold uppercase text-slate-400">Net Units P/L</p>
          <p className={`mt-1 text-base font-black ${netUnits >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
            {netUnits >= 0 ? '+' : ''}
            {netUnits.toFixed(0)}u
          </p>
        </div>
      </div>

      <div className="flex flex-col justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 sm:flex-row sm:items-center">
        <div className="flex items-start gap-2.5 sm:items-center">
          <span className="relative mt-1 flex h-2.5 w-2.5 shrink-0 sm:mt-0">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
          </span>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wide text-emerald-300">
              Automatic Results Logger &amp; Closing-Line Snapshotting Active
            </p>
            <p className="num-tabular mt-0.5 text-[11px] text-slate-300">
              {totalSettled} Settled in History · {pending.length} Pending · Last check {lastCheckClock}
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

      <div className="space-y-3">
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
                    <span className="num-tabular rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                      {group.items.length} Match{group.items.length === 1 ? '' : 'es'}
                    </span>
                  </div>
                  <div className="num-tabular flex flex-wrap items-center gap-2 text-[11px] font-bold">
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
                    const clv = computeClvPct(h.odd, h.closingOdd);

                    return (
                      <div
                        key={h.id}
                        className="flex flex-col justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="num-tabular font-bold text-slate-400">{h.time || ''}</span>
                            <span className="rounded bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                              {h.leagueLabel}
                            </span>
                            {h.source && (
                              <span className="rounded bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-300">
                                {h.source}
                              </span>
                            )}
                            {clv !== null && (
                              <span
                                className={`num-tabular rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  clv >= 0
                                    ? 'bg-sky-500/15 text-sky-300'
                                    : 'bg-amber-500/15 text-amber-300'
                                }`}
                              >
                                CLV {clv >= 0 ? '+' : ''}
                                {clv}%
                              </span>
                            )}
                            {h.stakePct > 0 && (
                              <span className="num-tabular rounded bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-bold text-teal-300">
                                Kelly {Number(h.stakePct).toFixed(1)}%
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 font-extrabold text-white">
                            {h.match} —{' '}
                            <span className="num-tabular text-emerald-300">
                              {h.pick} @ {Number(h.odd).toFixed(2)}
                            </span>
                            {h.closingOdd && (
                              <span className="num-tabular ml-2 text-[10px] font-medium text-slate-400">
                                (Close @{Number(h.closingOdd).toFixed(2)})
                              </span>
                            )}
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
                              <span className="num-tabular text-[11px] font-semibold text-slate-300">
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
