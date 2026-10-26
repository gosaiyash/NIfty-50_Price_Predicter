import React, { useState, useEffect } from 'react';
import {
  Settings,
  Save,
  CheckCircle2,
  AlertCircle,
  Database,
  Cpu,
  Server,
  ToggleLeft,
  ToggleRight,
  Info,
  Trash2,
} from 'lucide-react';
import { api } from '../api/client';
import { SettingsData } from '../types';

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [feedbackEnabled, setFeedbackEnabled] = useState(false);
  const [defaultSymbol, setDefaultSymbol] = useState('NIFTY50');
  const [defaultInterval, setDefaultInterval] = useState('1m');
  const [defaultWindow, setDefaultWindow] = useState(30);
  const [defaultHorizon, setDefaultHorizon] = useState(5);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [showConfirmClear, setShowConfirmClear] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getSettings();
      setSettings(data);
      setFeedbackEnabled(data.trading_feedback_enabled);
      setDefaultSymbol(data.default_symbol);
      setDefaultInterval(data.default_interval);
      setDefaultWindow(data.default_input_window_minutes);
      setDefaultHorizon(data.default_prediction_horizon_minutes);
    } catch (err: any) {
      setError(err.message || 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await api.updateSettings({
        trading_feedback_enabled: feedbackEnabled,
        default_symbol: defaultSymbol,
        default_interval: defaultInterval,
        default_input_window_minutes: defaultWindow,
        default_prediction_horizon_minutes: defaultHorizon,
      });
      setSettings(updated);
      setSuccess('Settings updated and stored in SQLite.');
    } catch (err: any) {
      setError(err.message || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleClearHistory = async () => {
    setClearing(true);
    setError(null);
    setSuccess(null);
    try {
      const res = await api.clearHistory();
      setSuccess(res.message || 'All prediction history successfully cleared.');
      setShowConfirmClear(false);
      await loadSettings();
    } catch (err: any) {
      setError(err.message || 'Failed to clear prediction history');
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="p-5 rounded-xl glass-panel border border-slate-800">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Settings className="w-5 h-5 text-brand-400" />
          Application Preferences & System Diagnostics
        </h2>
        <p className="text-xs text-slate-400">
          Preferences backed directly by the local SQLite service repository layer
        </p>
      </div>

      {success && (
        <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-800/60 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Settings Form */}
      <form onSubmit={handleSave} className="glass-panel rounded-xl p-5 border border-slate-800 space-y-5">
        <h3 className="text-sm font-semibold text-white pb-3 border-b border-slate-800">
          Inference & Feedback Defaults
        </h3>

        {/* Feedback Toggle */}
        <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
          <div>
            <span className="text-xs font-semibold text-white block">Trading Feedback Loop</span>
            <span className="text-[11px] text-slate-400">
              Enable manual audit feedback on live predictions (OFF by default)
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFeedbackEnabled(!feedbackEnabled)}
            className="text-brand-400 hover:text-brand-300 transition"
          >
            {feedbackEnabled ? (
              <ToggleRight className="w-8 h-8 text-emerald-400" />
            ) : (
              <ToggleLeft className="w-8 h-8 text-slate-600" />
            )}
          </button>
        </div>

        {/* Input Parameters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-medium text-slate-400 block mb-1.5">Default Symbol</label>
            <input
              type="text"
              value={defaultSymbol}
              onChange={(e) => setDefaultSymbol(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500 font-mono"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-400 block mb-1.5">Default Interval</label>
            <select
              value={defaultInterval}
              onChange={(e) => setDefaultInterval(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500 font-mono"
            >
              <option value="1m">1 minute (1m)</option>
              <option value="5m">5 minutes (5m)</option>
              <option value="15m">15 minutes (15m)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-400 block mb-1.5">
              Default Input Window (minutes)
            </label>
            <input
              type="number"
              value={defaultWindow}
              onChange={(e) => setDefaultWindow(parseInt(e.target.value) || 30)}
              min={1}
              max={240}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500 font-mono"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-slate-400 block mb-1.5">
              Default Prediction Horizon (minutes)
            </label>
            <input
              type="number"
              value={defaultHorizon}
              onChange={(e) => setDefaultHorizon(parseInt(e.target.value) || 5)}
              min={1}
              max={120}
              className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-500 font-mono"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-md glow-brand transition disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving…' : 'Save Preferences'}</span>
          </button>
        </div>
      </form>

      {/* Storage and System Diagnostic Card */}
      {settings && (
        <div className="glass-panel rounded-xl p-5 border border-slate-800 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Server className="w-4 h-4 text-emerald-400" />
            Storage & Environment Telemetry
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
              <span className="text-slate-400 block mb-1">SQLite Database Path</span>
              <span className="text-white break-all text-[11px]">{settings.database_path}</span>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
              <span className="text-slate-400 block mb-1">Database File Size</span>
              <span className="text-emerald-400 font-semibold">
                {(settings.database_size_bytes / 1024).toFixed(1)} KB ({settings.total_predictions} predictions recorded)
              </span>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
              <span className="text-slate-400 block mb-1">Model Artifacts Directory</span>
              <span className="text-white break-all text-[11px]">{settings.models_directory}</span>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800">
              <span className="text-slate-400 block mb-1">Trained Models Registered</span>
              <span className="text-cyan-400 font-semibold">{settings.total_models} Models in Registry</span>
            </div>
          </div>
        </div>
      )}

      {/* Database History Maintenance */}
      {settings && (
        <div className="glass-panel rounded-xl p-5 border border-slate-800 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-800 gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-400" />
                Database History Maintenance
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Permanently purge all recorded prediction history and user feedback from the SQLite database
              </p>
            </div>
            <span className="text-xs font-mono px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300 w-fit">
              {settings.total_predictions} records stored
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-rose-950/20 border border-rose-900/40">
            <div>
              <span className="text-xs font-semibold text-rose-300 block">Clear Predicted History Ledger</span>
              <span className="text-[11px] text-slate-400 block mt-0.5">
                Resets the predictions table, deletes associated evaluation data and refreshes all metrics.
              </span>
            </div>

            {showConfirmClear ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={clearing}
                  onClick={handleClearHistory}
                  className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-md transition disabled:opacity-50"
                >
                  {clearing ? 'Clearing…' : 'Yes, Confirm Clear'}
                </button>
                <button
                  type="button"
                  disabled={clearing}
                  onClick={() => setShowConfirmClear(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium border border-slate-700 transition"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowConfirmClear(true)}
                disabled={clearing}
                className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-semibold shadow-md transition disabled:opacity-50 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
