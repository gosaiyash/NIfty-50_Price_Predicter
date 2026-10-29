import React, { useState, useEffect } from 'react';
import {
  Database,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Search,
  Eye,
  FileCode,
} from 'lucide-react';
import { api } from '../api/client';
import { DatasetFileInfo, DatasetInspectResult } from '../types';

export const DataManagerPage: React.FC = () => {
  const [files, setFiles] = useState<DatasetFileInfo[]>([]);
  const [inspectData, setInspectData] = useState<DatasetInspectResult | null>(null);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadFiles = async () => {
    try {
      const list = await api.listDatasetFiles();
      setFiles(list || []);
      if (list && list.length > 0 && !selectedPath) {
        setSelectedPath(list[0].filepath);
        inspectFile(list[0].filepath);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to list dataset files');
    }
  };

  useEffect(() => {
    loadFiles();
  }, []);

  const inspectFile = async (filepath: string) => {
    setLoading(true);
    setError(null);
    try {
      setSelectedPath(filepath);
      const res = await api.inspectDatasetFile(filepath);
      setInspectData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to inspect dataset');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await api.uploadDatasetFile(file);
      setSuccessMsg(`Successfully uploaded ${res.filename}`);
      await loadFiles();
      inspectFile(res.filepath);
    } catch (err: any) {
      setError(err.message || 'File upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleGenerateSample = async () => {
    setGenerating(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await api.generateSampleDataset(500);
      setSuccessMsg(`Generated realistic test dataset: ${res.filename} with 500 candles & all 29 features`);
      await loadFiles();
      inspectFile(res.filepath);
    } catch (err: any) {
      setError(err.message || 'Failed to generate sample dataset');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Actions */}
      <div className="flex flex-wrap items-center justify-between p-5 rounded-xl glass-panel border border-slate-800 gap-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-brand-400" />
            Dataset Management & Feature Validation
          </h2>
          <p className="text-xs text-slate-400">
            Upload custom CSV files or inspect technical indicator contracts for training and prediction
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Upload Button */}
          <label className={`flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition ${uploading ? 'opacity-60 cursor-wait' : 'cursor-pointer'}`}>
            {uploading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 text-brand-400" />}
            <span>{uploading ? 'Uploading…' : 'Upload CSV'}</span>
            <input
              type="file"
              accept=".csv"
              onChange={handleFileUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>

          {/* Generate Sample Dataset Button */}
          <button
            onClick={handleGenerateSample}
            disabled={generating}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-xs font-semibold shadow-md glow-brand transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${generating ? 'animate-spin' : ''}`} />
            <span>{generating ? 'Generating…' : 'Generate Test CSV'}</span>
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-800/60 text-emerald-300 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-800/60 text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Available Datasets Table */}
      <div className="glass-panel rounded-xl p-5 border border-slate-800">
        <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
          Available CSV Datasets ({files.length})
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-slate-900/90 text-slate-400 uppercase tracking-wider text-[11px] border-b border-slate-800">
              <tr>
                <th className="py-2.5 px-3">Filename</th>
                <th className="py-2.5 px-3">Size</th>
                <th className="py-2.5 px-3">Last Modified</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {files.map((f) => {
                const isSelected = selectedPath === f.filepath;
                return (
                  <tr
                    key={f.filepath}
                    className={`hover:bg-slate-800/40 transition cursor-pointer ${
                      isSelected ? 'bg-brand-950/30 text-white' : ''
                    }`}
                    onClick={() => inspectFile(f.filepath)}
                  >
                    <td className="py-2.5 px-3 font-semibold flex items-center gap-2">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-brand-400 flex-shrink-0" />
                      <span>{f.filename}</span>
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">{Math.round(f.size_bytes / 1024)} KB</td>
                    <td className="py-2.5 px-3 text-slate-400">{f.modified_time}</td>
                    <td className="py-2.5 px-3">
                      {f.is_sample ? (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800/40 font-mono">
                          BENCHMARK SAMPLE
                        </span>
                      ) : (
                        <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-mono">
                          CUSTOM
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          inspectFile(f.filepath);
                        }}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-sans transition"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dataset Inspection Results */}
      {inspectData && (
        <div className="glass-panel rounded-xl p-5 border border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between pb-3 border-b border-slate-800 gap-2">
            <div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Eye className="w-4 h-4 text-cyan-400" />
                Dataset Structure Analysis: {inspectData.filename}
              </h3>
              <p className="text-xs text-slate-400 font-mono truncate max-w-2xl">{inspectData.filepath}</p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-200">
                {inspectData.rows.toLocaleString()} Rows
              </span>
              <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-200">
                {inspectData.columns.length} Columns
              </span>
            </div>
          </div>

          {/* Target Columns Readiness Indicator */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div
              className={`p-3 rounded-lg border flex items-center gap-3 ${
                inspectData.has_close
                  ? 'bg-emerald-950/40 border-emerald-800/50 text-emerald-300'
                  : 'bg-rose-950/40 border-rose-800/50 text-rose-300'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold">Close Price Column</p>
                <p className="text-[11px] opacity-80">
                  {inspectData.has_close ? 'Available (Close / close)' : 'Missing Close column'}
                </p>
              </div>
            </div>

            <div
              className={`p-3 rounded-lg border flex items-center gap-3 ${
                inspectData.has_target_future_close
                  ? 'bg-emerald-950/40 border-emerald-800/50 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold">Regression Target</p>
                <p className="text-[11px] opacity-80">
                  {inspectData.has_target_future_close
                    ? 'target_future_close ready'
                    : 'Matched from future rows if missing'}
                </p>
              </div>
            </div>

            <div
              className={`p-3 rounded-lg border flex items-center gap-3 ${
                inspectData.has_target_direction
                  ? 'bg-emerald-950/40 border-emerald-800/50 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
            >
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              <div>
                <p className="text-xs font-semibold">Classification Target</p>
                <p className="text-[11px] opacity-80">
                  {inspectData.has_target_direction ? 'target_direction (0/1) ready' : 'Missing classification target'}
                </p>
              </div>
            </div>
          </div>

          {/* Sample Preview Table */}
          {inspectData.sample_preview && inspectData.sample_preview.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-300 mb-2">First 10 Data Rows Preview</h4>
              <div className="overflow-x-auto max-h-72 overflow-y-auto rounded-lg border border-slate-800">
                <table className="w-full text-left text-[11px] font-mono">
                  <thead className="bg-slate-900 text-slate-400 uppercase tracking-wider sticky top-0 border-b border-slate-800">
                    <tr>
                      {inspectData.columns.slice(0, 10).map((col) => (
                        <th key={col} className="py-2 px-3 whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300 bg-slate-950/40">
                    {inspectData.sample_preview.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-800/40">
                        {inspectData.columns.slice(0, 10).map((col) => {
                          const val = row[col];
                          return (
                            <td key={col} className="py-1.5 px-3 whitespace-nowrap text-slate-400">
                              {typeof val === 'number' ? val.toFixed(4) : String(val ?? '—')}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
