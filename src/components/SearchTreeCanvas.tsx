import {useMemo, useState} from 'react';
import type {SearchTreeNode, SolverEvent} from '../types';

interface SearchTreeCanvasProps {
  treeNodes: SearchTreeNode[];
  events: SolverEvent[];
  currentStep: number;
}

interface PositionedNode {
  node: SearchTreeNode;
  x: number;
  y: number;
  effectiveStatus: SearchTreeNode['status'];
}

export function SearchTreeCanvas({
  treeNodes,
  events,
  currentStep,
}: SearchTreeCanvasProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const {positioned, edges, activeNodeId, activePathIds, width, height} = useMemo(() => {
    const visibleEvents = events.slice(0, currentStep);
    const lastEvent = visibleEvents[visibleEvents.length - 1] ?? null;
    const currentActiveId = lastEvent?.nodeId ?? 'node-0';

    // Determine visible tree nodes created up to currentStep
    const visibleNodes = treeNodes.filter((n) => n.step <= currentStep);
    const nodeMap = new Map<string, SearchTreeNode>();
    for (const n of visibleNodes) {
      nodeMap.set(n.id, n);
    }

    // Track backtracked nodes only AFTER the backtrack step has occurred
    const backtrackedUpToStep = new Set<string>();
    for (const ev of visibleEvents) {
      if (ev.type === 'BACKTRACK') {
        backtrackedUpToStep.add(ev.nodeId);
      }
    }

    // Build active path from root to activeNodeId
    const activePath = new Set<string>();
    let cursor: string | null = currentActiveId;
    while (cursor && nodeMap.has(cursor)) {
      activePath.add(cursor);
      cursor = nodeMap.get(cursor)?.parentId ?? null;
    }

    // Group visible nodes by depth for clean layered layout
    const byDepth = new Map<number, SearchTreeNode[]>();
    let maxDepth = 0;
    for (const n of visibleNodes) {
      if (n.depth > maxDepth) maxDepth = n.depth;
      const list = byDepth.get(n.depth) || [];
      list.push(n);
      byDepth.set(n.depth, list);
    }

    const nodeWidth = 176;
    const nodeHeight = 56;
    const colGap = 24;
    const rowGap = 64;
    const padX = 32;
    const padY = 28;

    let maxCols = 1;
    byDepth.forEach((arr) => {
      if (arr.length > maxCols) maxCols = arr.length;
    });

    const totalWidth = Math.max(720, maxCols * (nodeWidth + colGap) + padX * 2);
    const totalHeight = Math.max(360, (maxDepth + 1) * (nodeHeight + rowGap) + padY * 2);

    const posMap = new Map<string, PositionedNode>();
    for (let d = 0; d <= maxDepth; d++) {
      const rowNodes = byDepth.get(d) || [];
      const rowSpan = rowNodes.length * nodeWidth + Math.max(0, rowNodes.length - 1) * colGap;
      const startX = (totalWidth - rowSpan) / 2;
      const y = padY + d * (nodeHeight + rowGap);

      rowNodes.forEach((n, idx) => {
        const x = startX + idx * (nodeWidth + colGap);
        let effectiveStatus = n.status;
        if (n.status === 'backtracked' && !backtrackedUpToStep.has(n.id)) {
          effectiveStatus = 'assigned';
        }
        posMap.set(n.id, {node: n, x, y, effectiveStatus});
      });
    }

    const edgeList: Array<{from: PositionedNode; to: PositionedNode; active: boolean}> = [];
    posMap.forEach((childPos) => {
      const pid = childPos.node.parentId;
      if (pid && posMap.has(pid)) {
        const parentPos = posMap.get(pid)!;
        edgeList.push({
          from: parentPos,
          to: childPos,
          active: activePath.has(childPos.node.id) && activePath.has(parentPos.node.id),
        });
      }
    });

    return {
      positioned: Array.from(posMap.values()),
      edges: edgeList,
      activeNodeId: currentActiveId,
      activePathIds: activePath,
      width: totalWidth,
      height: totalHeight,
    };
  }, [treeNodes, events, currentStep]);

  const inspectedNode = useMemo(() => {
    if (selectedNodeId) {
      return positioned.find((p) => p.node.id === selectedNodeId) ?? null;
    }
    return positioned.find((p) => p.node.id === activeNodeId) ?? positioned[0] ?? null;
  }, [positioned, selectedNodeId, activeNodeId]);

  const statusColors: Record<
    SearchTreeNode['status'],
    {fill: string; stroke: string; text: string; badge: string}
  > = {
    root: {
      fill: '#f1f5f9',
      stroke: '#64748b',
      text: '#0f172a',
      badge: 'Root',
    },
    assigned: {
      fill: '#eff6ff',
      stroke: '#2563eb',
      text: '#1e3a8a',
      badge: 'Assigned',
    },
    rejected: {
      fill: '#fef2f2',
      stroke: '#dc2626',
      text: '#991b1b',
      badge: 'Rejected',
    },
    backtracked: {
      fill: '#fffbeb',
      stroke: '#d97706',
      text: '#92400e',
      badge: 'Backtracked',
    },
    solution: {
      fill: '#ecfdf5',
      stroke: '#16a34a',
      text: '#14532d',
      badge: 'Solution',
    },
  };

  if (treeNodes.length === 0) {
    return (
      <div className="flex h-80 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-6 text-center">
        <p className="text-sm font-medium text-slate-700">Search tree is ready to build</p>
        <p className="mt-1 max-w-md text-xs text-slate-500">
          Click Start or Next Step to execute the Python CSP solver and inspect candidate branches,
          rejections, backtracking edges, and the final solution path.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-slate-500 bg-slate-100" />
            Initial CSP
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-blue-600 bg-blue-50" />
            Assigned Branch
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-red-600 bg-red-50" />
            Rejected Candidate
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-amber-600 bg-amber-50" />
            Backtracked
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm border border-emerald-600 bg-emerald-50" />
            Solution Node
          </span>
        </div>
        <span className="font-mono text-slate-500 tabular-nums">
          {positioned.length} / {treeNodes.length} node(s) visible
        </span>
      </div>

      {/* Scrollable Tree Viewport */}
      <div className="overflow-auto rounded-xl border border-slate-200 bg-slate-50/60">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="block min-w-full"
          role="img"
          aria-label="CSP Search Tree"
        >
          {/* Edges */}
          {edges.map(({from, to, active}) => {
            const x1 = from.x + 88;
            const y1 = from.y + 56;
            const x2 = to.x + 88;
            const y2 = to.y;
            const midY = (y1 + y2) / 2;
            const isRejected = to.effectiveStatus === 'rejected';
            const isBacktracked = to.effectiveStatus === 'backtracked';

            return (
              <path
                key={`${from.node.id}-${to.node.id}`}
                d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                fill="none"
                stroke={
                  active
                    ? '#2563eb'
                    : isRejected
                      ? '#fca5a5'
                      : isBacktracked
                        ? '#fcd34d'
                        : '#cbd5e1'
                }
                strokeWidth={active ? 2.5 : 1.5}
                strokeDasharray={isRejected || isBacktracked ? '4 3' : undefined}
              />
            );
          })}

          {/* Nodes */}
          {positioned.map(({node, x, y, effectiveStatus}) => {
            const palette = statusColors[effectiveStatus];
            const isCurrent = node.id === activeNodeId;
            const isOnActivePath = activePathIds.has(node.id);
            const isSelected = node.id === selectedNodeId;

            return (
              <g
                key={node.id}
                transform={`translate(${x}, ${y})`}
                onClick={() => setSelectedNodeId(node.id)}
                className="cursor-pointer"
              >
                {(isCurrent || isSelected) && (
                  <rect
                    x={-3}
                    y={-3}
                    width={182}
                    height={62}
                    rx={11}
                    fill="none"
                    stroke={isCurrent ? '#2563eb' : '#0f172a'}
                    strokeWidth={2}
                  />
                )}
                <rect
                  width={176}
                  height={56}
                  rx={8}
                  fill={palette.fill}
                  stroke={palette.stroke}
                  strokeWidth={isOnActivePath ? 2 : 1.25}
                />
                <text
                  x={10}
                  y={20}
                  fontSize={11}
                  fontWeight={600}
                  fill={palette.text}
                  style={{fontFamily: 'JetBrains Mono, monospace'}}
                >
                  {node.label.length > 23 ? `${node.label.slice(0, 22)}…` : node.label}
                </text>
                <text
                  x={10}
                  y={38}
                  fontSize={10}
                  fill="#475569"
                  style={{fontFamily: 'DM Sans, sans-serif'}}
                >
                  {palette.badge} · Depth {node.depth}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected / Active Node Inspector */}
      {inspectedNode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="font-mono font-semibold text-slate-800">
              {inspectedNode.node.label}
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-600">{inspectedNode.node.reason}</span>
          </div>
          <span className="font-mono text-slate-500 tabular-nums">
            Step #{inspectedNode.node.step}
          </span>
        </div>
      )}
    </div>
  );
}
