import {useMemo, useState} from 'react';
import {AlertTriangle, Check, Pencil, Plus, Trash2, X} from 'lucide-react';
import {ConfirmDialog} from '../components/ConfirmDialog';
import {useAppData} from '../hooks/useAppData';
import type {Room} from '../types';

export function RoomsPage() {
  const {rooms, subjects, loading, addRoom, updateRoom, deleteRoom} = useAppData();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Room>>({});
  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null);
  const [newRoom, setNewRoom] = useState({
    name: '',
    capacity: 45,
    building: 'Academic Block I',
  });

  const activeSubjects = useMemo(() => subjects.filter((s) => s.enabled), [subjects]);
  const activeRooms = useMemo(() => rooms.filter((r) => r.enabled), [rooms]);
  const largestSubject = useMemo(() => {
    if (activeSubjects.length === 0) return null;
    return activeSubjects.reduce((max, s) => (s.students > max.students ? s : max));
  }, [activeSubjects]);
  const maxEnabledCapacity = useMemo(
    () => activeRooms.reduce((max, r) => Math.max(max, r.capacity), 0),
    [activeRooms],
  );

  const capacityInsufficient =
    largestSubject !== null && activeRooms.length > 0 && maxEnabledCapacity < largestSubject.students;

  const handleAddRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoom.name.trim()) return;
    const created = await addRoom({
      name: newRoom.name.trim(),
      capacity: Math.max(1, Number(newRoom.capacity) || 30),
      building: newRoom.building.trim() || 'Academic Block I',
      enabled: true,
    });
    if (created) {
      setNewRoom({name: '', capacity: 45, building: 'Academic Block I'});
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Room Management</h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure examination halls, seating capacities, and active availability for CSP domains.
        </p>
      </div>

      {capacityInsufficient && largestSubject && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Capacity Warning</p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
              {largestSubject.name} has {largestSubject.students} students, which exceeds the
              largest enabled room ({maxEnabledCapacity} seats). The Room Capacity constraint will
              prevent scheduling unless a larger room is enabled or capacity is increased.
            </p>
          </div>
        </div>
      )}

      {/* Add Room Form */}
      <form onSubmit={handleAddRoom} className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Add Examination Room</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-600">Room Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Room D"
              value={newRoom.name}
              onChange={(e) => setNewRoom({...newRoom, name: e.target.value})}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Seating Capacity</label>
            <input
              type="number"
              min={1}
              required
              value={newRoom.capacity}
              onChange={(e) => setNewRoom({...newRoom, capacity: Number(e.target.value)})}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600">Building / Wing</label>
            <input
              type="text"
              value={newRoom.building}
              onChange={(e) => setNewRoom({...newRoom, building: e.target.value})}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Add Room</span>
            </button>
          </div>
        </div>
      </form>

      {/* Rooms Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        {loading ? (
          <div className="space-y-2">
            {Array.from({length: 3}).map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : rooms.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">No examination rooms configured</p>
            <p className="mt-1 text-xs text-slate-500">Add a room above to define CSP domains.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-3">Enabled</th>
                  <th className="py-2.5 px-3">Room Name</th>
                  <th className="py-2.5 px-3">Building</th>
                  <th className="py-2.5 px-3 text-right">Capacity</th>
                  <th className="py-2.5 px-3">Eligible Subjects</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rooms.map((room) => {
                  const isEditing = editingId === room.id;
                  const eligibleCount = activeSubjects.filter(
                    (s) => s.students <= room.capacity,
                  ).length;

                  return (
                    <tr key={room.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <input
                          type="checkbox"
                          checked={room.enabled}
                          onChange={() => updateRoom(room.id, {enabled: !room.enabled})}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600"
                          aria-label={`Toggle ${room.name}`}
                        />
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editForm.name || ''}
                            onChange={(e) => setEditForm({...editForm, name: e.target.value})}
                            className="w-36 rounded border border-slate-300 px-2 py-1 text-sm"
                          />
                        ) : (
                          room.name
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editForm.building || ''}
                            onChange={(e) => setEditForm({...editForm, building: e.target.value})}
                            className="w-44 rounded border border-slate-300 px-2 py-1 text-sm"
                          />
                        ) : (
                          room.building
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                        {isEditing ? (
                          <input
                            type="number"
                            min={1}
                            value={editForm.capacity ?? 30}
                            onChange={(e) =>
                              setEditForm({...editForm, capacity: Number(e.target.value)})
                            }
                            className="w-24 rounded border border-slate-300 px-2 py-1 text-right font-mono text-sm"
                          />
                        ) : (
                          `${room.capacity} seats`
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 tabular-nums">
                        Fits {eligibleCount} / {activeSubjects.length} active subjects
                      </td>
                      <td className="py-3 pl-3 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await updateRoom(room.id, editForm);
                                setEditingId(null);
                              }}
                              className="rounded-md bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                              aria-label="Save room"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                              aria-label="Cancel editing"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(room.id);
                                setEditForm({...room});
                              }}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              aria-label={`Edit ${room.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(room)}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${room.name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Room"
        description={`Remove "${deleteTarget?.name}" from available examination rooms?`}
        confirmLabel="Delete Room"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteRoom(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
