import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {api} from '../services/api';
import type {
  ExamConfig,
  GenerateResponse,
  Room,
  SolverState,
  Subject,
  TimetableData,
} from '../types';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface AppContextValue {
  config: ExamConfig | null;
  subjects: Subject[];
  rooms: Room[];
  timetable: TimetableData | null;
  solverState: SolverState | null;
  loading: boolean;
  generating: boolean;
  generateError: string | null;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (type: ToastMessage['type'], title: string, description?: string) => void;
  refreshAll: () => Promise<void>;
  updateConfig: (patch: Partial<ExamConfig>) => Promise<ExamConfig | null>;
  addSubject: (payload: Omit<Subject, 'id'>) => Promise<Subject | null>;
  updateSubject: (id: string, payload: Partial<Subject>) => Promise<Subject | null>;
  deleteSubject: (id: string) => Promise<boolean>;
  addRoom: (payload: Omit<Room, 'id'>) => Promise<Room | null>;
  updateRoom: (id: string, payload: Partial<Room>) => Promise<Room | null>;
  deleteRoom: (id: string) => Promise<boolean>;
  generateTimetable: () => Promise<GenerateResponse | null>;
  setSolverState: React.Dispatch<React.SetStateAction<SolverState | null>>;
  resetAllDefaults: () => Promise<void>;
}

const AppDataContext = createContext<AppContextValue | null>(null);

export function AppDataProvider({children}: {children: React.ReactNode}) {
  const [config, setConfig] = useState<ExamConfig | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [timetable, setTimetable] = useState<TimetableData | null>(null);
  const [solverState, setSolverState] = useState<SolverState | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, {id, type, title, description}]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    [],
  );

  const refreshAll = useCallback(async () => {
    try {
      setLoading(true);
      const [cfg, subs, rms, tt, st] = await Promise.all([
        api.getConfig(),
        api.getSubjects(),
        api.getRooms(),
        api.getTimetable(),
        api.getSolverStats(),
      ]);
      setConfig(cfg);
      setSubjects(subs);
      setRooms(rms);
      setTimetable(tt);
      setSolverState(st);
    } catch (err) {
      notify(
        'error',
        'Failed to load backend data',
        err instanceof Error ? err.message : 'Check server connection.',
      );
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const updateConfig = useCallback(
    async (patch: Partial<ExamConfig>) => {
      try {
        const updated = await api.updateConfig(patch);
        setConfig(updated);
        notify('success', 'Configuration saved', 'Examination rules updated in JSON storage.');
        return updated;
      } catch (err) {
        notify(
          'error',
          'Failed to save configuration',
          err instanceof Error ? err.message : undefined,
        );
        return null;
      }
    },
    [notify],
  );

  const addSubject = useCallback(
    async (payload: Omit<Subject, 'id'>) => {
      try {
        const created = await api.addSubject(payload);
        setSubjects((prev) => [...prev, created]);
        const freshCfg = await api.getConfig();
        setConfig(freshCfg);
        notify('success', 'Subject added', `${created.name} added to ${created.group}.`);
        return created;
      } catch (err) {
        notify('error', 'Could not add subject', err instanceof Error ? err.message : undefined);
        return null;
      }
    },
    [notify],
  );

  const updateSubject = useCallback(
    async (id: string, payload: Partial<Subject>) => {
      try {
        const updated = await api.updateSubject(id, payload);
        setSubjects((prev) => prev.map((s) => (s.id === id ? updated : s)));
        const freshCfg = await api.getConfig();
        setConfig(freshCfg);
        notify('success', 'Subject updated', `${updated.name} saved.`);
        return updated;
      } catch (err) {
        notify('error', 'Could not update subject', err instanceof Error ? err.message : undefined);
        return null;
      }
    },
    [notify],
  );

  const deleteSubject = useCallback(
    async (id: string) => {
      try {
        await api.deleteSubject(id);
        setSubjects((prev) => prev.filter((s) => s.id !== id));
        notify('success', 'Subject removed');
        return true;
      } catch (err) {
        notify('error', 'Could not delete subject', err instanceof Error ? err.message : undefined);
        return false;
      }
    },
    [notify],
  );

  const addRoom = useCallback(
    async (payload: Omit<Room, 'id'>) => {
      try {
        const created = await api.addRoom(payload);
        setRooms((prev) => [...prev, created]);
        notify('success', 'Room added', `${created.name} (capacity ${created.capacity}) created.`);
        return created;
      } catch (err) {
        notify('error', 'Could not add room', err instanceof Error ? err.message : undefined);
        return null;
      }
    },
    [notify],
  );

  const updateRoom = useCallback(
    async (id: string, payload: Partial<Room>) => {
      try {
        const updated = await api.updateRoom(id, payload);
        setRooms((prev) => prev.map((r) => (r.id === id ? updated : r)));
        notify('success', 'Room updated', `${updated.name} (capacity ${updated.capacity}) saved.`);
        return updated;
      } catch (err) {
        notify('error', 'Could not update room', err instanceof Error ? err.message : undefined);
        return null;
      }
    },
    [notify],
  );

  const deleteRoom = useCallback(
    async (id: string) => {
      try {
        await api.deleteRoom(id);
        setRooms((prev) => prev.filter((r) => r.id !== id));
        notify('success', 'Room removed');
        return true;
      } catch (err) {
        notify('error', 'Could not delete room', err instanceof Error ? err.message : undefined);
        return false;
      }
    },
    [notify],
  );

  const generateTimetable = useCallback(async () => {
    setGenerating(true);
    setGenerateError(null);
    try {
      const res = await api.generateTimetable();
      setTimetable(res.timetable);
      setSolverState(res.solverState);
      notify(
        'success',
        'Valid timetable generated',
        `Scheduled ${res.timetable.schedule.length} exams in ${res.solverState.stats.executionTimeMs} ms.`,
      );
      return res;
    } catch (err) {
      const typedErr = err as Error & {data?: GenerateResponse};
      if (typedErr.data) {
        if (typedErr.data.timetable) setTimetable(typedErr.data.timetable);
        if (typedErr.data.solverState) setSolverState(typedErr.data.solverState);
      }
      const msg = typedErr.message || 'No valid schedule satisfies all active constraints.';
      setGenerateError(msg);
      notify('error', 'No valid timetable found', msg);
      return null;
    } finally {
      setGenerating(false);
    }
  }, [notify]);

  const resetAllDefaults = useCallback(async () => {
    try {
      const res = await api.resetDefaults();
      setConfig(res.config);
      setSubjects(res.subjects);
      setRooms(res.rooms);
      setTimetable(res.timetable);
      setSolverState(res.solverState);
      setGenerateError(null);
      notify('info', 'Defaults restored', 'Restored default 6 subjects, 3 rooms, and 3-day schedule.');
    } catch (err) {
      notify('error', 'Reset failed', err instanceof Error ? err.message : undefined);
    }
  }, [notify]);

  return (
    <AppDataContext.Provider
      value={{
        config,
        subjects,
        rooms,
        timetable,
        solverState,
        loading,
        generating,
        generateError,
        toasts,
        dismissToast,
        notify,
        refreshAll,
        updateConfig,
        addSubject,
        updateSubject,
        deleteSubject,
        addRoom,
        updateRoom,
        deleteRoom,
        generateTimetable,
        setSolverState,
        resetAllDefaults,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside AppDataProvider');
  }
  return ctx;
}
