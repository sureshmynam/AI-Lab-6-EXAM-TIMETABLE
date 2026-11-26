import {useEffect, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {Check, Play, Save} from 'lucide-react';
import {useAppData} from '../hooks/useAppData';
import type {ConstraintsConfig, ExamConfig} from '../types';

const CONSTRAINT_INFO: Array<{
  key: keyof ConstraintsConfig;
  title: string;
  description: string;
}> = [
  {
    key: 'noRoomConflict',
    title: 'No Room Conflict',
    description: 'Two examinations cannot occupy the same room at the same day and time slot.',
  },
  {
    key: 'noGroupClash',
    title: 'No Student Group Clash',
    description: 'Two subjects belonging to the same student group cannot run simultaneously.',
  },
  {
    key: 'roomCapacity',
    title: 'Room Capacity',
    description: 'Assigned room seating capacity must be greater than or equal to enrolled students.',
  },
  {
    key: 'assignOnce',
    title: 'Each Subject Assigned Once',
    description: 'Every active subject variable must receive exactly one valid schedule slot.',
  },
  {
    key: 'maxExamsPerDay',
    title: 'Maximum Exams Per Group Per Day',
    description: 'Caps daily examination load for any student group at the configured limit.',
  },
  {
    key: 'validTimeSlots',
    title: 'Valid Time Slots',
    description: 'Schedules exams strictly inside configured enabled days and time windows.',
  },
];

export function ExamSetupPage() {
  const {
    config,
    subjects,
    rooms,
    updateConfig,
    updateSubject,
    updateRoom,
    generateTimetable,
    generating,
  } = useAppData();
  const navigate = useNavigate();

  const [draftConfig, setDraftConfig] = useState<ExamConfig | null>(config);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (config) setDraftConfig(config);
  }, [config]);

  if (!draftConfig) {
    return <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  const enabledSubjectsCount = subjects.filter((s) => s.enabled).length;
  const enabledRoomsCount = rooms.filter((r) => r.enabled).length;

  const applySubjectCountPreset = async (count: number) => {
    const updates = subjects.map((s, idx) => {
      const shouldEnable = idx < count;
      if (s.enabled !== shouldEnable) {
        return updateSubject(s.id, {enabled: shouldEnable});
      }
      return Promise.resolve(null);
    });
    await Promise.all(updates);
  };

  const applyRoomCountPreset = async (count: number) => {
    const updates = rooms.map((r, idx) => {
      const shouldEnable = idx < count;
      if (r.enabled !== shouldEnable) {
        return updateRoom(r.id, {enabled: shouldEnable});
      }
      return Promise.resolve(null);
    });
    await Promise.all(updates);
  };

  const applyDaysPreset = (daysCount: 2 | 3) => {
    const presetDays = draftConfig.allDays.slice(0, daysCount);
    setDraftConfig({
      ...draftConfig,
      selectedDays: presetDays,
      timeSlots: draftConfig.timeSlots.map((slot) => ({...slot, enabled: true})),
    });
  };

  const toggleDay = (day: string) => {
    const exists = draftConfig.selectedDays.includes(day);
    const next = exists
      ? draftConfig.selectedDays.filter((d) => d !== day)
      : draftConfig.allDays.filter((d) => d === day || draftConfig.selectedDays.includes(d));
    setDraftConfig({...draftConfig, selectedDays: next});
  };

  const toggleSlot = (slotId: string) => {
    setDraftConfig({
      ...draftConfig,
      timeSlots: draftConfig.timeSlots.map((s) =>
        s.id === slotId ? {...s, enabled: !s.enabled} : s,
      ),
    });
  };

  const toggleConstraint = (key: keyof ConstraintsConfig) => {
    setDraftConfig({
      ...draftConfig,
      constraints: {
        ...draftConfig.constraints,
        [key]: !draftConfig.constraints[key],
      },
    });
  };

  const handleSave = async () => {
    setSaving(true);
    await updateConfig(draftConfig);
    setSaving(false);
  };

  const handleSaveAndGenerate = async () => {
    setSaving(true);
    await updateConfig(draftConfig);
    setSaving(false);
    const res = await generateTimetable();
    if (res?.solved) {
      navigate('/generate');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Examination Setup</h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure problem scale, examination days, daily slot limits, and active CSP
            constraints.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
          </button>
          <button
            type="button"
            onClick={handleSaveAndGenerate}
            disabled={saving || generating}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60 whitespace-nowrap"
          >
            <Play className="h-4 w-4" />
            <span>Save & Generate</span>
          </button>
        </div>
      </div>

      {/* Quick Scope Selectors */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Subject Count Preset */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Active Subjects Scope</h2>
          <p className="mt-1 text-xs text-slate-500">
            Select 4, 5, or 6 subjects (currently {enabledSubjectsCount} enabled).
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[4, 5, 6].map((cnt) => (
              <button
                key={cnt}
                type="button"
                disabled={subjects.length < cnt}
                onClick={() => applySubjectCountPreset(cnt)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  enabledSubjectsCount === cnt
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                } disabled:opacity-40`}
              >
                {cnt} Subjects
              </button>
            ))}
          </div>
          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
            {subjects.map((sub) => (
              <label
                key={sub.id}
                className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1 text-xs hover:bg-slate-50"
              >
                <span className="flex items-center gap-2 text-slate-700 truncate">
                  <input
                    type="checkbox"
                    checked={sub.enabled}
                    onChange={() => updateSubject(sub.id, {enabled: !sub.enabled})}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                  />
                  <span className="truncate">{sub.name}</span>
                </span>
                <span className="font-mono text-slate-500 tabular-nums">{sub.students}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Room Count Preset */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Examination Rooms</h2>
          <p className="mt-1 text-xs text-slate-500">
            Select 2 or 3 rooms (currently {enabledRoomsCount} enabled).
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {[2, 3].map((cnt) => (
              <button
                key={cnt}
                type="button"
                disabled={rooms.length < cnt}
                onClick={() => applyRoomCountPreset(cnt)}
                className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  enabledRoomsCount === cnt
                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                } disabled:opacity-40`}
              >
                {cnt} Rooms
              </button>
            ))}
          </div>
          <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
            {rooms.map((room) => (
              <label
                key={room.id}
                className="flex cursor-pointer items-center justify-between rounded-md px-2 py-1 text-xs hover:bg-slate-50"
              >
                <span className="flex items-center gap-2 text-slate-700">
                  <input
                    type="checkbox"
                    checked={room.enabled}
                    onChange={() => updateRoom(room.id, {enabled: !room.enabled})}
                    className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                  />
                  <span>{room.name}</span>
                </span>
                <span className="font-mono text-slate-500 tabular-nums">
                  Cap {room.capacity}
                </span>
              </label>
            ))}
          </div>
        </div>

        {/* Schedule Preset & Max Exams Per Day */}
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Schedule Grid & Group Limit</h2>
          <p className="mt-1 text-xs text-slate-500">
            Choose 2 or 3 examination days and daily group exam limits.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => applyDaysPreset(2)}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                draftConfig.selectedDays.length === 2
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              2 Days × 2 Slots
            </button>
            <button
              type="button"
              onClick={() => applyDaysPreset(3)}
              className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                draftConfig.selectedDays.length === 3
                  ? 'border-blue-600 bg-blue-50 text-blue-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              3 Days × 2 Slots
            </button>
          </div>

          <div className="mt-4 border-t border-slate-100 pt-4">
            <label
              htmlFor="max-exams-per-day"
              className="block text-xs font-medium text-slate-700"
            >
              Max Exams Per Group Per Day
            </label>
            <div className="mt-2 flex items-center gap-2">
              {[1, 2, 3].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() =>
                    setDraftConfig({...draftConfig, maxExamsPerGroupPerDay: val})
                  }
                  className={`flex-1 rounded-lg border py-1.5 font-mono text-xs font-medium transition-colors ${
                    draftConfig.maxExamsPerGroupPerDay === val
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {val} / day
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Days & Time Slots */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Available Examination Days</h2>
          <p className="mt-1 text-xs text-slate-500">
            Select which weekdays are open for scheduling.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {draftConfig.allDays.map((day) => {
              const active = draftConfig.selectedDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span>{day}</span>
                  {active && <Check className="h-4 w-4 text-blue-600" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Time Slots</h2>
          <p className="mt-1 text-xs text-slate-500">
            Enable or disable examination time windows per day.
          </p>
          <div className="mt-4 space-y-3">
            {draftConfig.timeSlots.map((slot) => (
              <div
                key={slot.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{slot.label}</p>
                  <p className="font-mono text-xs text-slate-500">{slot.time}</p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSlot(slot.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    slot.enabled
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}
                >
                  {slot.enabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 6 CSP Constraints Toggle Matrix */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">CSP Hard Constraints</h2>
          <p className="mt-1 text-xs text-slate-500">
            Enable or disable individual constraints enforced by the Python Backtracking solver.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {CONSTRAINT_INFO.map((c) => {
            const enabled = draftConfig.constraints[c.key];
            return (
              <label
                key={c.key}
                className={`flex cursor-pointer items-start justify-between gap-4 rounded-lg border p-4 transition-colors ${
                  enabled ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-75'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{c.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{c.description}</p>
                </div>
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={() => toggleConstraint(c.key)}
                  className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 text-blue-600"
                />
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}
