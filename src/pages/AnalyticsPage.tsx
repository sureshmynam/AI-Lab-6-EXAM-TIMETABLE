import {useMemo} from 'react';
import {Link} from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {Play} from 'lucide-react';
import {useAppData} from '../hooks/useAppData';

export function AnalyticsPage() {
  const {solverState, timetable, generating, generateTimetable} = useAppData();

  const stats = solverState?.stats;
  const events = solverState?.events || [];

  const eventBreakdown = useMemo(() => {
    const counts: Record<string, number> = {
      MRV_SELECT: 0,
      ASSIGN: 0,
      REJECT: 0,
      FORWARD_CHECK: 0,
      BACKTRACK: 0,
      SOLUTION_FOUND: 0,
    };
    for (const ev of events) {
      counts[ev.type] = (counts[ev.type] || 0) + 1;
    }
    return [
      {type: 'MRV Select', count: counts.MRV_SELECT},
      {type: 'Assign', count: counts.ASSIGN},
      {type: 'Reject', count: counts.REJECT},
      {type: 'Forward Check', count: counts.FORWARD_CHECK},
      {type: 'Backtrack', count: counts.BACKTRACK},
      {type: 'Solution', count: counts.SOLUTION_FOUND},
    ];
  }, [events]);

  const depthTrajectory = useMemo(() => {
    return events.map((ev) => ({
      step: ev.step,
      depth: ev.depth,
      type: ev.type,
    }));
  }, [events]);

  const capacityFitData = useMemo(() => {
    if (!timetable?.solved) return [];
    return timetable.schedule.map((item) => ({
      subject: item.code || item.subject.split('(')[0].trim(),
      students: item.students,
      capacity: item.roomCapacity,
    }));
  }, [timetable]);

  const statCards = [
    {label: 'Total Search Nodes', value: stats?.totalSearchNodes ?? 0},
    {label: 'Successful Assignments', value: stats?.successfulAssignments ?? 0},
    {label: 'Rejected Candidates', value: stats?.rejectedCandidates ?? 0},
    {label: 'Backtracking Count', value: stats?.backtrackingCount ?? 0},
    {label: 'Constraint Checks', value: stats?.constraintChecks ?? 0},
    {label: 'Forward Checking Ops', value: stats?.forwardCheckingOps ?? 0},
    {label: 'Variables Assigned', value: stats?.variablesAssigned ?? 0},
    {label: 'Remaining Variables', value: stats?.remainingVariables ?? 0},
    {label: 'Max Recursion Depth', value: stats?.maxRecursionDepth ?? 0},
    {
      label: 'Execution Time',
      value: `${(stats?.executionTimeMs ?? 0).toFixed(3)} ms`,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            CSP Statistics & Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real execution metrics measured directly from the Python Backtracking + MRV + Forward
            Checking run.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/visualizer"
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Open Visualizer
          </Link>
          <button
            type="button"
            onClick={() => generateTimetable()}
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{generating ? 'Running...' : 'Run & Refresh Stats'}</span>
          </button>
        </div>
      </div>

      {/* 10 Real Metric Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {statCards.map((card) => (
          <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">{card.label}</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {!solverState?.initialized ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white py-14 text-center">
          <p className="text-sm font-medium text-slate-800">No solver telemetry recorded yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Run the CSP solver to inspect event distributions, recursion depth trajectory, and seat
            fit charts.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Event Breakdown */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">Solver Event Breakdown</h2>
            <p className="text-xs text-slate-500">
              Count of MRV selections, assignments, rejections, forward checks, and backtracks
            </p>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={eventBreakdown} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="type" tick={{fontSize: 11, fill: '#475569'}} />
                  <YAxis tick={{fontSize: 12, fill: '#475569'}} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" name="Events" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recursion Depth Over Steps */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Recursion Depth Across Search Steps
            </h2>
            <p className="text-xs text-slate-500">
              Dips in recursion depth correspond directly to backtracking events
            </p>
            <div className="mt-4 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={depthTrajectory} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="step" tick={{fontSize: 11, fill: '#475569'}} />
                  <YAxis tick={{fontSize: 12, fill: '#475569'}} allowDecimals={false} />
                  <Tooltip />
                  <Area
                    type="stepAfter"
                    dataKey="depth"
                    name="Recursion Depth"
                    stroke="#0f172a"
                    fill="#cbd5e1"
                    fillOpacity={0.45}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Students vs Room Capacity */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2">
            <h2 className="text-base font-semibold text-slate-900">
              Scheduled Students vs Assigned Room Capacity
            </h2>
            <p className="text-xs text-slate-500">
              Verifies Room Capacity constraint satisfaction across every scheduled examination
            </p>
            <div className="mt-4 h-64 w-full">
              {capacityFitData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-500">
                  Generate a valid timetable to inspect room capacity margins.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={capacityFitData} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="subject" tick={{fontSize: 12, fill: '#475569'}} />
                    <YAxis tick={{fontSize: 12, fill: '#475569'}} />
                    <Tooltip />
                    <Bar dataKey="students" name="Students" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="capacity" name="Room Capacity" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
