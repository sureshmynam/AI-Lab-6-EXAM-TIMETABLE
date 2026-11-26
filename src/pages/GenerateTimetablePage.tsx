import {useMemo, useState} from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Download,
  Loader2,
  Play,
  Printer,
  Table as TableIcon,
} from 'lucide-react';
import {useAppData} from '../hooks/useAppData';

type ViewMode = 'weekly' | 'table' | 'daily';

export function GenerateTimetablePage() {
  const {
    config,
    subjects,
    rooms,
    timetable,
    generating,
    generateError,
    generateTimetable,
  } = useAppData();

  const [viewMode, setViewMode] = useState<ViewMode>('weekly');
  const [selectedDay, setSelectedDay] = useState<string>('');

  const enabledDays = config?.selectedDays || [];
  const enabledSlots = useMemo(
    () => (config?.timeSlots || []).filter((s) => s.enabled),
    [config],
  );
  const activeSubjectsCount = subjects.filter((s) => s.enabled).length;
  const activeRoomsCount = rooms.filter((r) => r.enabled).length;

  const activeDailyTab =
    selectedDay && enabledDays.includes(selectedDay)
      ? selectedDay
      : enabledDays[0] || '';

  const schedule = timetable?.solved ? timetable.schedule : [];

  const handleExportCsv = () => {
    if (schedule.length === 0) return;
    const headers = [
      'Subject',
      'Code',
      'Student Group',
      'Students',
      'Duration',
      'Day',
      'Time Slot',
      'Time Window',
      'Room',
      'Room Capacity',
    ];
    const rows = schedule.map((e) => [
      e.subject,
      e.code,
      e.group,
      String(e.students),
      e.duration,
      e.day,
      e.slot,
      e.time,
      e.room,
      String(e.roomCapacity),
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'exam-timetable.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="no-print flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Generate Timetable
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {activeSubjectsCount} subjects · {activeRoomsCount} rooms · {enabledDays.length} days
            × {enabledSlots.length} slots · Max {config?.maxExamsPerGroupPerDay ?? 2}{' '}
            exams/group/day
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={schedule.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Timetable</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={schedule.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => generateTimetable()}
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
          >
            {generating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>{generating ? 'Solving CSP...' : 'Generate Timetable'}</span>
          </button>
        </div>
      </div>

      {/* Unsolvable / Error State */}
      {generateError && (
        <div className="no-print flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="font-semibold">No Valid Timetable Solution Exists</p>
            <p className="mt-1 text-xs leading-relaxed text-red-800">{generateError}</p>
          </div>
        </div>
      )}

      {/* Validated Banner + View Switcher */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2 text-xs">
          {timetable?.solved && timetable.validation.valid ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span className="font-medium text-emerald-800">
                All enabled CSP constraints verified ({schedule.length} examinations scheduled)
              </span>
            </>
          ) : (
            <span className="text-slate-500">
              Click Generate Timetable to run the Python CSP solver against your active settings.
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setViewMode('weekly')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'weekly'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            <span>Weekly Calendar</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'table'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TableIcon className="h-3.5 w-3.5" />
            <span>Table View</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('daily')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'daily'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daily View
          </button>
        </div>
      </div>

      {/* Empty State */}
      {schedule.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-16 px-4 text-center">
          <CalendarDays className="h-10 w-10 text-slate-300" />
          <p className="mt-3 text-base font-semibold text-slate-800">
            No valid schedule currently displayed
          </p>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            {generateError
              ? 'Adjust rooms, days, or constraints in Examination Setup and try again.'
              : 'Run the CSP solver to generate a conflict-free examination timetable.'}
          </p>
          <button
            type="button"
            onClick={() => generateTimetable()}
            disabled={generating}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Generate Timetable</span>
          </button>
        </div>
      ) : (
        <>
          {/* Weekly Calendar View */}
          {viewMode === 'weekly' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="w-44 border-r border-slate-200 px-4 py-3 text-xs font-semibold text-slate-600">
                      Time Slot
                    </th>
                    {enabledDays.map((day) => (
                      <th
                        key={day}
                        className="border-r border-slate-200 px-4 py-3 text-xs font-semibold text-slate-800 last:border-r-0"
                      >
                        {day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {enabledSlots.map((slot) => (
                    <tr key={slot.id} className="align-top">
                      <td className="border-r border-slate-200 bg-slate-50/50 px-4 py-4">
                        <p className="text-sm font-semibold text-slate-900">{slot.label}</p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">{slot.time}</p>
                      </td>
                      {enabledDays.map((day) => {
                        const cellExams = schedule.filter(
                          (e) => e.day === day && e.slotId === slot.id,
                        );
                        return (
                          <td
                            key={day}
                            className="border-r border-slate-200 p-3 last:border-r-0"
                          >
                            {cellExams.length === 0 ? (
                              <div className="rounded-lg border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                                Open Slot
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                {cellExams.map((exam) => (
                                  <div
                                    key={exam.subjectId}
                                    className="rounded-lg border border-slate-200 bg-slate-50/60 p-3"
                                  >
                                    <p className="text-sm font-semibold text-slate-900">
                                      {exam.subject}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-600">
                                      {exam.group} ·{' '}
                                      <span className="font-mono tabular-nums">
                                        {exam.students} students
                                      </span>
                                    </p>
                                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2 text-xs text-slate-600">
                                      <span className="font-medium text-blue-700">
                                        {exam.room} (Cap {exam.roomCapacity})
                                      </span>
                                      <span className="font-mono text-[11px] text-slate-500">
                                        {exam.day} · {exam.time}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Table View */}
          {viewMode === 'table' && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-5">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pr-4">Subject</th>
                    <th className="py-2.5 px-4">Student Group</th>
                    <th className="py-2.5 px-4 text-right">Students</th>
                    <th className="py-2.5 px-4">Day</th>
                    <th className="py-2.5 px-4">Time</th>
                    <th className="py-2.5 px-4">Room</th>
                    <th className="py-2.5 pl-4 text-right">Room Capacity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {schedule.map((exam) => (
                    <tr key={exam.subjectId} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-4 font-medium text-slate-900">{exam.subject}</td>
                      <td className="py-3 px-4 text-slate-700">{exam.group}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                        {exam.students}
                      </td>
                      <td className="py-3 px-4 text-slate-800">{exam.day}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {exam.slot} · <span className="font-mono text-xs">{exam.time}</span>
                      </td>
                      <td className="py-3 px-4 font-medium text-blue-700">{exam.room}</td>
                      <td className="py-3 pl-4 text-right font-mono tabular-nums text-slate-700">
                        {exam.roomCapacity}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Daily View */}
          {viewMode === 'daily' && (
            <div className="space-y-4">
              <div className="no-print flex flex-wrap gap-2">
                {enabledDays.map((day) => (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`rounded-lg border px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                      activeDailyTab === day
                        ? 'border-blue-600 bg-blue-50 text-blue-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {day}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {enabledSlots.map((slot) => {
                  const slotExams = schedule.filter(
                    (e) => e.day === activeDailyTab && e.slotId === slot.id,
                  );
                  return (
                    <div
                      key={slot.id}
                      className="rounded-xl border border-slate-200 bg-white p-5"
                    >
                      <div className="flex items-baseline justify-between border-b border-slate-100 pb-3">
                        <h3 className="text-base font-semibold text-slate-900">
                          {activeDailyTab} · {slot.label}
                        </h3>
                        <span className="font-mono text-xs text-slate-500">{slot.time}</span>
                      </div>

                      {slotExams.length === 0 ? (
                        <p className="py-8 text-center text-xs text-slate-400">
                          No examinations scheduled in this slot.
                        </p>
                      ) : (
                        <div className="mt-4 space-y-3">
                          {slotExams.map((exam) => (
                            <div
                              key={exam.subjectId}
                              className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <p className="text-sm font-semibold text-slate-900">
                                    {exam.subject}
                                  </p>
                                  <p className="mt-0.5 text-xs text-slate-600">
                                    {exam.group} · {exam.students} students · {exam.duration}
                                  </p>
                                </div>
                                <div className="text-right text-xs">
                                  <p className="font-semibold text-blue-700">{exam.room}</p>
                                  <p className="font-mono text-slate-500 tabular-nums">
                                    Cap {exam.roomCapacity}
                                  </p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
