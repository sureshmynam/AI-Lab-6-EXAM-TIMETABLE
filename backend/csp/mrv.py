from typing import Dict, List, Tuple, Any
from .constraints import check_consistency


def count_legal_values(
    subject: Dict[str, Any],
    domain: List[Tuple[str, str, str]],
    assignment: Dict[str, Tuple[str, str, str]],
    subjects_by_id: Dict[str, Dict[str, Any]],
    rooms_by_id: Dict[str, Dict[str, Any]],
    config: Dict[str, Any],
) -> Tuple[int, int]:
    """Count legal values in `domain` that satisfy all enabled constraints."""
    legal = 0
    checks = 0
    for candidate in domain:
        ok, _, _, c = check_consistency(
            subject, candidate, assignment, subjects_by_id, rooms_by_id, config
        )
        checks += c
        if ok:
            legal += 1
    return legal, checks


def select_unassigned_variable(
    unassigned_ids: List[str],
    domains: Dict[str, List[Tuple[str, str, str]]],
    assignment: Dict[str, Tuple[str, str, str]],
    subjects_by_id: Dict[str, Dict[str, Any]],
    rooms_by_id: Dict[str, Dict[str, Any]],
    config: Dict[str, Any],
    use_mrv: bool = True,
) -> Tuple[str, Dict[str, int], str, int]:
    """
    Minimum Remaining Values (MRV) heuristic.
    Selects the unassigned variable with the smallest number of remaining legal values.
    Returns: (selected_subject_id, domain_counts_by_name, explanation, checks_performed)
    """
    total_checks = 0
    legal_counts_by_id: Dict[str, int] = {}
    domain_counts_by_name: Dict[str, int] = {}

    for sub_id in unassigned_ids:
        sub = subjects_by_id[sub_id]
        legal, c = count_legal_values(
            sub, domains[sub_id], assignment, subjects_by_id, rooms_by_id, config
        )
        total_checks += c
        legal_counts_by_id[sub_id] = legal
        domain_counts_by_name[sub["name"]] = legal

    if not use_mrv:
        selected_id = unassigned_ids[0]
        selected = subjects_by_id[selected_id]
        explanation = (
            f"Sequential selection picked {selected['name']} "
            f"({legal_counts_by_id[selected_id]} legal values remaining)."
        )
        return selected_id, domain_counts_by_name, explanation, total_checks

    # Tie-breaker: fewest legal values -> most students -> original order
    selected_id = min(
        unassigned_ids,
        key=lambda sid: (
            legal_counts_by_id[sid],
            -subjects_by_id[sid]["students"],
            unassigned_ids.index(sid),
        ),
    )
    selected = subjects_by_id[selected_id]
    summary = ", ".join(
        f"{subjects_by_id[sid]['name'].split('(')[0].strip()}: {legal_counts_by_id[sid]}"
        for sid in unassigned_ids
    )
    explanation = (
        f"MRV selected {selected['name']} with fewest remaining legal values "
        f"({legal_counts_by_id[selected_id]}). Legal domain sizes -> [{summary}]."
    )
    return selected_id, domain_counts_by_name, explanation, total_checks
