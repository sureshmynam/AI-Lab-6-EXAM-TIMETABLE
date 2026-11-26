from typing import Dict, List, Optional, Tuple, Any


def check_consistency(
    subject: Dict[str, Any],
    candidate: Tuple[str, str, str],
    assignment: Dict[str, Tuple[str, str, str]],
    subjects_by_id: Dict[str, Dict[str, Any]],
    rooms_by_id: Dict[str, Dict[str, Any]],
    config: Dict[str, Any],
) -> Tuple[bool, Optional[str], str, int]:
    """
    Validate all 6 CSP constraints for assigning `candidate = (day, slot_id, room_id)`
    to `subject` given current `assignment`.
    Returns: (is_consistent, violated_constraint_name, explanation, checks_performed)
    """
    day, slot_id, room_id = candidate
    constraints = config.get("constraints", {})
    checks = 0

    # 6. Valid Time Slots (and valid enabled day/room)
    if constraints.get("validTimeSlots", True):
        checks += 1
        enabled_days = set(config.get("selectedDays", []))
        enabled_slot_ids = {
            s["id"] for s in config.get("timeSlots", []) if s.get("enabled", True)
        }
        if day not in enabled_days or slot_id not in enabled_slot_ids:
            return (
                False,
                "Valid Time Slots",
                f"Slot ({day}, {slot_id}) is not an enabled examination slot.",
                checks,
            )

    # 4. Each Subject Assigned Once
    if constraints.get("assignOnce", True):
        checks += 1
        if subject["id"] in assignment:
            return (
                False,
                "Each Subject Assigned Once",
                f"{subject['name']} already has an assigned slot.",
                checks,
            )

    # 3. Room Capacity
    room = rooms_by_id.get(room_id)
    if room is None:
        return (False, "Room Capacity", f"Room '{room_id}' does not exist.", checks + 1)

    if constraints.get("roomCapacity", True):
        checks += 1
        if room["capacity"] < subject["students"]:
            return (
                False,
                "Room Capacity",
                f"{room['name']} capacity ({room['capacity']}) < {subject['name']} students ({subject['students']}).",
                checks,
            )

    # 1. No Room Conflict & 2. No Student Group Clash & 5. Max Exams Per Group Per Day
    same_group_on_day = 0
    for assigned_sub_id, (a_day, a_slot_id, a_room_id) in assignment.items():
        assigned_sub = subjects_by_id[assigned_sub_id]

        # 1. No Room Conflict
        if constraints.get("noRoomConflict", True):
            checks += 1
            if a_day == day and a_slot_id == slot_id and a_room_id == room_id:
                return (
                    False,
                    "No Room Conflict",
                    f"{room['name']} is already occupied by {assigned_sub['name']} on {day} ({slot_id}).",
                    checks,
                )

        # 2. No Student Group Clash
        if constraints.get("noGroupClash", True):
            checks += 1
            if assigned_sub["group"] == subject["group"] and a_day == day and a_slot_id == slot_id:
                return (
                    False,
                    "No Student Group Clash",
                    f"Group {subject['group']} already has {assigned_sub['name']} scheduled on {day} ({slot_id}).",
                    checks,
                )

        if assigned_sub["group"] == subject["group"] and a_day == day:
            same_group_on_day += 1

    # 5. Maximum Exams Per Group Per Day
    if constraints.get("maxExamsPerDay", True):
        checks += 1
        max_per_day = int(config.get("maxExamsPerGroupPerDay", 2))
        if same_group_on_day >= max_per_day:
            return (
                False,
                "Max Exams Per Group Per Day",
                f"Group {subject['group']} already has {same_group_on_day} exam(s) on {day} (limit: {max_per_day}).",
                checks,
            )

    return (True, None, "All enabled constraints satisfied.", checks)


def validate_complete_timetable(
    assignment: Dict[str, Tuple[str, str, str]],
    active_subjects: List[Dict[str, Any]],
    rooms_by_id: Dict[str, Dict[str, Any]],
    config: Dict[str, Any],
) -> Dict[str, Any]:
    """Independently verify that a completed timetable satisfies every enabled constraint."""
    violations: List[str] = []
    constraints = config.get("constraints", {})
    subjects_by_id = {s["id"]: s for s in active_subjects}

    # Check 4: Each subject assigned once
    if constraints.get("assignOnce", True):
        for s in active_subjects:
            if s["id"] not in assignment:
                violations.append(f"Subject '{s['name']}' was not assigned a slot.")

    seen_room_slots: Dict[Tuple[str, str, str], str] = {}
    seen_group_slots: Dict[Tuple[str, str, str], str] = {}
    group_day_counts: Dict[Tuple[str, str], int] = {}

    enabled_days = set(config.get("selectedDays", []))
    enabled_slots = {s["id"] for s in config.get("timeSlots", []) if s.get("enabled", True)}
    max_per_day = int(config.get("maxExamsPerGroupPerDay", 2))

    for sub_id, (day, slot_id, room_id) in assignment.items():
        sub = subjects_by_id.get(sub_id)
        room = rooms_by_id.get(room_id)
        if not sub or not room:
            violations.append(f"Invalid subject or room reference in assignment for {sub_id}.")
            continue

        if constraints.get("validTimeSlots", True):
            if day not in enabled_days or slot_id not in enabled_slots:
                violations.append(f"Invalid slot ({day}, {slot_id}) for {sub['name']}.")

        if constraints.get("roomCapacity", True):
            if room["capacity"] < sub["students"]:
                violations.append(
                    f"Capacity exceeded: {sub['name']} ({sub['students']}) in {room['name']} ({room['capacity']})."
                )

        if constraints.get("noRoomConflict", True):
            key = (day, slot_id, room_id)
            if key in seen_room_slots:
                violations.append(
                    f"Room conflict in {room['name']} on {day} ({slot_id}) between {seen_room_slots[key]} and {sub['name']}."
                )
            seen_room_slots[key] = sub["name"]

        if constraints.get("noGroupClash", True):
            gkey = (sub["group"], day, slot_id)
            if gkey in seen_group_slots:
                violations.append(
                    f"Group clash for {sub['group']} on {day} ({slot_id}) between {seen_group_slots[gkey]} and {sub['name']}."
                )
            seen_group_slots[gkey] = sub["name"]

        gd_key = (sub["group"], day)
        group_day_counts[gd_key] = group_day_counts.get(gd_key, 0) + 1

    if constraints.get("maxExamsPerDay", True):
        for (group, day), count in group_day_counts.items():
            if count > max_per_day:
                violations.append(
                    f"Group {group} has {count} exams on {day}, exceeding limit of {max_per_day}."
                )

    return {"valid": len(violations) == 0, "violations": violations}
