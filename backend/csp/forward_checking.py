from typing import Dict, List, Optional, Tuple, Any


def apply_forward_checking(
    assigned_subject: Dict[str, Any],
    candidate: Tuple[str, str, str],
    unassigned_ids: List[str],
    domains: Dict[str, List[Tuple[str, str, str]]],
    assignment: Dict[str, Tuple[str, str, str]],
    subjects_by_id: Dict[str, Dict[str, Any]],
    rooms_by_id: Dict[str, Dict[str, Any]],
    config: Dict[str, Any],
) -> Tuple[bool, Dict[str, List[Tuple[str, str, str]]], int, Optional[str], str]:
    """
    Forward Checking:
    After assigning `candidate = (day, slot_id, room_id)` to `assigned_subject`,
    prune inconsistent values from all unassigned subjects' domains.
    Also detects domain wipeouts (empty remaining legal domain).
    Returns: (ok, new_domains, fc_ops_count, wipeout_subject_name, explanation)
    """
    day, slot_id, room_id = candidate
    constraints = config.get("constraints", {})
    max_per_day = int(config.get("maxExamsPerGroupPerDay", 2))

    # Deep copy domains so backtracking cleanly restores previous state
    new_domains: Dict[str, List[Tuple[str, str, str]]] = {
        k: list(v) for k, v in domains.items()
    }
    fc_ops = 0
    total_pruned = 0
    pruned_summary: List[str] = []

    # Count exams already scheduled for assigned_subject's group on `day` (including this assignment)
    group_day_count = sum(
        1
        for sid, (d, _, _) in assignment.items()
        if subjects_by_id[sid]["group"] == assigned_subject["group"] and d == day
    )

    for other_id in unassigned_ids:
        other_sub = subjects_by_id[other_id]
        kept: List[Tuple[str, str, str]] = []
        pruned_for_other = 0

        for val in new_domains[other_id]:
            fc_ops += 1
            v_day, v_slot_id, v_room_id = val
            remove = False

            # 1. Room Conflict pruning
            if constraints.get("noRoomConflict", True):
                if v_day == day and v_slot_id == slot_id and v_room_id == room_id:
                    remove = True

            # 2. Student Group Clash pruning
            if not remove and constraints.get("noGroupClash", True):
                if (
                    other_sub["group"] == assigned_subject["group"]
                    and v_day == day
                    and v_slot_id == slot_id
                ):
                    remove = True

            # 3. Max Exams Per Group Per Day pruning
            if not remove and constraints.get("maxExamsPerDay", True):
                if (
                    other_sub["group"] == assigned_subject["group"]
                    and v_day == day
                    and group_day_count >= max_per_day
                ):
                    remove = True

            if remove:
                pruned_for_other += 1
                total_pruned += 1
            else:
                kept.append(val)

        new_domains[other_id] = kept
        if pruned_for_other > 0:
            pruned_summary.append(f"{other_sub['name']} (-{pruned_for_other})")

        # Check for domain wipeout: either domain is empty OR no capacity-valid value remains
        has_legal_remaining = any(
            (
                not constraints.get("roomCapacity", True)
                or rooms_by_id[r]["capacity"] >= other_sub["students"]
            )
            for (_, _, r) in kept
        )
        if len(kept) == 0 or not has_legal_remaining:
            reason = (
                f"Domain wipeout detected for {other_sub['name']}: "
                f"0 legal values remain after pruning [{', '.join(pruned_summary) or 'constraints'}]."
            )
            return False, new_domains, fc_ops, other_sub["name"], reason

    if total_pruned > 0:
        explanation = f"Pruned {total_pruned} conflicting value(s): {', '.join(pruned_summary)}."
    else:
        explanation = "No conflicting values required pruning in remaining domains."

    return True, new_domains, fc_ops, None, explanation
