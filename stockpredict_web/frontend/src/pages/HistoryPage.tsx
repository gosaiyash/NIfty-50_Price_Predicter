import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, MessageSquare, RotateCw, Search, ThumbsDown, ThumbsUp, Trash2, X } from 'lucide-react';
import { api } from '../api/client';
import { HistoryItem } from '../types';
import { StatusBadge } from '../components/StatusBadge';

const splitTimestamp = (value: string) => {
  const [date = value, time = ''] = value.replace('T', ' ').split(' ');
  return { date, time: time.slice(0, 5) };
};

const formatPrice = (value: number | null) => value == null
  ? '—'
  : `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const HistoryPage: React.FC = () => {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [activeFeedbackItem, setActiveFeedbackItem] = useState<HistoryItem | null>(null);
  const [feedbackCorrect, setFeedbackCorrect] = useState<boolean | null>(null);
  const [feedbackPrice, setFeedbackPrice] = useState('');
  const [feedbackComment, setFeedbackComment] = useState('');
  const [savingFeedback, setSavingFeedback] = useState(false);
  const [inspectedItem, setInspectedItem] = useState<HistoryItem | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getHistory(100, 0, statusFilter);
      setItems(res.items || []);
      setTotal(res.total || 0);
    } catch (err: any) {
      setError(err.message || 'Failed to load prediction history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadHistory(); }, [statusFilter]);

  const handleEvaluate = async () => {
    setEvaluating(true);
    setError(null);
    try {
      await api.evaluatePending();
      await loadHistory();
    } catch (err: any) {
      setError(err.message || 'Evaluation failed');
    } finally {
      setEvaluating(false);
    }
  };

  const handleClearHistory = async () => {
    setClearing(true);
    setError(null);
    setSuccess(null);
    try {
      const result = await api.clearHistory();
      setItems([]);
      setTotal(0);
      setSearchTerm('');
      setConfirmClearOpen(false);
      setSuccess(`${result.deleted_count.toLocaleString()} prediction records cleared.`);
    } catch (err: any) {
      setError(err.message || 'Could not clear prediction history.');
    } finally {
      setClearing(false);
    }
  };

  const openFeedback = (item: HistoryItem) => {
    setActiveFeedbackItem(item);
    setFeedbackCorrect(item.feedback_correct != null ? item.feedback_correct === 1 : null);
    setFeedbackPrice(item.feedback_actual_price ? String(item.feedback_actual_price) : '');
    setFeedbackComment(item.feedback_comment || '');
  };

  const handleSaveFeedback = async () => {
    if (!activeFeedbackItem) return;
    setSavingFeedback(true);
    setError(null);
    try {
      await api.submitFeedback({
        prediction_id: activeFeedbackItem.prediction_id,
        correct: feedbackCorrect != null ? feedbackCorrect : undefined,
        actual_price: feedbackPrice ? parseFloat(feedbackPrice) : undefined,
        comment: feedbackComment || undefined,
      });
      setActiveFeedbackItem(null);
      await loadHistory();
    } catch (err: any) {
      setError(err.message || 'Failed to save feedback');
    } finally {
      setSavingFeedback(false);
    }
  };

  const visibleItems = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) => item.prediction_id.toLowerCase().includes(query) || item.model_id.toLowerCase().includes(query));
  }, [items, searchTerm]);
  const pendingCount = items.filter((item) => item.status.toUpperCase() === 'PENDING').length;
  const evaluatedCount = items.filter((item) => item.status.toUpperCase() === 'EVALUATED').length;

  return (
    <div className="space-y-5">
      <section className="glass-panel rounded-xl border border-slate-200 p-5 dark:border-slate-800">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Activity</p>
            <h2 className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">Prediction history</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Review forecasts, outcomes, and feedback in one place.</p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <label className="relative min-w-[220px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search ID or model"
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white" />
            </label>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
              <option value="ALL">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="EVALUATED">Evaluated</option>
              <option value="TARGET_UNAVAILABLE">Target unavailable</option>
              <option value="FAILED">Failed</option>
            </select>
            <button type="button" onClick={loadHistory} disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">
              <RotateCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button type="button" onClick={handleEvaluate} disabled={evaluating}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-brand-500 disabled:opacity-60">
              <RotateCw className={`h-4 w-4 ${evaluating ? 'animate-spin' : ''}`} />
              {evaluating ? 'Evaluating…' : 'Evaluate pending'}
            </button>
            <button type="button" onClick={() => setConfirmClearOpen(true)} disabled={clearing}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-rose-300 px-3.5 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-60 dark:border-rose-900/70 dark:text-rose-300 dark:hover:bg-rose-950/40">
              <Trash2 className="h-4 w-4" /> Clear history
            </button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: 'Matching records', value: total, detail: 'For the selected status' },
          { label: 'Pending', value: pendingCount, detail: 'In the loaded records' },
          { label: 'Evaluated', value: evaluatedCount, detail: 'In the loaded records' },
        ].map((stat) => (
          <div key={stat.label} className="glass-panel rounded-xl border border-slate-200 px-4 py-3.5 dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{stat.label}</p>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <span className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">{stat.value.toLocaleString()}</span>
              <span className="text-[11px] text-slate-500">{stat.detail}</span>
            </div>
          </div>
        ))}
      </section>

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" /><span>{error}</span>
        </div>
      )}
      {success && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4" />{success}</div>}

      <section className="glass-panel overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent predictions</h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{visibleItems.length} shown · newest first</p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Search covers the loaded records</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-slate-50 text-[11px] font-medium uppercase tracking-wide text-slate-500 dark:bg-slate-900/70 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Prediction</th><th className="px-4 py-3">Created</th><th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Forecast</th><th className="px-4 py-3 text-right">Actual</th>
                <th className="px-4 py-3">Outcome</th><th className="px-4 py-3">Feedback</th><th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800/80 dark:text-slate-300">
              {loading ? (
                <tr><td colSpan={9} className="px-4 py-12 text-center text-sm text-slate-500"><RotateCw className="mr-2 inline h-4 w-4 animate-spin" />Loading prediction history…</td></tr>
              ) : visibleItems.length ? visibleItems.map((row) => {
                const created = splitTimestamp(row.prediction_time);
                const target = splitTimestamp(row.target_time);
                return (
                  <tr key={row.prediction_id} className="transition hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white">{row.prediction_id}</div>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{row.model_id}</div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400"><div>{created.date}</div><div className="mt-1 font-mono tabular-nums">{created.time}</div></td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400"><div>{target.date}</div><div className="mt-1 font-mono tabular-nums">{target.time}</div></td>
                    <td className="px-4 py-3.5"><StatusBadge status={row.status} /></td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">{formatPrice(row.predicted_price)}</td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-emerald-700 dark:text-emerald-400">{formatPrice(row.actual_price)}</td>
                    <td className="px-4 py-3.5">
                      {row.direction_correct != null ? <>
                        <span className={`text-xs font-medium ${row.direction_correct === 1 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}>{row.direction_correct === 1 ? 'Correct' : 'Incorrect'}</span>
                        <div className="mt-1 text-xs text-slate-500">{row.price_error_pct != null ? `${row.price_error_pct.toFixed(2)}% price error` : 'Direction result'}</div>
                      </> : <span className="text-xs text-slate-400">Awaiting target</span>}
                    </td>
                    <td className="px-4 py-3.5">
                      {row.feedback_correct != null
                        ? <span className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${row.feedback_correct === 1 ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'}`}>{row.feedback_correct === 1 ? 'Helpful' : 'Not helpful'}</span>
                        : <span className="text-xs text-slate-400">Not provided</span>}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button onClick={() => setInspectedItem(row)} aria-label={`Inspect ${row.prediction_id}`} title="View details" className="rounded-md border border-slate-200 p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"><Eye className="h-4 w-4" /></button>
                        <button onClick={() => openFeedback(row)} className="rounded-md border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Feedback</button>
                      </div>
                    </td>
                  </tr>
                );
              }) : (
                <tr><td colSpan={9} className="px-4 py-14 text-center"><p className="text-sm font-medium text-slate-700 dark:text-slate-200">No matching predictions</p><p className="mt-1 text-xs text-slate-500">Try another status or search term.</p></td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-200 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">Showing up to 100 recent records · {total.toLocaleString()} match the selected status</div>
      </section>

      {activeFeedbackItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="feedback-title" className="w-full max-w-lg space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <div><h3 id="feedback-title" className="text-base font-semibold text-slate-900 dark:text-white">Prediction feedback</h3><p className="mt-1 text-xs text-slate-500">{activeFeedbackItem.prediction_id} · {formatPrice(activeFeedbackItem.predicted_price)}</p></div>
              <button onClick={() => setActiveFeedbackItem(null)} aria-label="Close feedback" className="rounded-md p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">Was this forecast helpful?</label>
              <div className="flex gap-2">
                <button type="button" onClick={() => setFeedbackCorrect(true)} className={`flex flex-1 items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-medium ${feedbackCorrect === true ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}><ThumbsUp className="h-4 w-4" />Helpful</button>
                <button type="button" onClick={() => setFeedbackCorrect(false)} className={`flex flex-1 items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-medium ${feedbackCorrect === false ? 'border-rose-500 bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}><ThumbsDown className="h-4 w-4" />Not helpful</button>
              </div>
            </div>
            <div><label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Actual price <span className="font-normal text-slate-500">(optional)</span></label><input type="number" step="0.05" value={feedbackPrice} onChange={(e) => setFeedbackPrice(e.target.value)} placeholder="e.g. 25,100.50" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white" /></div>
            <div><label className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">Notes <span className="font-normal text-slate-500">(optional)</span></label><textarea rows={3} value={feedbackComment} onChange={(e) => setFeedbackComment(e.target.value)} placeholder="Add context about the outcome" className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white" /></div>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <button type="button" onClick={() => setActiveFeedbackItem(null)} className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300">Cancel</button>
              <button type="button" onClick={handleSaveFeedback} disabled={savingFeedback} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">{savingFeedback ? 'Saving…' : 'Save feedback'}</button>
            </div>
          </section>
        </div>
      )}

      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <section role="alertdialog" aria-modal="true" aria-labelledby="clear-history-title" className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="clear-history-title" className="text-base font-semibold text-slate-900 dark:text-white">Clear prediction history?</h3>
                <p className="mt-2 text-sm leading-5 text-slate-600 dark:text-slate-400">This permanently deletes all saved prediction records and their feedback, including records hidden by the current filter.</p>
              </div>
              <button type="button" onClick={() => setConfirmClearOpen(false)} aria-label="Close confirmation" className="rounded-md p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
              <button type="button" onClick={() => setConfirmClearOpen(false)} disabled={clearing} className="rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-300">Cancel</button>
              <button type="button" onClick={handleClearHistory} disabled={clearing} className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-60">
                {clearing && <RotateCw className="h-4 w-4 animate-spin" />}{clearing ? 'Clearing…' : 'Delete all history'}
              </button>
            </div>
          </section>
        </div>
      )}

      {inspectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="record-title" className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
              <div><h3 id="record-title" className="text-base font-semibold text-slate-900 dark:text-white">Prediction details</h3><p className="mt-1 font-mono text-xs text-slate-500">{inspectedItem.prediction_id}</p></div>
              <button onClick={() => setInspectedItem(null)} aria-label="Close details" className="rounded-md p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"><X className="h-4 w-4" /></button>
            </div>
            <dl className="mt-4 grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
              {[
                ['Model', inspectedItem.model_id], ['Status', inspectedItem.status], ['Market', `${inspectedItem.symbol} · ${inspectedItem.interval}`],
                ['Forecast', formatPrice(inspectedItem.predicted_price)], ['Actual price', formatPrice(inspectedItem.actual_price)],
                ['Created', inspectedItem.prediction_time.replace('T', ' ')], ['Target', inspectedItem.target_time.replace('T', ' ')],
                ['Input window', `${inspectedItem.input_window_minutes} minutes`], ['Prediction horizon', `${inspectedItem.prediction_horizon_minutes} minutes`],
                ['Price error', inspectedItem.price_error != null ? formatPrice(inspectedItem.price_error) : '—'],
                ['Error rate', inspectedItem.price_error_pct != null ? `${inspectedItem.price_error_pct.toFixed(2)}%` : '—'],
                ['Feedback', inspectedItem.feedback_correct == null ? 'Not provided' : inspectedItem.feedback_correct === 1 ? 'Helpful' : 'Not helpful'],
              ].map(([label, value]) => <div key={label}><dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt><dd className="mt-1 break-words text-sm font-medium text-slate-900 dark:text-slate-100">{value}</dd></div>)}
            </dl>
            {inspectedItem.notes_json && <div className="mt-4 border-t border-slate-200 pt-3 dark:border-slate-800"><p className="text-xs text-slate-500">Notes</p><p className="mt-1 break-words text-sm text-slate-700 dark:text-slate-300">{inspectedItem.notes_json}</p></div>}
          </section>
        </div>
      )}
    </div>
  );
};
