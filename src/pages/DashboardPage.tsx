import {useMemo} from 'react';
import {Link} from 'react-router-dom';
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Cell,
} from 'recharts';
import {ArrowRight, CalendarDays, CheckCircle2, AlertCircle, Play} from 'lucide-react';
import {useAppData} from '../hooks/useAppData';

export function DashboardPage() {
  const {
    config,
    subjects,
    rooms,
    timetable,
    solverState,
    loading,
    generating,
    generateTimetable,
  } = useAppData();

  const activeSubjects = useMemo(() => subjects.filter((s) => s.enabled), [subjects]);
  const activeRooms = useMemo(() => rooms.filter((r) => r.enabled), [rooms]);
  const uniqueGroups = useMemo(
    () => Array.from(new Set(activeSubjects.map((s) => s.group))),
    [activeSubjects],
  );

  const scheduledExams = timetable?.solved ? timetable.schedule.length : 0;
  const violationCount = timetable?.validation?.violations?.length ?? 0;
  const execTime = solverState?.stats?.executionTimeMs ?? 0;

  const roomUtilizationData = useMemo(() => {
    const daysCount = config?.selectedDays?.length || 0;
    const slotsCount = config?.timeSlots?.filter((s) => s.enabled).length || 0;
    const maxSlotsPerRoom = Math.max(1, daysCount * slotsCount);

    return activeRooms.map((room) => {
      const assigned = (timetable?.schedule || []).filter((e) => e.roomId === room.id);
      const slotPct = Math.round((assigned.length / maxSlotsPerRoom) * 100);
      const avgSeatPct =
        assigned.length > 0
          ? Math.round(
              (assigned.reduce((acc, e) => acc + e.students / room.capacity, 0) /
                assigned.length) *
                100,
            )
          : 0;
      return {
        name: room.name,
        assigned: assigned.length,
        slotUtilization: slotPct,
        seatUtilization: avgSeatPct,
        capacity: room.capacity,
      };
    });
  }, [activeRooms, timetable, config]);

  const groupDistributionData = useMemo(() => {
    const map = new Map<string, {group: string; subjects: number; students: number}>();
    for (const s of activeSubjects) {
      const prev = map.get(s.group) || {group: s.group, subjects: 0, students: 0};
      prev.subjects += 1;
      prev.students += s.students;
      map.set(s.group, prev);
    }
    return Array.from(map.values());
  }, [activeSubjects]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({length: 6}).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Examination Scheduling Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time CSP state across {activeSubjects.length} active subjects, {activeRooms.length}{' '}
            rooms, and {config?.selectedDays.length ?? 0} examination days.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            to="/setup"
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            Configure Constraints
          </Link>
          <button
            type="button"
            onClick={() => generateTimetable()}
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap"
          >
            <Play className="h-4 w-4" />
            <span>{generating ? 'Running Solver...' : 'Run CSP Solver'}</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total Active Subjects</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {activeSubjects.length}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {subjects.length} configured
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Student Groups</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {uniqueGroups.length}
            </span>
            <span className="truncate max-w-[180px] text-xs text-slate-500">
              {uniqueGroups.join(' · ') || 'None'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Enabled Examination Rooms</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {activeRooms.length}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {activeRooms.reduce((sum, r) => sum + r.capacity, 0)} total seats
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Scheduled Examinations</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {scheduledExams}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">
              {timetable?.solved ? 'Complete timetable' : 'Not yet generated'}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Constraint Violations</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span
              className={`font-mono text-3xl font-semibold tabular-nums ${
                violationCount === 0 && timetable?.solved
                  ? 'text-emerald-600'
                  : violationCount > 0
                    ? 'text-red-600'
                    : 'text-slate-900'
              }`}
            >
              {violationCount}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-slate-600">
              {timetable?.solved && violationCount === 0 ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  All constraints verified
                </>
              ) : solverState?.failureReason ? (
                <>
                  <AlertCircle className="h-3.5 w-3.5 text-red-600" />
                  Unsatisfiable state
                </>
              ) : (
                'Pending solver run'
              )}
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Last Algorithm Execution Time</p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {execTime.toFixed(2)} <span className="text-base font-normal text-slate-500">ms</span>
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {solverState?.stats?.totalSearchNodes ?? 0} nodes
            </span>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Room Utilization</h2>
              <p className="text-xs text-slate-500">
                Time-slot occupancy and seat utilization across enabled rooms
              </p>
            </div>
            <Link to="/rooms" className="text-xs font-medium text-blue-600 hover:underline">
              Manage Rooms
            </Link>
          </div>
          <div className="h-64 w-full">
            {roomUtilizationData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No enabled rooms available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={roomUtilizationData} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{fontSize: 12, fill: '#475569'}} />
                  <YAxis tick={{fontSize: 12, fill: '#475569'}} unit="%" domain={[0, 100]} />
                  <Tooltip
                    formatter={(val, name) => [
                      `${val ?? 0}%`,
                      name === 'slotUtilization' ? 'Slot Occupancy' : 'Avg Seat Fill',
                    ]}
                  />
                  <Bar dataKey="slotUtilization" name="Slot Occupancy" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="seatUtilization" name="Avg Seat Fill" fill="#0f172a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Subject Distribution</h2>
              <p className="text-xs text-slate-500">
                Number of active examination subjects and total students per cohort
              </p>
            </div>
            <Link to="/subjects" className="text-xs font-medium text-blue-600 hover:underline">
              Edit Subjects
            </Link>
          </div>
          <div className="h-64 w-full">
            {groupDistributionData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-500">
                No active subjects configured.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={groupDistributionData} margin={{top: 8, right: 12, left: -12, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="group" tick={{fontSize: 12, fill: '#475569'}} />
                  <YAxis tick={{fontSize: 12, fill: '#475569'}} allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="subjects" name="Subjects" radius={[4, 4, 0, 0]}>
                    {groupDistributionData.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={['#2563eb', '#0d9488', '#4f46e5', '#d97706'][idx % 4]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Current Generated Timetable Preview */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Generated Timetable Preview</h2>
            <p className="text-xs text-slate-500">
              {timetable?.solved && timetable.generatedAt
                ? `Last generated ${new Date(timetable.generatedAt).toLocaleString()}`
                : 'Run the CSP solver to populate the conflict-free examination schedule.'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/visualizer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900"
            >
              Inspect Search Tree
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              to="/generate"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline"
            >
              Full Schedule View
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {!timetable?.solved || timetable.schedule.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 py-10 px-4 text-center">
            <CalendarDays className="h-8 w-8 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-800">No timetable generated yet</p>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Click Run CSP Solver to compute a valid schedule using Backtracking, Minimum Remaining
              Values, and Forward Checking.
            </p>
            <button
              type="button"
              onClick={() => generateTimetable()}
              disabled={generating}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Generate Timetable Now</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Subject</th>
                  <th className="py-2.5 px-4">Student Group</th>
                  <th className="py-2.5 px-4 text-right">Students</th>
                  <th className="py-2.5 px-4">Day</th>
                  <th className="py-2.5 px-4">Time Slot</th>
                  <th className="py-2.5 pl-4">Room</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {timetable.schedule.map((entry) => (
                  <tr key={entry.subjectId} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{entry.subject}</td>
                    <td className="py-2.5 px-4 text-slate-600">{entry.group}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-700 tabular-nums">
                      {entry.students}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{entry.day}</td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {entry.slot} · <span className="font-mono text-xs">{entry.time}</span>
                    </td>
                    <td className="py-2.5 pl-4 font-medium text-slate-800">
                      {entry.room}{' '}
                      <span className="font-mono text-xs font-normal text-slate-500 tabular-nums">
                        ({entry.roomCapacity})
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
