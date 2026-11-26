import copy
import json
import os
import sys

BACKEND_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BACKEND_DIR, "data")
sys.path.insert(0, BACKEND_DIR)

from csp.solver import solve_timetable


def load_defaults():
    with open(os.path.join(DATA_DIR, "subjects.json"), "r", encoding="utf-8") as f:
        subjects = json.load(f)
    with open(os.path.join(DATA_DIR, "rooms.json"), "r", encoding="utf-8") as f:
        rooms = json.load(f)
    with open(os.path.join(DATA_DIR, "config.json"), "r", encoding="utf-8") as f:
        config = json.load(f)
    return subjects, rooms, config


def run_all_tests():
    base_subjects, base_rooms, base_config = load_defaults()

    # 1. Six subjects with three rooms
    res1 = solve_timetable(base_subjects, base_rooms, base_config)
    assert res1["solved"] and res1["timetable"]["validation"]["valid"], "Scenario 1 failed"
    print("Scenario 1 (6 subjects, 3 rooms): PASS")

    # 2. Four subjects with two rooms
    s2 = copy.deepcopy(base_subjects)
    for i, s in enumerate(s2):
        s["enabled"] = i < 4
    r2 = copy.deepcopy(base_rooms)
    r2[2]["enabled"] = False
    res2 = solve_timetable(s2, r2, base_config)
    assert res2["solved"] and len(res2["timetable"]["schedule"]) == 4, "Scenario 2 failed"
    print("Scenario 2 (4 subjects, 2 rooms): PASS")

    # 3. Two examination days
    c3 = copy.deepcopy(base_config)
    c3["selectedDays"] = ["Monday", "Tuesday"]
    res3 = solve_timetable(base_subjects, base_rooms, c3)
    assert res3["solved"] and res3["timetable"]["validation"]["valid"], "Scenario 3 failed"
    print("Scenario 3 (2 examination days): PASS")

    # 4. Three examination days
    c4 = copy.deepcopy(base_config)
    c4["selectedDays"] = ["Monday", "Tuesday", "Wednesday"]
    res4 = solve_timetable(base_subjects, base_rooms, c4)
    assert res4["solved"] and res4["timetable"]["validation"]["valid"], "Scenario 4 failed"
    print("Scenario 4 (3 examination days): PASS")

    # 5. Insufficient room capacity
    r5 = copy.deepcopy(base_rooms)
    r5[0]["capacity"] = 40  # AI has 55 students
    res5 = solve_timetable(base_subjects, r5, base_config)
    assert not res5["solved"] and "capacity" in (res5["failureReason"] or "").lower(), "Scenario 5 failed"
    print("Scenario 5 (Insufficient room capacity): PASS ->", res5["failureReason"])

    # 6. Two subjects belonging to the same group (AI & ML both BCA Sem 5)
    slots_ai_ml = [
        (e["day"], e["slotId"])
        for e in res1["timetable"]["schedule"]
        if e["group"] == "BCA Sem 5"
    ]
    assert len(slots_ai_ml) == 2 and slots_ai_ml[0] != slots_ai_ml[1], "Scenario 6 failed"
    print("Scenario 6 (Same student group non-overlapping): PASS")

    # 7. Maximum exams per group per day = 1 across 2 days (with 2 BCA Sem 5 exams)
    c7 = copy.deepcopy(base_config)
    c7["selectedDays"] = ["Monday", "Tuesday"]
    c7["maxExamsPerGroupPerDay"] = 1
    res7 = solve_timetable(base_subjects, base_rooms, c7)
    assert res7["solved"], "Scenario 7 failed"
    bca_days = [e["day"] for e in res7["timetable"]["schedule"] if e["group"] == "BCA Sem 5"]
    assert len(set(bca_days)) == 2, f"Expected 1 per day, got {bca_days}"
    print("Scenario 7 (Max 1 exam per group per day): PASS")

    # 8. No available valid domain (0 days selected)
    c8 = copy.deepcopy(base_config)
    c8["selectedDays"] = []
    res8 = solve_timetable(base_subjects, base_rooms, c8)
    assert not res8["solved"], "Scenario 8 failed"
    print("Scenario 8 (No valid domain): PASS ->", res8["failureReason"])

    # 9. Successful timetable generation & event trace check
    event_types = {ev["type"] for ev in res1["solverState"]["events"]}
    assert {"MRV_SELECT", "ASSIGN", "FORWARD_CHECK", "SOLUTION_FOUND"}.issubset(event_types), "Scenario 9 failed"
    print("Scenario 9 (Successful timetable & trace): PASS")

    # 10. Backtracking after a failed assignment (tight capacity + group constraint)
    # Create 3 subjects of same group? Or disable FC + 2 days * 2 slots with tight constraints so a dead end forces backtracking
    s10 = [
        {"id": "t1", "name": "Sub 1", "code": "T1", "students": 30, "duration": "3 Hours", "group": "G1", "enabled": True},
        {"id": "t2", "name": "Sub 2", "code": "T2", "students": 30, "duration": "3 Hours", "group": "G2", "enabled": True},
        {"id": "t3", "name": "Sub 3", "code": "T3", "students": 50, "duration": "3 Hours", "group": "G1", "enabled": True},
        {"id": "t4", "name": "Sub 4", "code": "T4", "students": 50, "duration": "3 Hours", "group": "G3", "enabled": True},
    ]
    r10 = [
        {"id": "ra", "name": "Room A", "capacity": 60, "building": "B1", "enabled": True},
        {"id": "rb", "name": "Room B", "capacity": 35, "building": "B1", "enabled": True},
    ]
    c10 = copy.deepcopy(base_config)
    c10["selectedDays"] = ["Monday"]
    c10["maxExamsPerGroupPerDay"] = 2
    # With 1 day x 2 slots: Room A has only 2 slots, needed by Sub 3 (50) and Sub 4 (50).
    # Disable MRV so Sub 1 (30, G1) is picked first and takes (Mon, Morning, Room A),
    # leaving only 1 Room A slot for Sub 3 and Sub 4 -> dead end -> BACKTRACK to (Mon, Morning, Room B)!
    c10["heuristics"]["useMRV"] = False
    res10 = solve_timetable(s10, r10, c10)
    assert res10["solved"] and res10["solverState"]["stats"]["backtrackingCount"] >= 1, "Scenario 10 failed"
    print(f"Scenario 10 (Backtracking after failed assignment): PASS (backtracks={res10['solverState']['stats']['backtrackingCount']})")


if __name__ == "__main__":
    run_all_tests()
