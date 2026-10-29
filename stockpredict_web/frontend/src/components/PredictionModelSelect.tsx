import React from 'react';

interface ModelOption {
  model_id: string;
  model_name?: string;
  name?: string;
}

export const togglePredictionModel = (selected: string[], id: string): string[] => {
  if (selected.includes(id)) return selected.filter((value) => value !== id);
  if (id === 'all_models_ensemble') return [id];
  return [...selected.filter((value) => value !== 'all_models_ensemble'), id];
};

export const PredictionModelSelect: React.FC<{
  models: ModelOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}> = ({ models, selected, onChange, disabled }) => {
  const individual = models.filter((model) => model.model_id !== 'all_models_ensemble');
  const combined = models.find((model) => model.model_id === 'all_models_ensemble');
  const toggle = (id: string) => onChange(togglePredictionModel(selected, id));
  return (
    <fieldset disabled={disabled} className="rounded-lg border border-slate-200 p-4 dark:border-slate-800 disabled:opacity-60">
      <legend className="px-1 text-sm font-medium text-slate-800 dark:text-slate-100">Models to run</legend>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">Choose one or more models. Each selected model gets its own result.</p>
        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-500 dark:text-slate-400">{selected.length} selected</span>
          <button type="button" onClick={() => onChange(individual.map((model) => model.model_id))} className="font-medium text-brand-700 hover:underline dark:text-brand-300">Select all individual models</button>
          <button type="button" onClick={() => onChange([])} className="text-slate-600 hover:underline dark:text-slate-300">Clear</button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
        {individual.map((model) => (
          <label key={model.model_id} className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2.5 text-sm text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/50">
            <input type="checkbox" checked={selected.includes(model.model_id)} onChange={() => toggle(model.model_id)} className="h-4 w-4 shrink-0 accent-teal-600" />
            {model.model_name || model.name || model.model_id}
          </label>
        ))}
      </div>
      {combined && (
        <label className="mt-3 flex cursor-pointer items-start gap-3 border-t border-slate-200 px-2 pt-3 dark:border-slate-800">
          <input type="checkbox" checked={selected.includes(combined.model_id)} onChange={() => toggle(combined.model_id)} className="mt-0.5 h-4 w-4 shrink-0 accent-teal-600" />
          <span className="text-sm text-slate-800 dark:text-slate-200">Combined model<span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">Runs all models together as one prediction. Replaces individual selections.</span></span>
        </label>
      )}
      {!models.length && <p className="py-2 text-xs text-slate-500">No models available.</p>}
    </fieldset>
  );
};
