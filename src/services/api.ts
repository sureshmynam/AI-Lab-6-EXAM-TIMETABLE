import type {
  ExamConfig,
  GenerateResponse,
  Room,
  SolverEvent,
  SolverState,
  Subject,
  TimetableData,
} from '../types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {'Content-Type': 'application/json', ...(options?.headers || {})},
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (data && (data.failureReason || data.error || data.message)) ||
      `Request failed with status ${res.status}`;
    const err = new Error(message) as Error & {data?: unknown; status?: number};
    err.data = data;
    err.status = res.status;
    throw err;
  }
  return data as T;
}

export const api = {
  health: () =>
    request<{status: string; engine: string; pythonVersion?: string; storage: string}>(
      '/api/health',
    ),

  getConfig: () => request<ExamConfig>('/api/config'),
  updateConfig: (patch: Partial<ExamConfig>) =>
    request<ExamConfig>('/api/config', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  getSubjects: () => request<Subject[]>('/api/subjects'),
  addSubject: (payload: Omit<Subject, 'id'>) =>
    request<Subject>('/api/subjects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSubject: (id: string, payload: Partial<Subject>) =>
    request<Subject>(`/api/subjects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteSubject: (id: string) =>
    request<{deleted: boolean; id: string}>(`/api/subjects/${id}`, {
      method: 'DELETE',
    }),

  getRooms: () => request<Room[]>('/api/rooms'),
  addRoom: (payload: Omit<Room, 'id'>) =>
    request<Room>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateRoom: (id: string, payload: Partial<Room>) =>
    request<Room>(`/api/rooms/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteRoom: (id: string) =>
    request<{deleted: boolean; id: string}>(`/api/rooms/${id}`, {
      method: 'DELETE',
    }),

  generateTimetable: () =>
    request<GenerateResponse>('/api/generate', {
      method: 'POST',
    }),

  solverStart: () =>
    request<{solverState: SolverState; solved: boolean; failureReason: string | null}>(
      '/api/solver/start',
      {method: 'POST'},
    ),

  solverStep: () =>
    request<{
      currentStep: number;
      totalSteps: number;
      completed: boolean;
      event: SolverEvent | null;
      solverState: SolverState;
    }>('/api/solver/step', {method: 'POST'}),

  solverReset: () =>
    request<{ok: boolean; solverState: SolverState}>('/api/solver/reset', {
      method: 'POST',
    }),

  getSolverStats: () => request<SolverState>('/api/solver/stats'),
  getTimetable: () => request<TimetableData>('/api/timetable'),

  resetDefaults: () =>
    request<{
      ok: boolean;
      config: ExamConfig;
      subjects: Subject[];
      rooms: Room[];
      timetable: TimetableData;
      solverState: SolverState;
    }>('/api/reset-defaults', {method: 'POST'}),
};
