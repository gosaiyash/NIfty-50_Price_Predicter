import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RotateCw, Save } from 'lucide-react';
import { api } from '../api/client';
import { SettingsData } from '../types';

interface SwitchRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}

const SwitchRow: React.FC<SwitchRowProps> = ({ label, description, checked, onChange }) => (
  <div className="flex items-center justify-between gap-5 rounded-lg border border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-slate-900/60">
    <div>
      <h4 className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</h4>
      <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">{description}</p>
    </div>
    <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={onChange}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 ${checked ? 'bg-brand-600' : 'bg-slate-300 dark:bg-slate-700'}`}>
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
    </button>
  </div>
);

const Field: React.FC<React.PropsWithChildren<{ label: string; description?: string }>> = ({ label, description, children }) => (
  <div>
    <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">{label}</label>
    {children}
    {description && <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{description}</p>}
  </div>
);

const controlClass = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 shadow-sm focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white';

export const SettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [feedbackEnabled, setFeedbackEnabled] = useState(false);
  const [advancedMode, setAdvancedMode] = useState(() => localStorage.getItem('stockpredict_advanced_mode') === 'true');
  const [showModelRegistry, setShowModelRegistry] = useState(false);
  const [showLatestPredictionDetails, setShowLatestPredictionDetails] = useState(false);
  const [defaultSymbol, setDefaultSymbol] = useState('NIFTY50');
  const [defaultInterval, setDefaultInterval] = useState('1m');
  const [defaultWindow, setDefaultWindow] = useState(30);
  const [defaultHorizon, setDefaultHorizon] = useState(5);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getSettings();
      setSettings(data);
      setFeedbackEnabled(data.trading_feedback_enabled);
      const isAdvanced = data.advanced_mode ?? (localStorage.getItem('stockpredict_advanced_mode') === 'true');
      setAdvancedMode(isAdvanced);
      localStorage.setItem('stockpredict_advanced_mode', isAdvanced ? 'true' : 'false');
      setShowModelRegistry(data.show_model_registry ?? false);
      setShowLatestPredictionDetails(data.show_latest_prediction_details ?? false);
      setDefaultSymbol(data.default_symbol);
      setDefaultInterval(data.default_interval);
      setDefaultWindow(data.default_input_window_minutes);
      setDefaultHorizon(data.default_prediction_horizon_minutes);
    } catch (err: any) {
      setError(err.message || 'Could not load preferences.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadSettings(); }, []);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const updated = await api.updateSettings({
        trading_feedback_enabled: feedbackEnabled,
        advanced_mode: advancedMode,
        show_model_registry: showModelRegistry,
        show_latest_prediction_details: showLatestPredictionDetails,
        default_symbol: defaultSymbol,
        default_interval: defaultInterval,
        default_input_window_minutes: defaultWindow,
        default_prediction_horizon_minutes: defaultHorizon,
      });
      setSettings(updated);
      localStorage.setItem('stockpredict_advanced_mode', advancedMode ? 'true' : 'false');
      setSuccess('Your preferences have been saved.');
    } catch (err: any) {
      setError(err.message || 'Could not save preferences.');
    } finally {
      setSaving(false);
    }
  };

  if (loading && !settings) {
    return <div className="glass-panel rounded-xl border border-slate-200 p-8 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-400"><RotateCw className="mr-2 inline h-4 w-4 animate-spin" />Loading preferences…</div>;
  }

  return (
    <div className="w-full space-y-5">
      <header className="glass-panel rounded-xl border border-slate-200 p-5 dark:border-slate-800">
        <p className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">Workspace</p>
        <h2 className="mt-1 text-xl font-semibold text-slate-900 dark:text-white">Preferences</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Choose how predictions are evaluated and what appears on your overview.</p>
      </header>

      {success && <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"><CheckCircle2 className="h-4 w-4" />{success}</div>}
      {error && <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300"><AlertCircle className="h-4 w-4" />{error}</div>}

      <form onSubmit={handleSave} className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <section className="glass-panel space-y-4 rounded-xl border border-slate-200 p-5 dark:border-slate-800">
          <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Prediction preferences</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Set optional review tools and the default metrics view.</p>
          </div>
          <SwitchRow label="Prediction feedback" description="Allow manual feedback on predictions from History." checked={feedbackEnabled} onChange={() => setFeedbackEnabled((value) => !value)} />
          <SwitchRow label="Advanced evaluation metrics" description="Show technical scores such as MAE, RMSE, R², precision, recall, and F1 on historical tests." checked={advancedMode} onChange={() => setAdvancedMode((value) => !value)} />
        </section>

        <section className="glass-panel space-y-4 rounded-xl border border-slate-200 p-5 dark:border-slate-800">
          <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Overview sections</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Keep the dashboard focused by showing only the details you need.</p>
          </div>
          <SwitchRow label="Model registry" description="Show available models and their live status on Overview." checked={showModelRegistry} onChange={() => setShowModelRegistry((value) => !value)} />
          <SwitchRow label="Latest prediction details" description="Show timing, target price, and evaluation details for the latest prediction." checked={showLatestPredictionDetails} onChange={() => setShowLatestPredictionDetails((value) => !value)} />
        </section>

        <section className="glass-panel space-y-4 rounded-xl border border-slate-200 p-5 dark:border-slate-800 xl:col-span-2">
          <div className="border-b border-slate-200 pb-3 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Default prediction setup</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">These values prefill the prediction form. You can change them before each run.</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Market symbol"><input type="text" value={defaultSymbol} onChange={(e) => setDefaultSymbol(e.target.value)} className={controlClass} /></Field>
            <Field label="Candle interval"><select value={defaultInterval} onChange={(e) => setDefaultInterval(e.target.value)} className={controlClass}><option value="1m">1 minute</option><option value="5m">5 minutes</option><option value="15m">15 minutes</option></select></Field>
            <Field label="Input window" description="How many minutes of recent market data the model uses."><div className="relative"><input type="number" value={defaultWindow} onChange={(e) => setDefaultWindow(parseInt(e.target.value) || 30)} min={1} max={240} className={`${controlClass} pr-16`} /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">minutes</span></div></Field>
            <Field label="Prediction horizon" description="How far ahead the prediction targets."><div className="relative"><input type="number" value={defaultHorizon} onChange={(e) => setDefaultHorizon(parseInt(e.target.value) || 5)} min={1} max={120} className={`${controlClass} pr-16`} /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-500">minutes</span></div></Field>
          </div>
        </section>

        {settings && (
          <details className="glass-panel group rounded-xl border border-slate-200 dark:border-slate-800 xl:col-span-2">
            <summary className="cursor-pointer list-none px-5 py-4 text-sm font-medium text-slate-800 marker:hidden dark:text-slate-200">System information <span className="ml-1 text-xs font-normal text-slate-500">Storage and registered model details</span></summary>
            <div className="grid grid-cols-1 gap-3 border-t border-slate-200 p-5 sm:grid-cols-2 dark:border-slate-800">
              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/60"><p className="text-xs text-slate-500">Data file</p><p className="mt-1 break-all text-xs text-slate-800 dark:text-slate-200">{settings.database_path}</p><p className="mt-2 text-xs text-slate-500">{(settings.database_size_bytes / 1024).toFixed(1)} KB · {settings.total_predictions.toLocaleString()} predictions</p></div>
              <div className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900/60"><p className="text-xs text-slate-500">Model files</p><p className="mt-1 break-all text-xs text-slate-800 dark:text-slate-200">{settings.models_directory}</p><p className="mt-2 text-xs text-slate-500">{settings.total_models} registered models</p></div>
            </div>
          </details>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 xl:col-span-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">Save to apply your preference changes.</p>
          <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-brand-500 disabled:cursor-wait disabled:opacity-60">
            {saving ? <RotateCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{saving ? 'Saving preferences…' : 'Save preferences'}
          </button>
        </div>
      </form>
    </div>
  );
};
