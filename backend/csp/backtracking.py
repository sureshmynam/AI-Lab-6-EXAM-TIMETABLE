from typing import Dict, List, Optional, Tuple, Any
from .constraints import check_consistency
from .mrv import select_unassigned_variable, count_legal_values
from .forward_checking import apply_forward_checking


MAX_TRACE_EVENTS = 2500


class BacktrackingEngine:
    def __init__(
        self,
        active_subjects: List[Dict[str, Any]],
        active_rooms: List[Dict[str, Any]],
        config: Dict[str, Any],
    ) -> None:
        self.active_subjects = active_subjects
        self.active_rooms = active_rooms
        self.config = config
        self.subjects_by_id = {s["id"]: s for s in active_subjects}
        self.rooms_by_id = {r["id"]: r for r in active_rooms}
        self.slots_by_id = {s["id"]: s for s in config.get("timeSlots", [])}

        heuristics = config.get("heuristics", {})
        self.use_mrv = bool(heuristics.get("useMRV", True))
        self.use_fc = bool(heuristics.get("useForwardChecking", True))

        self.events: List[Dict[str, Any]] = []
        self.tree_nodes: List[Dict[str, Any]] = [
            {
                "id": "node-0",
                "parentId": None,
                "label": "Initial CSP",
                "subject": "Root",
                "assignment": None,
                "status": "root",
                "depth": 0,
                "step": 0,
                "reason": f"{len(active_subjects)} subject variable(s), {len(active_rooms)} room(s).",
            }
        ]
        self.node_counter = 1
        self.step_counter = 0

        # Real execution stats
        self.constraint_checks = 0
        self.forward_checking_ops = 0
        self.successful_assignments = 0
        self.rejected_candidates = 0
        self.backtracking_count = 0
        self.max_recursion_depth = 0
        self.trace_truncated = False

    def _next_node_id(self) -> str:
        nid = f"node-{self.node_counter}"
        self.node_counter += 1
        return nid

    def _slot_label(self, slot_id: str) -> str:
        slot = self.slots_by_id.get(slot_id)
        return slot["label"] if slot else slot_id

    def _slot_time(self, slot_id: str) -> str:
        slot = self.slots_by_id.get(slot_id)
        return slot["time"] if slot else ""

    def _domain_snapshot(
        self,
        domains: Dict[str, List[Tuple[str, str, str]]],
        assignment: Dict[str, Tuple[str, str, str]],
    ) -> Dict[str, int]:
        snap: Dict[str, int] = {}
        for sub in self.active_subjects:
            sid = sub["id"]
            if sid in assignment:
                snap[sub["name"]] = 1
            else:
                legal, c = count_legal_values(
                    sub,
                    domains[sid],
                    assignment,
                    self.subjects_by_id,
                    self.rooms_by_id,
                    self.config,
                )
                self.constraint_checks += c
                snap[sub["name"]] = legal
        return snap

    def _record_event(
        self,
        event_type: str,
        subject_id: str,
        subject_name: str,
        day: str,
        slot: str,
        time_str: str,
        room: str,
        explanation: str,
        depth: int,
        node_id: str,
        parent_node_id: Optional[str],
        domain_sizes: Dict[str, int],
    ) -> int:
        self.step_counter += 1
        if len(self.events) < MAX_TRACE_EVENTS:
            self.events.append(
                {
                    "step": self.step_counter,
                    "type": event_type,
                    "subjectId": subject_id,
                    "subject": subject_name,
                    "day": day,
                    "slot": slot,
                    "time": time_str,
                    "room": room,
                    "explanation": explanation,
                    "depth": depth,
                    "nodeId": node_id,
                    "parentNodeId": parent_node_id,
                    "domainSizes": domain_sizes,
                }
            )
        else:
            self.trace_truncated = True
        return self.step_counter

    def solve(
        self, initial_domains: Dict[str, List[Tuple[str, str, str]]]
    ) -> Optional[Dict[str, Tuple[str, str, str]]]:
        return self._backtrack({}, initial_domains, depth=0, parent_node_id="node-0")

    def _backtrack(
        self,
        assignment: Dict[str, Tuple[str, str, str]],
        domains: Dict[str, List[Tuple[str, str, str]]],
        depth: int,
        parent_node_id: str,
    ) -> Optional[Dict[str, Tuple[str, str, str]]]:
        if depth > self.max_recursion_depth:
            self.max_recursion_depth = depth

        # Base case: all variables assigned
        if len(assignment) == len(self.active_subjects):
            snap = {s["name"]: 1 for s in self.active_subjects}
            sol_node_id = self._next_node_id()
            self.tree_nodes.append(
                {
                    "id": sol_node_id,
                    "parentId": parent_node_id,
                    "label": "Solution Found",
                    "subject": "All Subjects",
                    "assignment": None,
                    "status": "solution",
                    "depth": depth,
                    "step": self.step_counter + 1,
                    "reason": f"Complete valid timetable found for all {len(self.active_subjects)} subjects.",
                }
            )
            self._record_event(
                event_type="SOLUTION_FOUND",
                subject_id="",
                subject_name="All Subjects",
                day="-",
                slot="-",
                time_str="-",
                room="-",
                explanation=f"Valid schedule verified for all {len(self.active_subjects)} examination(s).",
                depth=depth,
                node_id=sol_node_id,
                parent_node_id=parent_node_id,
                domain_sizes=snap,
            )
            return dict(assignment)

        unassigned_ids = [
            s["id"] for s in self.active_subjects if s["id"] not in assignment
        ]

        selected_id, domain_counts, mrv_explanation, mrv_checks = select_unassigned_variable(
            unassigned_ids,
            domains,
            assignment,
            self.subjects_by_id,
            self.rooms_by_id,
            self.config,
            use_mrv=self.use_mrv,
        )
        self.constraint_checks += mrv_checks
        subject = self.subjects_by_id[selected_id]

        # Include assigned subjects as 1 in snapshot
        full_snap = {
            self.subjects_by_id[sid]["name"]: (
                1 if sid in assignment else domain_counts.get(self.subjects_by_id[sid]["name"], 0)
            )
            for sid in self.subjects_by_id
        }

        self._record_event(
            event_type="MRV_SELECT",
            subject_id=selected_id,
            subject_name=subject["name"],
            day="-",
            slot="-",
            time_str="-",
            room="-",
            explanation=mrv_explanation,
            depth=depth + 1,
            node_id=parent_node_id,
            parent_node_id=parent_node_id,
            domain_sizes=full_snap,
        )

        # If MRV reports 0 legal values immediately, dead end
        if domain_counts.get(subject["name"], 0) == 0 and len(domains[selected_id]) == 0:
            return None

        # Try each candidate in subject's current domain
        for candidate in domains[selected_id]:
            day, slot_id, room_id = candidate
            slot_label = self._slot_label(slot_id)
            slot_time = self._slot_time(slot_id)
            room_name = self.rooms_by_id[room_id]["name"]

            ok, violated, reason, checks = check_consistency(
                subject,
                candidate,
                assignment,
                self.subjects_by_id,
                self.rooms_by_id,
                self.config,
            )
            self.constraint_checks += checks

            if not ok:
                self.rejected_candidates += 1
                rej_node_id = self._next_node_id()
                if len(self.tree_nodes) < MAX_TRACE_EVENTS:
                    self.tree_nodes.append(
                        {
                            "id": rej_node_id,
                            "parentId": parent_node_id,
                            "label": f"{subject['code']} -> {day[:3]} · {slot_label} · {room_name}",
                            "subject": subject["name"],
                            "assignment": {"day": day, "slot": slot_label, "room": room_name},
                            "status": "rejected",
                            "depth": depth + 1,
                            "step": self.step_counter + 1,
                            "reason": f"[{violated}] {reason}",
                        }
                    )
                self._record_event(
                    event_type="REJECT",
                    subject_id=selected_id,
                    subject_name=subject["name"],
                    day=day,
                    slot=slot_label,
                    time_str=slot_time,
                    room=room_name,
                    explanation=f"Rejected ({violated}): {reason}",
                    depth=depth + 1,
                    node_id=rej_node_id,
                    parent_node_id=parent_node_id,
                    domain_sizes=full_snap,
                )
                continue

            # Assign candidate
            assignment[selected_id] = candidate
            self.successful_assignments += 1
            assign_node_id = self._next_node_id()
            if len(self.tree_nodes) < MAX_TRACE_EVENTS:
                self.tree_nodes.append(
                    {
                        "id": assign_node_id,
                        "parentId": parent_node_id,
                        "label": f"{subject['code']} -> {day[:3]} · {slot_label} · {room_name}",
                        "subject": subject["name"],
                        "assignment": {"day": day, "slot": slot_label, "room": room_name},
                        "status": "assigned",
                        "depth": depth + 1,
                        "step": self.step_counter + 1,
                        "reason": f"Assigned {subject['name']} ({subject['students']} students, {subject['group']}) to {room_name}.",
                    }
                )
            self._record_event(
                event_type="ASSIGN",
                subject_id=selected_id,
                subject_name=subject["name"],
                day=day,
                slot=slot_label,
                time_str=slot_time,
                room=room_name,
                explanation=f"Assigned {subject['name']} ({subject['group']}, {subject['students']} students) -> {day}, {slot_label}, {room_name}.",
                depth=depth + 1,
                node_id=assign_node_id,
                parent_node_id=parent_node_id,
                domain_sizes=full_snap,
            )

            # Forward Checking
            remaining_ids = [uid for uid in unassigned_ids if uid != selected_id]
            next_domains = domains
            fc_ok = True
            fc_reason = ""

            if self.use_fc and len(remaining_ids) > 0:
                fc_ok, next_domains, fc_ops, wipeout_sub, fc_reason = apply_forward_checking(
                    subject,
                    candidate,
                    remaining_ids,
                    domains,
                    assignment,
                    self.subjects_by_id,
                    self.rooms_by_id,
                    self.config,
                )
                self.forward_checking_ops += fc_ops
                fc_snap = self._domain_snapshot(next_domains, assignment)
                self._record_event(
                    event_type="FORWARD_CHECK",
                    subject_id=selected_id,
                    subject_name=subject["name"],
                    day=day,
                    slot=slot_label,
                    time_str=slot_time,
                    room=room_name,
                    explanation=fc_reason,
                    depth=depth + 1,
                    node_id=assign_node_id,
                    parent_node_id=parent_node_id,
                    domain_sizes=fc_snap,
                )

            if fc_ok:
                result = self._backtrack(
                    assignment, next_domains, depth=depth + 1, parent_node_id=assign_node_id
                )
                if result is not None:
                    return result

            # Dead end reached -> Backtrack (undo assignment and restore domains)
            del assignment[selected_id]
            self.backtracking_count += 1
            for n in self.tree_nodes:
                if n["id"] == assign_node_id:
                    n["status"] = "backtracked"
                    n["backtrackStep"] = self.step_counter + 1
                    break

            bt_reason = (
                fc_reason
                if not fc_ok
                else f"Subtree search failed after assigning {subject['name']} to {day} {slot_label} {room_name}; undoing assignment."
            )
            self._record_event(
                event_type="BACKTRACK",
                subject_id=selected_id,
                subject_name=subject["name"],
                day=day,
                slot=slot_label,
                time_str=slot_time,
                room=room_name,
                explanation=bt_reason,
                depth=depth + 1,
                node_id=assign_node_id,
                parent_node_id=parent_node_id,
                domain_sizes=full_snap,
            )

        return None
