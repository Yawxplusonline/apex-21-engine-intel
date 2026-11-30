import React, { useEffect, useState } from 'react';
import { PlusCircle, X, Zap } from 'lucide-react';
import { buildAnalyzedSystemMatch, getCurrentUtcInfo } from '../engine/analyzer.js';
import { MatchCard } from './MatchCard.jsx';

export function AuditModal({ match, onClose }) {
  if (!match) return null;

  const passCount = match.engines.filter((e) => e.vote === 'PASS').length;
  const warnCount = match.engines.length - passCount;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-panel max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-5 sm:p-6 shadow-2xl scrollbar-thin"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              {match.leagueLabel} · {match.federation.code}
            </span>
            <h3 className="mt-1 text-lg font-black text-white">
              {match.match} — {match.pick} @ {Number(match.pickOdd).toFixed(2)}
            </h3>
            <p className="text-xs text-slate-400">
              {match.date} · {match.time} · Consensus {match.consensus}/21 Engines ({passCount} PASS, {warnCount} WARN) · Overround {match.overround}%
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" /> Close
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
          {match.engines.map((eng) => (
            <div key={eng.id} className="rounded-xl border border-slate-800 bg-slate-950/85 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-extrabold text-emerald-300">
                  {eng.id} · {eng.name}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    eng.vote === 'PASS'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {eng.vote}
                </span>
              </div>
              <p className="mt-1 text-slate-400">{eng.note}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function FeedConfigModal({
  isOpen,
  initialToken,
  onClose,
  onSaveToken,
  onImportFixtures,
  onResetToLiveFeed,
}) {
  const [token, setToken] = useState(initialToken || '');
  const [pasteText, setPasteText] = useState('');
  const [targetDay, setTargetDay] = useState('TODAY');
  const [importMode, setImportMode] = useState('APPEND');

  useEffect(() => {
    if (isOpen) {
      setToken(initialToken || '');
    }
  }, [isOpen, initialToken]);

  if (!isOpen) return null;

  function handleSave(e) {
    e.preventDefault();
    onSaveToken(token.trim());
    onClose();
  }

  function handleImport(e) {
    e.preventDefault();
    if (!pasteText.trim()) return;
    onImportFixtures(pasteText, targetDay, importMode);
    setPasteText('');
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-panel max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4 scrollbar-thin"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-extrabold text-white flex items-center gap-2">
            <Zap className="h-4 w-4 text-sky-400" />
            SportMonks Live API Token &amp; Betwinner / Football.com Importer
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-2 text-xs">
          <label className="block font-bold text-sky-300">
            SportMonks Football API v3 Token (Proxied via local server — Auto-Fetches Today &amp; Tomorrow System Leagues)
          </label>
          <div className="flex gap-2">
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste your SportMonks API v3 token..."
              className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-sky-500 px-4 py-2 font-extrabold text-slate-950 hover:bg-sky-400 cursor-pointer"
            >
              Save &amp; Sync
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Token is stored locally in your browser and sent only to your local Express proxy when syncing SportMonks v3.
          </p>
        </form>

        <form onSubmit={handleImport} className="space-y-2.5 border-t border-slate-800 pt-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block font-bold text-emerald-300">
              Or Paste Verified Fixtures &amp; Odds From Betwinner / Football.com / FootyMetrics
            </label>
            <div className="flex items-center gap-2 text-[11px]">
              <a
                href="https://www.footymetrics.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-300 underline hover:text-sky-200"
              >
                FootyMetrics ↗
              </a>
              <a
                href="https://www.football.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-300 underline hover:text-emerald-200"
              >
                Football.com ↗
              </a>
            </div>
          </div>
          <p className="text-[11px] text-slate-400">
            One per line:{' '}
            <code className="rounded bg-slate-900 px-1.5 py-0.5 text-emerald-300">
              League | Home vs Away | 20:00 | 1.95 / 3.20 / 3.90
            </code>{' '}
            (Non-system leagues are automatically filtered out — zero placeholder games are ever fabricated).
          </p>
          <textarea
            rows={5}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder={
              'Morocco Botola Pro | Ittihad Tanger vs Hassania Agadir | 20:00 | 2.15 / 3.00 / 3.65\nDenmark First Division | Kolding IF vs B.93 Copenhagen | 18:00 | 1.95 / 3.55 / 3.65'
            }
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-white focus:border-emerald-400 focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={targetDay}
                onChange={(e) => setTargetDay(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              >
                <option value="TODAY">Load into Today&apos;s Slate</option>
                <option value="TOMORROW">Load into Tomorrow&apos;s Slate</option>
              </select>
              <select
                value={importMode}
                onChange={(e) => setImportMode(e.target.value)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              >
                <option value="APPEND">Append to Slate</option>
                <option value="REPLACE">Replace Slate</option>
              </select>
            </div>
            <button
              type="submit"
              className="rounded-xl bg-emerald-500 px-4 py-2 font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
            >
              Import &amp; Apply 21-Engine Rules
            </button>
          </div>
        </form>

        {onResetToLiveFeed && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3 text-xs">
            <span className="text-slate-400">
              Want to discard custom pasted fixtures and reload the clean real-time feed?
            </span>
            <button
              type="button"
              onClick={() => {
                onResetToLiveFeed();
                onClose();
              }}
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 font-bold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
            >
              Reset Slates to Live Feed
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ScannerModal({ isOpen, onClose, onAddMatchToSlate, onInspect }) {
  const [home, setHome] = useState('Ittihad Tanger');
  const [away, setAway] = useState('Hassania Agadir');
  const [league, setLeague] = useState('morocco');
  const [o1, setO1] = useState('2.15');
  const [ox, setOx] = useState('3.00');
  const [o2, setO2] = useState('3.65');
  const [o1x, setO1x] = useState('1.24');
  const [ox2, setOx2] = useState('1.62');
  const [o15, setO15] = useState('1.36');
  const [openPickOdd, setOpenPickOdd] = useState('1.30');
  const [ppgH, setPpgH] = useState('1.95');
  const [ppgA, setPpgA] = useState('1.20');
  const [xgDiffH, setXgDiffH] = useState('0.8');
  const [context, setContext] = useState('OPTIMAL');
  const [result, setResult] = useState(null);

  if (!isOpen) return null;

  function handleRunScan(e) {
    e.preventDefault();
    const mappedLeague = league === 'DENMARK_1ST' ? 'denmark2' : league;
    const today = getCurrentUtcInfo();
    const analyzed = buildAnalyzedSystemMatch({
      id: `scan-${Date.now()}`,
      league: mappedLeague,
      match: `${home.trim()} vs ${away.trim()}`,
      date: today.displayDate,
      isoDate: today.isoDate,
      time: 'Custom Scan',
      o1: parseFloat(o1),
      ox: parseFloat(ox),
      o2: parseFloat(o2),
      o1x: parseFloat(o1x),
      ox2: parseFloat(ox2),
      o15: parseFloat(o15),
      openPickOdd: parseFloat(openPickOdd),
      ppgH: parseFloat(ppgH),
      ppgA: parseFloat(ppgA),
      xgDiffH: parseFloat(xgDiffH),
      context,
      isFinished: false,
    });
    setResult(analyzed);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="glass-panel max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl p-5 sm:p-6 shadow-2xl scrollbar-thin"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-extrabold text-white">Custom 21-Engine Odds &amp; Rule Scanner</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleRunScan} className="mt-4 space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Home Team</label>
              <input
                type="text"
                required
                value={home}
                onChange={(e) => setHome(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Away Team</label>
              <input
                type="text"
                required
                value={away}
                onChange={(e) => setAway(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-semibold text-slate-300">System League &amp; Federation</label>
            <select
              value={league}
              onChange={(e) => setLeague(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
            >
              <option value="morocco">Morocco Botola Pro (RMFF / CAF · Strict 1X or X2)</option>
              <option value="ghana">Ghana Premier League (GFA / CAF · Strict 1X or X2)</option>
              <option value="southafrica">South African PSL (SFA / CAF · Strict 1X or X2)</option>
              <option value="ethiopia">Ethiopian Premier League (EFF / CAF · Strict 1X or X2)</option>
              <option value="cafcc">CAF Confederation Cup (CAF · Strict 1X or X2)</option>
              <option value="afcon">AFCON 2027 Qualifiers (CAF · Strict 1X or X2)</option>
              <option value="argentina">Argentina Liga Profesional (AFA / CONMEBOL · Strict 1X or X2)</option>
              <option value="argentina_nac">Argentina Primera Nacional (AFA / CONMEBOL · Strict 1X or X2)</option>
              <option value="iran">Iran Persian Gulf Pro League (FFIRI / AFC · Strict 1X or X2)</option>
              <option value="afc2">AFC Champions League Two (AFC · Strict 1X or X2)</option>
              <option value="egypt">Egypt Premier League (EFA / CAF · Strict 1X or X2)</option>
              <option value="algeria">Algeria Ligue 1 (FAF / CAF · Strict 1X or X2)</option>
              <option value="senegal">Senegal Ligue 1 (FSF / CAF · Strict 1X or X2)</option>
              <option value="mali">Mali Première Division (FEMAFOOT / CAF · Strict 1X or X2)</option>
              <option value="kenya">Kenya Premier League (FKF / CAF · Strict 1X or X2)</option>
              <option value="verified">Verified 1X &amp; X2 Targets (UEFA / FIFA · Strict 1X or X2)</option>
              <option value="DENMARK_1ST">🇩🇰 Denmark First Division (DBU / UEFA · Over 1.5 Goals Only)</option>
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Home (1) Odd</label>
              <input
                type="number"
                step="0.01"
                value={o1}
                onChange={(e) => setO1(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Draw (X) Odd</label>
              <input
                type="number"
                step="0.01"
                value={ox}
                onChange={(e) => setOx(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Away (2) Odd</label>
              <input
                type="number"
                step="0.01"
                value={o2}
                onChange={(e) => setO2(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">1X Odd (≥1.16)</label>
              <input
                type="number"
                step="0.01"
                value={o1x}
                onChange={(e) => setO1x(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">X2 Odd (≥1.16)</label>
              <input
                type="number"
                step="0.01"
                value={ox2}
                onChange={(e) => setOx2(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Over 1.5 Odd</label>
              <input
                type="number"
                step="0.01"
                value={o15}
                onChange={(e) => setO15(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Opening Pick Odd</label>
              <input
                type="number"
                step="0.01"
                value={openPickOdd}
                onChange={(e) => setOpenPickOdd(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Home vs Away PPG</label>
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="number"
                  step="0.05"
                  value={ppgH}
                  onChange={(e) => setPpgH(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                />
                <input
                  type="number"
                  step="0.05"
                  value={ppgA}
                  onChange={(e) => setPpgA(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Home xG Diff (Last 5)</label>
              <input
                type="number"
                step="0.1"
                value={xgDiffH}
                onChange={(e) => setXgDiffH(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-300">Market &amp; Line Context</label>
              <select
                value={context}
                onChange={(e) => setContext(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
              >
                <option value="OPTIMAL">Regular League · Full Rest (&gt;72h)</option>
                <option value="CUP_VARIANCE">Cup Tie / Dead Rubber (High Variance)</option>
                <option value="FATIGUE">Short Rest (&lt;64h) / Key Spine Out</option>
                <option value="TRAP">Inflated Favorite Trap Odds</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-emerald-500 py-2.5 font-extrabold text-slate-950 hover:bg-emerald-400 cursor-pointer"
          >
            Audit Overround &amp; 21-Engine Consensus
          </button>
        </form>

        {result && (
          <div className="mt-4 space-y-2.5">
            <MatchCard match={result} onInspect={onInspect} />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onAddMatchToSlate(result, 'TODAY');
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
              >
                <PlusCircle className="h-3.5 w-3.5" /> Add to Today&apos;s Slate
              </button>
              <button
                type="button"
                onClick={() => {
                  onAddMatchToSlate(result, 'TOMORROW');
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500/25 cursor-pointer"
              >
                <PlusCircle className="h-3.5 w-3.5" /> Add to Tomorrow&apos;s Slate
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
