import React, { useState, useEffect } from 'react';
import {
  Clock,
  RotateCw,
  Filter,
  CheckCircle2,
  XCircle,
  AlertCircle,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  Search,
  Eye,
} from 'lucide-react';
import { api } from '../api/client';
import { HistoryItem } from '../types';
import { StatusBadge } from '../components/StatusBadge';

export const HistoryPage: React.FC = () => {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Feedback Dialog State
  const [activeFeedbackItem, setActiveFeedbackItem] = useState<HistoryItem | null>(null);
  const [feedbackCorrect, setFeedbackCorrect] = useState<boolean | null>(null);
  const [feedbackPrice, setFeedbackPrice] = useState<string>('');
  const [feedbackComment, setFeedbackComment] = useState<string>('');
  const [savingFeedback, setSavingFeedback] = useState(false);

  // Details Modal State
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

  useEffect(() => {
    loadHistory();
  }, [statusFilter]);

  const handleEvaluate = async () => {
    setEvaluating(true);
    try {
      await api.evaluatePending();
      await loadHistory();
    } catch (err: any) {
      setError(err.message || 'Evaluation failed');
    } finally {
      setEvaluating(false);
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

  return (
    <div className="space-y-6">
      {/* Top Filter and Actions Bar */}
      <div className="flex flex-wrap items-center justify-between p-4 rounded-xl glass-panel border border-slate-800 gap-4">
        <div className="flex items-center gap-3">
          <Clock className="w-5 h-5 text-brand-400" />
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <span>Predictions Ledger</span>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                {total} Records in SQLite
              </span>
            </h2>
            <p className="text-xs text-slate-400">
              Audit trail of every inference, target evaluation, and manual trading feedback
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs text-white focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="PENDING">PENDING</option>
              <option value="EVALUATED">EVALUATED</option>
              <option value="TARGET_UNAVAILABLE">TARGET_UNAVAILABLE</option>
              <option value="FAILED">FAILED</option>
            </select>
          </div>

          {/* Evaluate Pending Button */}
          <button
            onClick={handleEvaluate}
            disabled={evaluating}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 text-xs font-semibold transition disabled:opacity-50"
          >
            <RotateCw className={`w-3.5 h-3.5 ${evaluating ? 'animate-spin' : ''}`} />
            <span>Evaluate Pending</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Table */}
      <div className="glass-panel rounded-xl p-5 border border-slate-800">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-900/90 text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Prediction ID</th>
                <th className="py-2.5 px-3">Model</th>
                <th className="py-2.5 px-3">Created</th>
                <th className="py-2.5 px-3">Target Time</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3 text-right">Predicted</th>
                <th className="py-2.5 px-3 text-right">Actual</th>
                <th className="py-2.5 px-3 text-right">Error %</th>
                <th className="py-2.5 px-3 text-center">Direction</th>
                <th className="py-2.5 px-3 text-center">Feedback</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {items.length > 0 ? (
                items.map((row) => (
                  <tr key={row.prediction_id} className="hover:bg-slate-800/40 transition">
                    <td className="py-2.5 px-3 font-semibold text-white">{row.prediction_id}</td>
                    <td className="py-2.5 px-3 text-indigo-300 font-sans font-medium">{row.model_id}</td>
                    <td className="py-2.5 px-3 text-slate-400">
                      {row.prediction_time.replace('T', ' ').substring(0, 19)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">
                      {row.target_time.replace('T', ' ').substring(0, 19)}
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="py-2.5 px-3 text-right text-cyan-400 font-semibold">
                      ₹{row.predicted_price.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-emerald-400 font-semibold">
                      {row.actual_price != null ? `₹${row.actual_price.toFixed(2)}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-400">
                      {row.price_error_pct != null ? `${row.price_error_pct.toFixed(2)}%` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {row.direction_correct != null ? (
                        row.direction_correct === 1 ? (
                          <span className="text-emerald-400">✓ CORRECT</span>
                        ) : (
                          <span className="text-rose-400">✗ WRONG</span>
                        )
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {row.feedback_correct != null ? (
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded font-mono ${
                            row.feedback_correct === 1
                              ? 'bg-emerald-950 text-emerald-400'
                              : 'bg-rose-950 text-rose-400'
                          }`}
                        >
                          {row.feedback_correct === 1 ? '👍 UP' : '👎 DOWN'}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5 font-sans">
                        <button
                          onClick={() => setInspectedItem(row)}
                          className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                          title="Inspect Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => openFeedback(row)}
                          className="px-2 py-1 rounded bg-brand-600/20 hover:bg-brand-600/30 text-brand-300 text-[11px] border border-brand-500/30 transition flex items-center gap-1"
                          title="Log User Feedback"
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span>Feedback</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-400 font-sans">
                    {loading ? 'Loading predictions…' : 'No predictions matching current filter.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Trading Feedback Modal */}
      {activeFeedbackItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-brand-400" />
                Submit Trading Feedback
              </h3>
              <button
                onClick={() => setActiveFeedbackItem(null)}
                className="text-slate-400 hover:text-white text-xs"
              >
                ✕
              </button>
            </div>

            <div className="text-xs font-mono text-slate-300 bg-slate-950 p-3 rounded-lg border border-slate-800">
              <p>Prediction ID: {activeFeedbackItem.prediction_id}</p>
              <p>Model: {activeFeedbackItem.model_id}</p>
              <p>Target Price: ₹{activeFeedbackItem.predicted_price.toFixed(2)}</p>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-300 block mb-2">
                Was this prediction trade direction helpful / correct?
              </label>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setFeedbackCorrect(true)}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold border transition ${
                    feedbackCorrect === true
                      ? 'bg-emerald-950 border-emerald-500 text-emerald-300 shadow-sm'
                      : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <ThumbsUp className="w-4 h-4" />
                  <span>Correct / Helpful</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFeedbackCorrect(false)}
                  className={`flex-1 flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-semibold border transition ${
                    feedbackCorrect === false
                      ? 'bg-rose-950 border-rose-500 text-rose-300 shadow-sm'
                      : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <ThumbsDown className="w-4 h-4" />
                  <span>Wrong / Unhelpful</span>
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">
                Observed Execution Price (Optional)
              </label>
              <input
                type="number"
                step="0.05"
                placeholder="e.g. 25100.50"
                value={feedbackPrice}
                onChange={(e) => setFeedbackPrice(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-300 block mb-1">
                Trader Comments (Optional)
              </label>
              <textarea
                rows={2}
                placeholder="Market volatility notes, slippage, sentiment context…"
                value={feedbackComment}
                onChange={(e) => setFeedbackComment(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setActiveFeedbackItem(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveFeedback}
                disabled={savingFeedback}
                className="px-4 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-md glow-brand transition disabled:opacity-50"
              >
                {savingFeedback ? 'Saving…' : 'Save to SQLite'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inspect Item Modal */}
      {inspectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 max-w-lg w-full shadow-2xl space-y-4 font-mono text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 font-sans">
              <h3 className="text-sm font-semibold text-white">Prediction Record Audit</h3>
              <button onClick={() => setInspectedItem(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="space-y-2 text-slate-300 bg-slate-950 p-4 rounded-lg border border-slate-800">
              <p><span className="text-slate-400">ID:</span> {inspectedItem.prediction_id}</p>
              <p><span className="text-slate-400">Model:</span> {inspectedItem.model_id}</p>
              <p><span className="text-slate-400">Status:</span> {inspectedItem.status}</p>
              <p><span className="text-slate-400">Symbol:</span> {inspectedItem.symbol} @ {inspectedItem.interval}</p>
              <p><span className="text-slate-400">Window:</span> {inspectedItem.input_window_minutes}m (Start: {inspectedItem.input_start})</p>
              <p><span className="text-slate-400">Horizon:</span> {inspectedItem.prediction_horizon_minutes}m</p>
              <p><span className="text-slate-400">Prediction Time:</span> {inspectedItem.prediction_time}</p>
              <p><span className="text-slate-400">Target Time:</span> {inspectedItem.target_time}</p>
              <p><span className="text-slate-400">Predicted Price:</span> ₹{inspectedItem.predicted_price.toFixed(2)}</p>
              <p><span className="text-slate-400">Actual Price:</span> {inspectedItem.actual_price != null ? `₹${inspectedItem.actual_price.toFixed(2)}` : 'Pending'}</p>
              {inspectedItem.notes_json && (
                <p><span className="text-slate-400">Notes:</span> {inspectedItem.notes_json}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
