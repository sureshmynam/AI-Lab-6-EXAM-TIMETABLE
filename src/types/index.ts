export interface TimeSlot {
  id: string;
  label: string;
  time: string;
  enabled: boolean;
}

export interface ConstraintsConfig {
  noRoomConflict: boolean;
  noGroupClash: boolean;
  roomCapacity: boolean;
  assignOnce: boolean;
  maxExamsPerDay: boolean;
  validTimeSlots: boolean;
}

export interface HeuristicsConfig {
  useMRV: boolean;
  useForwardChecking: boolean;
  executionSpeedMs: number;
}

export interface ExamConfig {
  selectedDays: string[];
  allDays: string[];
  timeSlots: TimeSlot[];
  maxExamsPerGroupPerDay: number;
  studentGroups: string[];
  constraints: ConstraintsConfig;
  heuristics: HeuristicsConfig;
}

export interface Subject {
  id: string;
  name: string;
  code: string;
  students: number;
  duration: string;
  group: string;
  enabled: boolean;
}

export interface Room {
  id: string;
  name: string;
  capacity: number;
  building: string;
  enabled: boolean;
}

export interface TimetableEntry {
  subjectId: string;
  subject: string;
  code: string;
  group: string;
  students: number;
  duration: string;
  day: string;
  slotId: string;
  slot: string;
  time: string;
  roomId: string;
  room: string;
  roomCapacity: number;
}

export interface TimetableData {
  generatedAt: string | null;
  solved: boolean;
  schedule: TimetableEntry[];
  validation: {
    valid: boolean;
    violations: string[];
  };
}

export type SolverEventType =
  | 'MRV_SELECT'
  | 'ASSIGN'
  | 'REJECT'
  | 'FORWARD_CHECK'
  | 'BACKTRACK'
  | 'SOLUTION_FOUND';

export interface SolverEvent {
  step: number;
  type: SolverEventType;
  subjectId: string;
  subject: string;
  day: string;
  slot: string;
  time: string;
  room: string;
  explanation: string;
  depth: number;
  nodeId: string;
  parentNodeId: string | null;
  domainSizes: Record<string, number>;
}

export type TreeNodeStatus =
  | 'root'
  | 'assigned'
  | 'rejected'
  | 'backtracked'
  | 'solution';

export interface SearchTreeNode {
  id: string;
  parentId: string | null;
  label: string;
  subject: string;
  assignment: {
    day: string;
    slot: string;
    room: string;
  } | null;
  status: TreeNodeStatus;
  depth: number;
  step: number;
  backtrackStep?: number;
  reason: string;
}

export interface SolverStats {
  totalSearchNodes: number;
  successfulAssignments: number;
  rejectedCandidates: number;
  backtrackingCount: number;
  constraintChecks: number;
  forwardCheckingOps: number;
  variablesAssigned: number;
  remainingVariables: number;
  maxRecursionDepth: number;
  executionTimeMs: number;
}

export interface SolverState {
  initialized: boolean;
  solved: boolean;
  failureReason: string | null;
  currentStep: number;
  totalSteps: number;
  events: SolverEvent[];
  treeNodes: SearchTreeNode[];
  stats: SolverStats;
}

export interface GenerateResponse {
  solved: boolean;
  failureReason: string | null;
  timetable: TimetableData;
  solverState: SolverState;
}
