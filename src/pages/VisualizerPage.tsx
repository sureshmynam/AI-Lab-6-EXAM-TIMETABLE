import {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  StepForward,
} from 'lucide-react';
import {SearchTreeCanvas} from '../components/SearchTreeCanvas';
import {useAppData} from '../hooks/useAppData';
import {api} from '../services/api';
import type {SolverEvent, SolverEventType} from '../types';

const EVENT_LABELS: Record<
  SolverEventType,
  {label: string; color: string}
> = {
  MRV_SELECT: {label: 'MRV Select', color: 'text-indigo-700 bg-indigo-50 border-indigo-200'},
  ASSIGN: {label: 'Assign', color: 'text-blue-700 bg-blue-50 border-blue-200'},
  REJECT: {label: 'Reject', color: 'text-red-700 bg-red-50 border-red-200'},
  FORWARD_CHECK: {
    label: 'Forward Check',
    color: 'text-teal-700 bg-teal-50 border-teal-200',
  },
  BACKTRACK: {label: 'Backtrack', color: 'text-amber-800 bg-amber-50 border-amber-200'},
  SOLUTION_FOUND: {
    label: 'Solution Found',
    color: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  },
};

export function VisualizerPage() {
  const {config, subjects, solverState, setSolverState, notify} = useAppData();

  const [isPlaying, setIsPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [speedMs, setSpeedMs] = useState<number>(
    config?.heuristics?.executionSpeedMs ?? 450,
  );

  useEffect(() => {
    if (config?.heuristics?.executionSpeedMs) {
      setSpeedMs(config.heuristics.executionSpeedMs);
    }
  }, [config]);

  const currentStep = solverState?.currentStep ?? 0;
  const totalSteps = solverState?.totalSteps ?? 0;
  const events = solverState?.events ?? [];
  const treeNodes = solverState?.treeNodes ?? [];
  const visibleEvents = useMemo(() => events.slice(0, currentStep), [events, currentStep]);
  const currentEvent: SolverEvent | null =
    visibleEvents.length > 0 ? visibleEvents[visibleEvents.length - 1] : null;

  const activeSubjects = useMemo(() => subjects.filter((s) => s.enabled), [subjects]);

  const handleStart = async () => {
    setBusy(true);
    setIsPlaying(false);
    try {
      const res = await api.solverStart();
      setSolverState(res.solverState);
      setIsPlaying(true);
    } catch (err) {
      notify('error', 'Failed to start solver', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleNextStep = useCallback(async () => {
    try {
      const res = await api.solverStep();
      setSolverState(res.solverState);
      if (res.completed) {
        setIsPlaying(false);
      }
      return res.completed;
    } catch (err) {
      setIsPlaying(false);
      notify('error', 'Step failed', err instanceof Error ? err.message : undefined);
      return true;
    }
  }, [setSolverState, notify]);

  const handleReset = async () => {
    setIsPlaying(false);
    setBusy(true);
    try {
      const res = await api.solverReset();
      setSolverState(res.solverState);
    } catch (err) {
      notify('error', 'Reset failed', err instanceof Error ? err.message : undefined);
    } finally {
      setBusy(false);
    }
  };

  const handleJumpToEnd = async () => {
    setIsPlaying(false);
    if (!solverState?.initialized) {
      const res = await api.solverStart();
      setSolverState({
        ...res.solverState,
        currentStep: res.solverState.totalSteps,
      });
      return;
    }
    setSolverState((prev) =>
      prev ? {...prev, currentStep: prev.totalSteps} : prev,
    );
  };

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setTimeout(async () => {
      const done = await handleNextStep();
      if (done) {
        setIsPlaying(false);
      }
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, currentStep, speedMs, handleNextStep]);

  const completed = Boolean(solverState?.initialized && currentStep >= totalSteps);

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            CSP Algorithm Visualization
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Step through real Python Backtracking, MRV selection, Forward Checking, and Search Tree
            branching.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!solverState?.initialized ? (
            <button
              type="button"
              onClick={handleStart}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Start</span>
            </button>
          ) : isPlaying ? (
            <button
              type="button"
              onClick={() => setIsPlaying(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-medium text-white hover:bg-amber-700 whitespace-nowrap"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Pause</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (completed) {
                  handleStart();
                } else {
                  setIsPlaying(true);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{completed ? 'Restart' : 'Resume'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleNextStep()}
            disabled={busy || isPlaying || completed}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
          >
            <StepForward className="h-3.5 w-3.5" />
            <span>Next Step</span>
          </button>

          <button
            type="button"
            onClick={handleJumpToEnd}
            disabled={busy || completed}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
          >
            <SkipForward className="h-3.5 w-3.5" />
            <span>Complete</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Speed Control & Step Progress Bar */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 md:grid-cols-3 md:items-center">
        <div className="flex items-center gap-4">
          <div>
            <p className="text-xs text-slate-500">Execution Step</p>
            <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {currentStep} / {totalSteps}
            </p>
          </div>
          <div className="h-8 w-px bg-slate-200" />
          <div>
            <p className="text-xs text-slate-500">Recursion Depth</p>
            <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {currentEvent?.depth ?? 0}
            </p>
          </div>
        </div>

        <div className="md:px-4">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span>Execution Speed</span>
            <span className="font-mono tabular-nums">{speedMs} ms / step</span>
          </div>
          <input
            type="range"
            min={100}
            max={1500}
            step={50}
            value={speedMs}
            onChange={(e) => setSpeedMs(Number(e.target.value))}
            className="mt-1.5 w-full accent-blue-600"
            aria-label="Execution speed"
          />
        </div>

        <div className="text-xs text-slate-600 md:text-right">
          {currentEvent ? (
            <div>
              <span className="font-semibold text-slate-900">
                {EVENT_LABELS[currentEvent.type].label}:
              </span>{' '}
              <span>{currentEvent.subject}</span>
              <p className="mt-0.5 truncate text-slate-500">{currentEvent.explanation}</p>
            </div>
          ) : (
            <span>Ready to trace CSP solver execution.</span>
          )}
        </div>
      </div>

      {solverState?.initialized && !solverState.solved && completed && solverState.failureReason && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="font-semibold">Search Terminated Without Solution</p>
            <p className="mt-0.5 text-xs text-red-800">{solverState.failureReason}</p>
          </div>
        </div>
      )}

      {/* Search Tree Visualization */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-3">
          <h2 className="text-base font-semibold text-slate-900">Search Tree Visualization</h2>
          <p className="text-xs text-slate-500">
            Click any node in the tree to inspect candidate assignments, constraint rejections, or
            backtracking reasons.
          </p>
        </div>
        <SearchTreeCanvas
          treeNodes={treeNodes}
          events={events}
          currentStep={currentStep}
        />
      </div>

      {/* Bottom Split: Domain Sizes + Execution Event Trace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Live Subject Domains */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Remaining Legal Domains</h2>
          <p className="mt-1 text-xs text-slate-500">
            Dynamic domain counts updated by Forward Checking and Backtracking.
          </p>
          <div className="mt-4 space-y-2.5">
            {activeSubjects.map((sub) => {
              const remaining = currentEvent?.domainSizes?.[sub.name];
              return (
                <div
                  key={sub.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-medium text-slate-900">{sub.name}</p>
                    <p className="text-slate-500">
                      {sub.group} · {sub.students} students
                    </p>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-sm font-semibold tabular-nums ${
                      remaining === 0
                        ? 'text-red-600'
                        : remaining === 1
                          ? 'text-emerald-600'
                          : 'text-slate-800'
                    }`}
                  >
                    {remaining !== undefined ? remaining : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Trace Log */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Execution Trace Events</h2>
              <p className="text-xs text-slate-500">
                Actual chronological trace generated by the Python CSP solver.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {visibleEvents.length} event(s)
            </span>
          </div>

          {visibleEvents.length === 0 ? (
            <div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500">
              Press Start or Next Step to inspect solver events.
            </div>
          ) : (
            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
              {[...visibleEvents].reverse().map((ev) => {
                const meta = EVENT_LABELS[ev.type];
                return (
                  <div
                    key={ev.step}
                    className="flex flex-col gap-1.5 px-4 py-3 text-xs hover:bg-slate-50/70"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-500 tabular-nums">
                          #{ev.step}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 text-[11px] font-medium ${meta.color}`}
                        >
                          {meta.label}
                        </span>
                        <span className="font-semibold text-slate-900">{ev.subject}</span>
                      </div>
                      <span className="font-mono text-slate-500 tabular-nums">
                        Depth {ev.depth}
                        {ev.day !== '-' ? ` · ${ev.day} · ${ev.slot} · ${ev.room}` : ''}
                      </span>
                    </div>
                    <p className="text-slate-600 leading-relaxed">{ev.explanation}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
