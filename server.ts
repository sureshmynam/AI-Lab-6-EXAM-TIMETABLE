import express from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'backend', 'data');
const CLI_PATH = path.join(__dirname, 'backend', 'csp', 'cli.py');
const PORT = 3000;

const DEFAULT_CONFIG = {
  selectedDays: ['Monday', 'Tuesday', 'Wednesday'],
  allDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  timeSlots: [
    {
      id: 'morning',
      label: 'Morning',
      time: '09:00 AM – 12:00 PM',
      enabled: true,
    },
    {
      id: 'afternoon',
      label: 'Afternoon',
      time: '02:00 PM – 05:00 PM',
      enabled: true,
    },
  ],
  maxExamsPerGroupPerDay: 2,
  studentGroups: ['BCA Sem 5', 'MCA Sem 5', 'B.Tech Sem 5'],
  constraints: {
    noRoomConflict: true,
    noGroupClash: true,
    roomCapacity: true,
    assignOnce: true,
    maxExamsPerDay: true,
    validTimeSlots: true,
  },
  heuristics: {
    useMRV: true,
    useForwardChecking: true,
    executionSpeedMs: 450,
  },
};

const DEFAULT_SUBJECTS = [
  {
    id: 'sub-1',
    name: 'Artificial Intelligence (AI)',
    code: 'AI-501',
    students: 55,
    duration: '3 Hours',
    group: 'BCA Sem 5',
    enabled: true,
  },
  {
    id: 'sub-2',
    name: 'Machine Learning (ML)',
    code: 'ML-502',
    students: 50,
    duration: '3 Hours',
    group: 'BCA Sem 5',
    enabled: true,
  },
  {
    id: 'sub-3',
    name: 'Database Management (DBMS)',
    code: 'DB-503',
    students: 45,
    duration: '3 Hours',
    group: 'MCA Sem 5',
    enabled: true,
  },
  {
    id: 'sub-4',
    name: 'Computer Networks (CN)',
    code: 'CN-504',
    students: 40,
    duration: '3 Hours',
    group: 'B.Tech Sem 5',
    enabled: true,
  },
  {
    id: 'sub-5',
    name: 'Python Programming',
    code: 'PY-505',
    students: 35,
    duration: '3 Hours',
    group: 'MCA Sem 5',
    enabled: true,
  },
  {
    id: 'sub-6',
    name: 'Data Science',
    code: 'DS-506',
    students: 30,
    duration: '3 Hours',
    group: 'B.Tech Sem 5',
    enabled: true,
  },
];

const DEFAULT_ROOMS = [
  {
    id: 'room-a',
    name: 'Room A',
    capacity: 60,
    building: 'Academic Block I',
    enabled: true,
  },
  {
    id: 'room-b',
    name: 'Room B',
    capacity: 40,
    building: 'Academic Block I',
    enabled: true,
  },
  {
    id: 'room-c',
    name: 'Room C',
    capacity: 30,
    building: 'Academic Block II',
    enabled: true,
  },
];

const DEFAULT_TIMETABLE = {
  generatedAt: null,
  solved: false,
  schedule: [],
  validation: {
    valid: false,
    violations: [],
  },
};

async function readJson<T>(filename: string): Promise<T> {
  const raw = await fs.readFile(path.join(DATA_DIR, filename), 'utf-8');
  return JSON.parse(raw) as T;
}

async function writeJson(filename: string, data: unknown): Promise<void> {
  await fs.writeFile(
    path.join(DATA_DIR, filename),
    JSON.stringify(data, null, 2),
    'utf-8',
  );
}

async function runPythonSolver(mode: 'solve' | 'trace' | 'reset'): Promise<any> {
  const {stdout} = await execFileAsync('python3', [CLI_PATH, mode], {
    cwd: __dirname,
    maxBuffer: 10 * 1024 * 1024,
  });
  return JSON.parse(stdout);
}

async function createServer() {
  const app = express();
  app.use(express.json({limit: '2mb'}));

  app.get('/api/health', async (_req, res) => {
    try {
      const {stdout} = await execFileAsync('python3', ['--version']);
      res.json({
        status: 'ok',
        engine: 'Python CSP Solver (Backtracking + MRV + Forward Checking)',
        pythonVersion: stdout.trim(),
        storage: 'JSON',
      });
    } catch {
      res.status(500).json({status: 'error', message: 'Python runtime unavailable'});
    }
  });

  app.get('/api/config', async (_req, res) => {
    try {
      const config = await readJson('config.json');
      res.json(config);
    } catch (err) {
      res.status(500).json({error: 'Failed to read configuration.'});
    }
  });

  app.put('/api/config', async (req, res) => {
    try {
      const current = await readJson<Record<string, unknown>>('config.json');
      const updated = {...current, ...(req.body || {})};
      await writeJson('config.json', updated);
      res.json(updated);
    } catch (err) {
      res.status(500).json({error: 'Failed to update configuration.'});
    }
  });

  app.get('/api/subjects', async (_req, res) => {
    try {
      const subjects = await readJson('subjects.json');
      res.json(subjects);
    } catch {
      res.status(500).json({error: 'Failed to read subjects.'});
    }
  });

  app.post('/api/subjects', async (req, res) => {
    try {
      const body = req.body || {};
      const name = String(body.name || '').trim();
      const group = String(body.group || '').trim();
      const students = Number(body.students ?? 30);

      if (!name || !group) {
        res.status(400).json({error: 'Subject name and student group are required.'});
        return;
      }
      if (!Number.isFinite(students) || students <= 0) {
        res.status(400).json({error: 'Number of students must be greater than 0.'});
        return;
      }

      const subjects = await readJson<any[]>('subjects.json');
      const newSubject = {
        id: `sub-${crypto.randomBytes(3).toString('hex')}`,
        name,
        code: String(body.code || '').trim() || `EX-${subjects.length + 501}`,
        students: Math.round(students),
        duration: String(body.duration || '3 Hours').trim() || '3 Hours',
        group,
        enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
      };
      subjects.push(newSubject);
      await writeJson('subjects.json', subjects);

      const config = await readJson<any>('config.json');
      if (!Array.isArray(config.studentGroups)) {
        config.studentGroups = [];
      }
      if (!config.studentGroups.includes(group)) {
        config.studentGroups.push(group);
        await writeJson('config.json', config);
      }

      res.status(201).json(newSubject);
    } catch {
      res.status(500).json({error: 'Failed to create subject.'});
    }
  });

  app.put('/api/subjects/:id', async (req, res) => {
    try {
      const {id} = req.params;
      const body = req.body || {};
      const subjects = await readJson<any[]>('subjects.json');
      const idx = subjects.findIndex((s) => s.id === id);
      if (idx === -1) {
        res.status(404).json({error: 'Subject not found.'});
        return;
      }

      const current = subjects[idx];
      const updated = {
        ...current,
        ...(body.name !== undefined ? {name: String(body.name).trim()} : {}),
        ...(body.code !== undefined ? {code: String(body.code).trim()} : {}),
        ...(body.duration !== undefined ? {duration: String(body.duration).trim()} : {}),
        ...(body.group !== undefined ? {group: String(body.group).trim()} : {}),
        ...(body.enabled !== undefined ? {enabled: Boolean(body.enabled)} : {}),
        ...(body.students !== undefined ? {students: Math.round(Number(body.students))} : {}),
      };

      if (!updated.name || !updated.group) {
        res.status(400).json({error: 'Subject name and student group cannot be empty.'});
        return;
      }
      if (!Number.isFinite(updated.students) || updated.students <= 0) {
        res.status(400).json({error: 'Number of students must be greater than 0.'});
        return;
      }

      subjects[idx] = updated;
      await writeJson('subjects.json', subjects);

      const config = await readJson<any>('config.json');
      if (Array.isArray(config.studentGroups) && !config.studentGroups.includes(updated.group)) {
        config.studentGroups.push(updated.group);
        await writeJson('config.json', config);
      }

      res.json(updated);
    } catch {
      res.status(500).json({error: 'Failed to update subject.'});
    }
  });

  app.delete('/api/subjects/:id', async (req, res) => {
    try {
      const {id} = req.params;
      const subjects = await readJson<any[]>('subjects.json');
      const filtered = subjects.filter((s) => s.id !== id);
      if (filtered.length === subjects.length) {
        res.status(404).json({error: 'Subject not found.'});
        return;
      }
      await writeJson('subjects.json', filtered);
      res.json({deleted: true, id});
    } catch {
      res.status(500).json({error: 'Failed to delete subject.'});
    }
  });

  app.get('/api/rooms', async (_req, res) => {
    try {
      const rooms = await readJson('rooms.json');
      res.json(rooms);
    } catch {
      res.status(500).json({error: 'Failed to read rooms.'});
    }
  });

  app.post('/api/rooms', async (req, res) => {
    try {
      const body = req.body || {};
      const name = String(body.name || '').trim();
      const capacity = Number(body.capacity ?? 30);

      if (!name) {
        res.status(400).json({error: 'Room name is required.'});
        return;
      }
      if (!Number.isFinite(capacity) || capacity <= 0) {
        res.status(400).json({error: 'Room capacity must be greater than 0.'});
        return;
      }

      const rooms = await readJson<any[]>('rooms.json');
      const newRoom = {
        id: `room-${crypto.randomBytes(3).toString('hex')}`,
        name,
        capacity: Math.round(capacity),
        building: String(body.building || 'Academic Block I').trim() || 'Academic Block I',
        enabled: body.enabled !== undefined ? Boolean(body.enabled) : true,
      };
      rooms.push(newRoom);
      await writeJson('rooms.json', rooms);
      res.status(201).json(newRoom);
    } catch {
      res.status(500).json({error: 'Failed to create room.'});
    }
  });

  app.put('/api/rooms/:id', async (req, res) => {
    try {
      const {id} = req.params;
      const body = req.body || {};
      const rooms = await readJson<any[]>('rooms.json');
      const idx = rooms.findIndex((r) => r.id === id);
      if (idx === -1) {
        res.status(404).json({error: 'Room not found.'});
        return;
      }

      const current = rooms[idx];
      const updated = {
        ...current,
        ...(body.name !== undefined ? {name: String(body.name).trim()} : {}),
        ...(body.building !== undefined ? {building: String(body.building).trim()} : {}),
        ...(body.enabled !== undefined ? {enabled: Boolean(body.enabled)} : {}),
        ...(body.capacity !== undefined ? {capacity: Math.round(Number(body.capacity))} : {}),
      };

      if (!updated.name) {
        res.status(400).json({error: 'Room name cannot be empty.'});
        return;
      }
      if (!Number.isFinite(updated.capacity) || updated.capacity <= 0) {
        res.status(400).json({error: 'Room capacity must be greater than 0.'});
        return;
      }

      rooms[idx] = updated;
      await writeJson('rooms.json', rooms);
      res.json(updated);
    } catch {
      res.status(500).json({error: 'Failed to update room.'});
    }
  });

  app.delete('/api/rooms/:id', async (req, res) => {
    try {
      const {id} = req.params;
      const rooms = await readJson<any[]>('rooms.json');
      const filtered = rooms.filter((r) => r.id !== id);
      if (filtered.length === rooms.length) {
        res.status(404).json({error: 'Room not found.'});
        return;
      }
      await writeJson('rooms.json', filtered);
      res.json({deleted: true, id});
    } catch {
      res.status(500).json({error: 'Failed to delete room.'});
    }
  });

  app.post('/api/generate', async (_req, res) => {
    try {
      const result = await runPythonSolver('solve');
      if (!result.solved) {
        res.status(422).json(result);
        return;
      }
      res.json(result);
    } catch (err) {
      res.status(500).json({error: 'CSP solver execution failed.'});
    }
  });

  app.post('/api/solver/start', async (_req, res) => {
    try {
      const result = await runPythonSolver('trace');
      const state = result.solverState;
      state.currentStep = 0;
      await writeJson('solver_state.json', state);
      res.json({
        solverState: state,
        solved: result.solved,
        failureReason: result.failureReason,
      });
    } catch {
      res.status(500).json({error: 'Failed to initialize solver trace.'});
    }
  });

  app.post('/api/solver/step', async (_req, res) => {
    try {
      let state = await readJson<any>('solver_state.json');
      if (!state.initialized) {
        const result = await runPythonSolver('trace');
        state = result.solverState;
        state.currentStep = 0;
      }
      const total = Array.isArray(state.events) ? state.events.length : 0;
      let current = Number(state.currentStep || 0);
      if (current < total) {
        current += 1;
        state.currentStep = current;
        await writeJson('solver_state.json', state);
      }
      const event = current > 0 && total > 0 ? state.events[current - 1] : null;
      res.json({
        currentStep: current,
        totalSteps: total,
        completed: current >= total,
        event,
        solverState: state,
      });
    } catch {
      res.status(500).json({error: 'Failed to step solver.'});
    }
  });

  app.post('/api/solver/reset', async (_req, res) => {
    try {
      const result = await runPythonSolver('reset');
      res.json(result);
    } catch {
      res.status(500).json({error: 'Failed to reset solver state.'});
    }
  });

  app.get('/api/solver/stats', async (_req, res) => {
    try {
      const state = await readJson('solver_state.json');
      res.json(state);
    } catch {
      res.status(500).json({error: 'Failed to read solver statistics.'});
    }
  });

  app.get('/api/timetable', async (_req, res) => {
    try {
      const timetable = await readJson('timetable.json');
      res.json(timetable);
    } catch {
      res.status(500).json({error: 'Failed to read timetable.'});
    }
  });

  app.post('/api/reset-defaults', async (_req, res) => {
    try {
      await writeJson('config.json', DEFAULT_CONFIG);
      await writeJson('subjects.json', DEFAULT_SUBJECTS);
      await writeJson('rooms.json', DEFAULT_ROOMS);
      await writeJson('timetable.json', DEFAULT_TIMETABLE);
      const resetRes = await runPythonSolver('reset');
      res.json({
        ok: true,
        config: DEFAULT_CONFIG,
        subjects: DEFAULT_SUBJECTS,
        rooms: DEFAULT_ROOMS,
        timetable: DEFAULT_TIMETABLE,
        solverState: resetRes.solverState,
      });
    } catch {
      res.status(500).json({error: 'Failed to reset default data.'});
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ExamCSP Studio running on http://localhost:${PORT}`);
  });
}

createServer();
