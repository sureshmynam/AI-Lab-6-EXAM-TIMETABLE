import {useEffect, useState} from 'react';
import {CheckCircle2, Download, RotateCcw, Save, Server} from 'lucide-react';
import {ConfirmDialog} from '../components/ConfirmDialog';
import {useAppData} from '../hooks/useAppData';
import {api} from '../services/api';

export function SettingsPage() {
  const {config, subjects, rooms, timetable, updateConfig, resetAllDefaults} = useAppData();
  const [useMRV, setUseMRV] = useState(true);
  const [useFC, setUseFC] = useState(true);
  const [speedMs, setSpeedMs] = useState(450);
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [healthInfo, setHealthInfo] = useState<{
    status: string;
    engine: string;
    pythonVersion?: string;
    storage: string;
  } | null>(null);

  useEffect(() => {
    if (config?.heuristics) {
      setUseMRV(config.heuristics.useMRV);
      setUseFC(config.heuristics.useForwardChecking);
      setSpeedMs(config.heuristics.executionSpeedMs);
    }
  }, [config]);

  useEffect(() => {
    api.health().then(setHealthInfo).catch(() => setHealthInfo(null));
  }, []);

  const handleSaveHeuristics = async () => {
    setSaving(true);
    await updateConfig({
      heuristics: {
        useMRV,
        useForwardChecking: useFC,
        executionSpeedMs: speedMs,
      },
    });
    setSaving(false);
  };

  const handleExportSnapshot = () => {
    const payload = {
      config,
      subjects,
      rooms,
      timetable,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'examcsp-snapshot.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">
          Tune CSP search heuristics, inspect backend solver health, and manage JSON persistence.
        </p>
      </div>

      {/* Algorithm Heuristics */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">CSP Solver Heuristics</h2>
            <p className="text-xs text-slate-500">
              Toggle Minimum Remaining Values (MRV) and Forward Checking pruning behavior.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSaveHeuristics}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Heuristic Settings'}</span>
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-slate-200 p-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Minimum Remaining Values (MRV) Heuristic
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Selects the unassigned subject with the fewest legal remaining domain assignments
                first to detect dead ends early.
              </p>
            </div>
            <input
              type="checkbox"
              checked={useMRV}
              onChange={() => setUseMRV(!useMRV)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
            />
          </label>

          <label className="flex cursor-pointer items-start justify-between gap-4 rounded-lg border border-slate-200 p-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">Forward Checking</p>
              <p className="mt-1 text-xs text-slate-500">
                Prunes conflicting room and student-group slots from remaining variables after every
                assignment and backtracks immediately on domain wipeout.
              </p>
            </div>
            <input
              type="checkbox"
              checked={useFC}
              onChange={() => setUseFC(!useFC)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600"
            />
          </label>

          <div className="rounded-lg border border-slate-200 p-4">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Default Visualizer Step Speed</span>
              <span className="font-mono tabular-nums">{speedMs} ms</span>
            </div>
            <input
              type="range"
              min={100}
              max={1500}
              step={50}
              value={speedMs}
              onChange={(e) => setSpeedMs(Number(e.target.value))}
              className="mt-2 w-full accent-blue-600"
            />
          </div>
        </div>
      </div>

      {/* Backend Health & Data Management */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-slate-500" />
            <h2 className="text-base font-semibold text-slate-900">Backend Runtime</h2>
          </div>
          {healthInfo ? (
            <div className="mt-4 space-y-2 text-xs text-slate-600">
              <div className="flex items-center gap-2 font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                <span>Connected to CSP Solver API</span>
              </div>
              <p>Engine: {healthInfo.engine}</p>
              {healthInfo.pythonVersion && <p>Runtime: {healthInfo.pythonVersion}</p>}
              <p>Persistence: {healthInfo.storage} file storage (`backend/data/*.json`)</p>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">Checking backend health...</p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Data Management</h2>
          <p className="mt-1 text-xs text-slate-500">
            Export the full configuration and schedule as JSON, or reset all records to the default
            6 subjects and 3 rooms.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExportSnapshot}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export JSON Snapshot</span>
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 hover:bg-red-100 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset All Data to Defaults</span>
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset All Data to Defaults"
        description="This will restore the default 6 subjects (AI, ML, DBMS, CN, Python, Data Science), 3 rooms (Room A/B/C), and Monday–Wednesday configuration, clearing the current timetable."
        confirmLabel="Restore Defaults"
        onCancel={() => setConfirmReset(false)}
        onConfirm={async () => {
          await resetAllDefaults();
          setConfirmReset(false);
        }}
      />
    </div>
  );
}
