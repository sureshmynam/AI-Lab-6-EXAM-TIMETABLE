import json
import os
import uuid
from typing import Any, Dict, List
from flask import Flask, jsonify, request
from flask_cors import CORS

from csp.solver import solve_timetable, reset_solver_state

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")

app = Flask(__name__)
CORS(app)


def _data_path(filename: str) -> str:
    return os.path.join(DATA_DIR, filename)


def read_json(filename: str) -> Any:
    with open(_data_path(filename), "r", encoding="utf-8") as f:
        return json.load(f)


def write_json(filename: str, payload: Any) -> None:
    with open(_data_path(filename), "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)


@app.get("/api/health")
def health():
    return jsonify(
        {
            "status": "ok",
            "engine": "Python CSP Solver (Backtracking + MRV + Forward Checking)",
            "storage": "JSON",
        }
    )


@app.get("/api/config")
def get_config():
    return jsonify(read_json("config.json"))


@app.put("/api/config")
def update_config():
    body = request.get_json(silent=True) or {}
    current = read_json("config.json")
    updated = {**current, **body}
    write_json("config.json", updated)
    return jsonify(updated)


@app.get("/api/subjects")
def get_subjects():
    return jsonify(read_json("subjects.json"))


@app.post("/api/subjects")
def add_subject():
    body = request.get_json(silent=True) or {}
    name = str(body.get("name", "")).strip()
    group = str(body.get("group", "")).strip()
    if not name or not group:
        return jsonify({"error": "Subject name and student group are required."}), 400
    students = int(body.get("students", 30))
    if students <= 0:
        return jsonify({"error": "Number of students must be greater than 0."}), 400

    subjects: List[Dict[str, Any]] = read_json("subjects.json")
    new_subject = {
        "id": f"sub-{uuid.uuid4().hex[:6]}",
        "name": name,
        "code": str(body.get("code", "")).strip() or f"EX-{len(subjects) + 501}",
        "students": students,
        "duration": str(body.get("duration", "3 Hours")).strip() or "3 Hours",
        "group": group,
        "enabled": bool(body.get("enabled", True)),
    }
    subjects.append(new_subject)
    write_json("subjects.json", subjects)

    # Ensure group exists in config.studentGroups
    config = read_json("config.json")
    if group not in config.get("studentGroups", []):
        config.setdefault("studentGroups", []).append(group)
        write_json("config.json", config)

    return jsonify(new_subject), 201


@app.put("/api/subjects/<subject_id>")
def update_subject(subject_id: str):
    body = request.get_json(silent=True) or {}
    subjects: List[Dict[str, Any]] = read_json("subjects.json")
    for idx, sub in enumerate(subjects):
        if sub["id"] == subject_id:
            updated = {
                **sub,
                **{k: v for k, v in body.items() if k in {"name", "code", "students", "duration", "group", "enabled"}},
            }
            updated["students"] = int(updated["students"])
            if updated["students"] <= 0:
                return jsonify({"error": "Number of students must be greater than 0."}), 400
            subjects[idx] = updated
            write_json("subjects.json", subjects)
            return jsonify(updated)
    return jsonify({"error": "Subject not found."}), 404


@app.delete("/api/subjects/<subject_id>")
def delete_subject(subject_id: str):
    subjects: List[Dict[str, Any]] = read_json("subjects.json")
    filtered = [s for s in subjects if s["id"] != subject_id]
    if len(filtered) == len(subjects):
        return jsonify({"error": "Subject not found."}), 404
    write_json("subjects.json", filtered)
    return jsonify({"deleted": True, "id": subject_id})


@app.get("/api/rooms")
def get_rooms():
    return jsonify(read_json("rooms.json"))


@app.post("/api/rooms")
def add_room():
    body = request.get_json(silent=True) or {}
    name = str(body.get("name", "")).strip()
    if not name:
        return jsonify({"error": "Room name is required."}), 400
    capacity = int(body.get("capacity", 30))
    if capacity <= 0:
        return jsonify({"error": "Room capacity must be greater than 0."}), 400

    rooms: List[Dict[str, Any]] = read_json("rooms.json")
    new_room = {
        "id": f"room-{uuid.uuid4().hex[:6]}",
        "name": name,
        "capacity": capacity,
        "building": str(body.get("building", "Academic Block I")).strip() or "Academic Block I",
        "enabled": bool(body.get("enabled", True)),
    }
    rooms.append(new_room)
    write_json("rooms.json", rooms)
    return jsonify(new_room), 201


@app.put("/api/rooms/<room_id>")
def update_room(room_id: str):
    body = request.get_json(silent=True) or {}
    rooms: List[Dict[str, Any]] = read_json("rooms.json")
    for idx, room in enumerate(rooms):
        if room["id"] == room_id:
            updated = {
                **room,
                **{k: v for k, v in body.items() if k in {"name", "capacity", "building", "enabled"}},
            }
            updated["capacity"] = int(updated["capacity"])
            if updated["capacity"] <= 0:
                return jsonify({"error": "Room capacity must be greater than 0."}), 400
            rooms[idx] = updated
            write_json("rooms.json", rooms)
            return jsonify(updated)
    return jsonify({"error": "Room not found."}), 404


@app.delete("/api/rooms/<room_id>")
def delete_room(room_id: str):
    rooms: List[Dict[str, Any]] = read_json("rooms.json")
    filtered = [r for r in rooms if r["id"] != room_id]
    if len(filtered) == len(rooms):
        return jsonify({"error": "Room not found."}), 404
    write_json("rooms.json", filtered)
    return jsonify({"deleted": True, "id": room_id})


@app.post("/api/generate")
def generate_timetable():
    subjects = read_json("subjects.json")
    rooms = read_json("rooms.json")
    config = read_json("config.json")

    result = solve_timetable(subjects, rooms, config)
    write_json("solver_state.json", result["solverState"])
    write_json("timetable.json", result["timetable"])

    if not result["solved"]:
        return jsonify(result), 422
    return jsonify(result)


@app.post("/api/solver/start")
def solver_start():
    subjects = read_json("subjects.json")
    rooms = read_json("rooms.json")
    config = read_json("config.json")

    result = solve_timetable(subjects, rooms, config)
    solver_state = result["solverState"]
    # Start interactive stepping at step 0
    solver_state["currentStep"] = 0
    write_json("solver_state.json", solver_state)
    return jsonify({"solverState": solver_state, "solved": result["solved"], "failureReason": result["failureReason"]})


@app.post("/api/solver/step")
def solver_step():
    state = read_json("solver_state.json")
    if not state.get("initialized"):
        subjects = read_json("subjects.json")
        rooms = read_json("rooms.json")
        config = read_json("config.json")
        result = solve_timetable(subjects, rooms, config)
        state = result["solverState"]
        state["currentStep"] = 0

    total = len(state.get("events", []))
    current = int(state.get("currentStep", 0))
    if current < total:
        current += 1
        state["currentStep"] = current
        write_json("solver_state.json", state)

    event = state["events"][current - 1] if current > 0 and total > 0 else None
    return jsonify({
        "currentStep": current,
        "totalSteps": total,
        "completed": current >= total,
        "event": event,
        "solverState": state,
    })


@app.post("/api/solver/reset")
def solver_reset():
    subjects = read_json("subjects.json")
    active_count = len([s for s in subjects if s.get("enabled", True)])
    state = reset_solver_state(active_count)
    write_json("solver_state.json", state)
    return jsonify({"ok": True, "solverState": state})


@app.get("/api/solver/stats")
def solver_stats():
    state = read_json("solver_state.json")
    return jsonify(state)


@app.get("/api/timetable")
def get_timetable():
    return jsonify(read_json("timetable.json"))


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
