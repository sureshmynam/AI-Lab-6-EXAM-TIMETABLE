# ExamCSP Studio — AI Exam Timetable Generator

Full-stack Constraint Satisfaction Problem (CSP) examination timetable generator featuring **Backtracking Search**, **Minimum Remaining Values (MRV)**, **Forward Checking**, **Consistency Checking**, live execution tracing, an interactive Search Tree visualizer, and Recharts analytics.

## Architecture

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, React Router, Lucide React, Recharts (`src/`)
- **CSP Engine (Python 3)**: Pure Python CSP solver implementing Backtracking, MRV, Forward Checking, and 6 hard constraints (`backend/csp/`)
- **API & JSON Storage**:
  - **Integrated Full-Stack Server (`server.ts`)**: Express server on port `3000` serving the Vite/React frontend and delegating all CSP solving to `python3 backend/csp/cli.py` with JSON persistence in `backend/data/`.
  - **Standalone Flask Server (`backend/app.py`)**: Flask + Flask-CORS REST API implementing all `/api/*` endpoints over the exact same `backend/csp/` solver and `backend/data/*.json` storage.

## CSP Formulation

- **Variables ($X$)**: Active examination subjects (default: AI, ML, DBMS, CN, Python Programming, Data Science).
- **Domains ($D$)**: Dynamic combinations of `(Day, Time Slot, Room)` generated from active configuration.
- **Constraints ($C$)**:
  1. **No Room Conflict**: Two subjects cannot use the same room at the same time.
  2. **No Student Group Clash**: Two subjects in the same student group cannot be scheduled simultaneously.
  3. **Room Capacity**: Room capacity must be $\ge$ subject student count.
  4. **Each Subject Assigned Once**: Every active subject receives exactly one assignment.
  5. **Max Exams Per Group Per Day**: Daily exam count per student group cannot exceed the configured limit.
  6. **Valid Time Slots**: Only enabled days, time slots, and rooms may be assigned.

## Setup & Run Commands

### 1. Integrated Full-Stack Mode (Port 3000)

Requires Node.js (v20+) and Python 3 (3.10+):

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### 2. Production Build & Start

```bash
npm run build
npm start
```

### 3. Standalone Flask Backend (Optional)

```bash
cd backend
pip install -r requirements.txt
python app.py
```

Flask API runs on `http://localhost:5000`.

### 4. Verify All 10 CSP Validation Scenarios

```bash
python3 backend/test_csp_scenarios.py
```

## API Endpoints

- `GET /api/health` — Backend and Python runtime status
- `GET /api/config`, `PUT /api/config` — Read/update examination configuration
- `GET /api/subjects`, `POST /api/subjects`, `PUT /api/subjects/<id>`, `DELETE /api/subjects/<id>` — Manage subjects
- `GET /api/rooms`, `POST /api/rooms`, `PUT /api/rooms/<id>`, `DELETE /api/rooms/<id>` — Manage rooms
- `POST /api/generate` — Run Python CSP solver and persist generated timetable
- `POST /api/solver/start`, `POST /api/solver/step`, `POST /api/solver/reset`, `GET /api/solver/stats` — Interactive step-by-step trace & stats
- `GET /api/timetable` — Retrieve current generated timetable
- `POST /api/reset-defaults` — Restore default 6 subjects, 3 rooms, and 3-day config
