import json
import os
import sys

# Allow importing backend.csp when invoked from project root
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.dirname(CURRENT_DIR)
DATA_DIR = os.path.join(BACKEND_DIR, "data")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from csp.solver import solve_timetable, reset_solver_state


def load_json(filename: str):
    with open(os.path.join(DATA_DIR, filename), "r", encoding="utf-8") as f:
        return json.load(f)


def save_json(filename: str, data) -> None:
    with open(os.path.join(DATA_DIR, filename), "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)


def main() -> None:
    mode = sys.argv[1] if len(sys.argv) > 1 else "solve"
    subjects = load_json("subjects.json")
    rooms = load_json("rooms.json")
    config = load_json("config.json")

    if mode == "reset":
        active_count = len([s for s in subjects if s.get("enabled", True)])
        state = reset_solver_state(active_count)
        save_json("solver_state.json", state)
        print(json.dumps({"ok": True, "solverState": state}))
        return

    result = solve_timetable(subjects, rooms, config)
    save_json("solver_state.json", result["solverState"])
    if mode == "solve":
        # Only overwrite timetable with valid schedule, or record failed attempt cleanly
        save_json("timetable.json", result["timetable"])
    print(json.dumps(result))


if __name__ == "__main__":
    main()
