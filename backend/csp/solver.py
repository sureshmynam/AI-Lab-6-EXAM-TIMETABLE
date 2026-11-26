import time
from datetime import datetime, timezone
from typing import Dict, List, Optional, Tuple, Any
from .backtracking import BacktrackingEngine
from .constraints import validate_complete_timetable


def _diagnose_precheck_failure(
    active_subjects: List[Dict[str, Any]],
    active_rooms: List[Dict[str, Any]],
    enabled_days: List[str],
    enabled_slots: List[Dict[str, Any]],
    config: Dict[str, Any],
) -> Optional[str]:
    if not active_subjects:
        return "No active subjects selected. Enable at least one subject."
    if not active_rooms:
        return "No active rooms selected. Enable at least one examination room."
    if not enabled_days:
        return "No examination days selected. Choose at least one day."
    if not enabled_slots:
        return "No time slots enabled. Enable at least one examination time slot."

    constraints = config.get("constraints", {})

    # Check total room-slot capacity
    total_room_slots = len(enabled_days) * len(enabled_slots) * len(active_rooms)
    if constraints.get("noRoomConflict", True) and len(active_subjects) > total_room_slots:
        return (
            f"Not enough room-time slots: {len(active_subjects)} subjects require at least "
            f"{len(active_subjects)} slots, but only {total_room_slots} "
            f"({len(enabled_days)} days x {len(enabled_slots)} slots x {len(active_rooms)} rooms) exist."
        )

    # Check individual room capacity
    if constraints.get("roomCapacity", True):
        max_cap = max(r["capacity"] for r in active_rooms)
        oversized = [s for s in active_subjects if s["students"] > max_cap]
        if oversized:
            names = ", ".join(f"{s['name']} ({s['students']})" for s in oversized)
            return (
                f"Insufficient room capacity: {names} exceed the largest enabled room capacity ({max_cap})."
            )

        # Check aggregate demand for rooms of size >= threshold
        for cap_threshold in sorted({r["capacity"] for r in active_rooms}, reverse=True):
            subs_needing = [s for s in active_subjects if s["students"] > cap_threshold]
            rooms_fitting = [r for r in active_rooms if r["capacity"] > cap_threshold]
            available_slots = len(enabled_days) * len(enabled_slots) * len(rooms_fitting)
            if constraints.get("noRoomConflict", True) and len(subs_needing) > available_slots:
                return (
                    f"Insufficient large-room capacity: {len(subs_needing)} subjects have > {cap_threshold} "
                    f"students, but only {available_slots} fitting room-slot(s) are available."
                )

    # Check max exams per group per day vs total subjects in group
    if constraints.get("maxExamsPerDay", True):
        max_per_day = int(config.get("maxExamsPerGroupPerDay", 2))
        max_per_day_effective = (
            min(max_per_day, len(enabled_slots))
            if constraints.get("noGroupClash", True)
            else max_per_day
        )
        group_counts: Dict[str, int] = {}
        for s in active_subjects:
            group_counts[s["group"]] = group_counts.get(s["group"], 0) + 1
        for grp, cnt in group_counts.items():
            max_possible = len(enabled_days) * max_per_day_effective
            if cnt > max_possible:
                return (
                    f"Group '{grp}' has {cnt} subjects, which exceeds the maximum schedulable "
                    f"capacity of {max_possible} exam(s) across {len(enabled_days)} day(s) "
                    f"(max {max_per_day_effective}/day)."
                )

    return None


def solve_timetable(
    subjects: List[Dict[str, Any]],
    rooms: List[Dict[str, Any]],
    config: Dict[str, Any],
) -> Dict[str, Any]:
    start_ns = time.perf_counter_ns()

    active_subjects = [s for s in subjects if s.get("enabled", True)]
    active_rooms = [r for r in rooms if r.get("enabled", True)]
    enabled_days = list(config.get("selectedDays", []))
    enabled_slots = [s for s in config.get("timeSlots", []) if s.get("enabled", True)]

    rooms_by_id = {r["id"]: r for r in active_rooms}
    subjects_by_id = {s["id"]: s for s in active_subjects}
    slots_by_id = {s["id"]: s for s in enabled_slots}

    precheck_error = _diagnose_precheck_failure(
        active_subjects, active_rooms, enabled_days, enabled_slots, config
    )

    # Generate initial candidate domains: Days x TimeSlots x Rooms
    # Sorted by day -> slot -> room (largest capacity first or alphabetical Room A, B, C)
    initial_tuples: List[Tuple[str, str, str]] = [
        (day, slot["id"], room["id"])
        for day in enabled_days
        for slot in enabled_slots
        for room in active_rooms
    ]
    initial_domains: Dict[str, List[Tuple[str, str, str]]] = {
        sub["id"]: list(initial_tuples) for sub in active_subjects
    }

    engine = BacktrackingEngine(active_subjects, active_rooms, config)

    # Only run search if basic structural preconditions aren't trivially impossible,
    # OR run search anyway if there is at least 1 subject/room/day/slot so user can see rejections!
    solution: Optional[Dict[str, Tuple[str, str, str]]] = None
    if active_subjects and active_rooms and enabled_days and enabled_slots:
        if precheck_error is None:
            solution = engine.solve(initial_domains)
        else:
            # Run a brief trace if small enough so user still sees why rejections happened,
            # or if room capacity fails for all rooms, run 1 pass to log the exact REJECT events
            solution = engine.solve(initial_domains)

    elapsed_ms = round((time.perf_counter_ns() - start_ns) / 1_000_000, 3)

    schedule: List[Dict[str, Any]] = []
    validation = {"valid": False, "violations": []}
    failure_reason: Optional[str] = None

    if solution is not None:
        validation = validate_complete_timetable(
            solution, active_subjects, rooms_by_id, config
        )
        if validation["valid"]:
            day_order = {d: idx for idx, d in enumerate(enabled_days)}
            slot_order = {s["id"]: idx for idx, s in enumerate(enabled_slots)}
            for sub_id, (day, slot_id, room_id) in solution.items():
                sub = subjects_by_id[sub_id]
                room = rooms_by_id[room_id]
                slot = slots_by_id[slot_id]
                schedule.append(
                    {
                        "subjectId": sub["id"],
                        "subject": sub["name"],
                        "code": sub.get("code", ""),
                        "group": sub["group"],
                        "students": sub["students"],
                        "duration": sub.get("duration", "3 Hours"),
                        "day": day,
                        "slotId": slot_id,
                        "slot": slot["label"],
                        "time": slot["time"],
                        "roomId": room["id"],
                        "room": room["name"],
                        "roomCapacity": room["capacity"],
                    }
                )
            schedule.sort(
                key=lambda item: (
                    day_order.get(item["day"], 99),
                    slot_order.get(item["slotId"], 99),
                    item["room"],
                )
            )
        else:
            failure_reason = "; ".join(validation["violations"])
    else:
        failure_reason = (
            precheck_error
            or "No valid timetable exists under the current constraints, room capacities, and time slots. Try adding a day, enabling another room, or relaxing constraints."
        )

    solved = bool(solution is not None and validation["valid"])
    vars_assigned = len(solution) if solved and solution else 0
    remaining_vars = len(active_subjects) - vars_assigned

    stats = {
        "totalSearchNodes": len(engine.tree_nodes),
        "successfulAssignments": engine.successful_assignments,
        "rejectedCandidates": engine.rejected_candidates,
        "backtrackingCount": engine.backtracking_count,
        "constraintChecks": engine.constraint_checks,
        "forwardCheckingOps": engine.forward_checking_ops,
        "variablesAssigned": vars_assigned,
        "remainingVariables": remaining_vars,
        "maxRecursionDepth": engine.max_recursion_depth,
        "executionTimeMs": elapsed_ms,
    }

    timetable_payload = {
        "generatedAt": datetime.now(timezone.utc).isoformat() if solved else None,
        "solved": solved,
        "schedule": schedule if solved else [],
        "validation": validation,
    }

    solver_payload = {
        "initialized": True,
        "solved": solved,
        "failureReason": failure_reason,
        "currentStep": len(engine.events),
        "totalSteps": len(engine.events),
        "events": engine.events,
        "treeNodes": engine.tree_nodes,
        "stats": stats,
    }

    return {
        "solved": solved,
        "failureReason": failure_reason,
        "timetable": timetable_payload,
        "solverState": solver_payload,
    }


def reset_solver_state(active_subject_count: int) -> Dict[str, Any]:
    return {
        "initialized": False,
        "solved": False,
        "failureReason": None,
        "currentStep": 0,
        "totalSteps": 0,
        "events": [],
        "treeNodes": [],
        "stats": {
            "totalSearchNodes": 0,
            "successfulAssignments": 0,
            "rejectedCandidates": 0,
            "backtrackingCount": 0,
            "constraintChecks": 0,
            "forwardCheckingOps": 0,
            "variablesAssigned": 0,
            "remainingVariables": active_subject_count,
            "maxRecursionDepth": 0,
            "executionTimeMs": 0,
        },
    }
