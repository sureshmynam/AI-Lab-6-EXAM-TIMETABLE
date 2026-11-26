import {useMemo, useState} from 'react';
import {Check, Pencil, Plus, Search, Trash2, Users, X} from 'lucide-react';
import {ConfirmDialog} from '../components/ConfirmDialog';
import {useAppData} from '../hooks/useAppData';
import type {Subject} from '../types';

export function SubjectsPage() {
  const {
    config,
    subjects,
    loading,
    addSubject,
    updateSubject,
    deleteSubject,
    updateConfig,
  } = useAppData();

  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Subject>>({});
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);

  const [newSubject, setNewSubject] = useState({
    name: '',
    code: '',
    students: 35,
    duration: '3 Hours',
    group: 'BCA Sem 5',
  });
  const [newGroupName, setNewGroupName] = useState('');

  const allGroups = useMemo(() => {
    const set = new Set<string>(config?.studentGroups || []);
    subjects.forEach((s) => set.add(s.group));
    return Array.from(set);
  }, [config, subjects]);

  const filtered = useMemo(() => {
    return subjects.filter((s) => {
      const matchesGroup = groupFilter === 'ALL' || s.group === groupFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.group.toLowerCase().includes(q);
      return matchesGroup && matchesSearch;
    });
  }, [subjects, groupFilter, search]);

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubject.name.trim() || !newSubject.group.trim()) return;
    const created = await addSubject({
      name: newSubject.name.trim(),
      code: newSubject.code.trim() || `EX-${subjects.length + 501}`,
      students: Math.max(1, Number(newSubject.students) || 30),
      duration: newSubject.duration.trim() || '3 Hours',
      group: newSubject.group.trim(),
      enabled: true,
    });
    if (created) {
      setNewSubject({
        name: '',
        code: '',
        students: 35,
        duration: '3 Hours',
        group: newSubject.group,
      });
    }
  };

  const handleAddGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed || !config) return;
    if (!config.studentGroups.includes(trimmed)) {
      await updateConfig({studentGroups: [...config.studentGroups, trimmed]});
    }
    setNewGroupName('');
  };

  const startEdit = (sub: Subject) => {
    setEditingId(sub.id);
    setEditForm({...sub});
  };

  const saveEdit = async () => {
    if (!editingId) return;
    await updateSubject(editingId, editForm);
    setEditingId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Subject Configuration
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage CSP decision variables, student enrollments, durations, and student groups.
          </p>
        </div>
      </div>

      {/* Add Subject & Student Group Manager */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleAddSubject}
          className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2"
        >
          <h2 className="text-sm font-semibold text-slate-900">Add New Subject</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600">Subject Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Cloud Computing"
                value={newSubject.name}
                onChange={(e) => setNewSubject({...newSubject, name: e.target.value})}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Students</label>
              <input
                type="number"
                min={1}
                required
                value={newSubject.students}
                onChange={(e) =>
                  setNewSubject({...newSubject, students: Number(e.target.value)})
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Duration</label>
              <input
                type="text"
                value={newSubject.duration}
                onChange={(e) => setNewSubject({...newSubject, duration: e.target.value})}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">Student Group</label>
              <select
                value={newSubject.group}
                onChange={(e) => setNewSubject({...newSubject, group: e.target.value})}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              >
                {allGroups.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <div className="w-40">
              <input
                type="text"
                placeholder="Code (optional)"
                value={newSubject.code}
                onChange={(e) => setNewSubject({...newSubject, code: e.target.value})}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs focus:border-blue-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Add Subject</span>
            </button>
          </div>
        </form>

        <form onSubmit={handleAddGroup} className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-semibold text-slate-900">Student Groups</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Groups prevent simultaneous exam clashes for shared student cohorts.
          </p>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              placeholder="New group (e.g. MSc AI)"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg border border-slate-200 bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              Add
            </button>
          </div>
          <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
            {allGroups.map((g, idx) => (
              <span key={g}>
                {g}
                {idx < allGroups.length - 1 && <span className="ml-3 text-slate-300">·</span>}
              </span>
            ))}
          </div>
        </form>
      </div>

      {/* Editable Subjects Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search subjects or codes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {['ALL', ...allGroups].map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setGroupFilter(grp)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  groupFilter === grp
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {grp === 'ALL' ? 'All Groups' : grp}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="space-y-2">
            {Array.from({length: 5}).map((_, i) => (
              <div key={i} className="h-11 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">No subjects match this filter</p>
            <p className="mt-1 text-xs text-slate-500">
              Clear your search filter or add a new subject above.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-3">Active</th>
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3">Subject</th>
                  <th className="py-2.5 px-3">Student Group</th>
                  <th className="py-2.5 px-3 text-right">Students</th>
                  <th className="py-2.5 px-3">Duration</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((sub) => {
                  const isEditing = editingId === sub.id;
                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3">
                        <input
                          type="checkbox"
                          checked={sub.enabled}
                          onChange={() => updateSubject(sub.id, {enabled: !sub.enabled})}
                          className="h-4 w-4 rounded border-slate-300 text-blue-600"
                          aria-label={`Toggle ${sub.name}`}
                        />
                      </td>
                      <td className="py-3 px-3 font-mono text-xs text-slate-500">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editForm.code || ''}
                            onChange={(e) => setEditForm({...editForm, code: e.target.value})}
                            className="w-20 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                          />
                        ) : (
                          sub.code
                        )}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editForm.name || ''}
                            onChange={(e) => setEditForm({...editForm, name: e.target.value})}
                            className="w-full min-w-[180px] rounded border border-slate-300 px-2 py-1 text-sm"
                          />
                        ) : (
                          sub.name
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        {isEditing ? (
                          <select
                            value={editForm.group || ''}
                            onChange={(e) => setEditForm({...editForm, group: e.target.value})}
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-sm"
                          >
                            {allGroups.map((g) => (
                              <option key={g} value={g}>
                                {g}
                              </option>
                            ))}
                          </select>
                        ) : (
                          sub.group
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {isEditing ? (
                          <input
                            type="number"
                            min={1}
                            value={editForm.students ?? 30}
                            onChange={(e) =>
                              setEditForm({...editForm, students: Number(e.target.value)})
                            }
                            className="w-20 rounded border border-slate-300 px-2 py-1 text-right font-mono text-sm"
                          />
                        ) : (
                          sub.students
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editForm.duration || ''}
                            onChange={(e) => setEditForm({...editForm, duration: e.target.value})}
                            className="w-24 rounded border border-slate-300 px-2 py-1 text-sm"
                          />
                        ) : (
                          sub.duration
                        )}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        {isEditing ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={saveEdit}
                              className="rounded-md bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                              aria-label="Save changes"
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
                              onClick={() => startEdit(sub)}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                              aria-label={`Edit ${sub.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(sub)}
                              className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                              aria-label={`Delete ${sub.name}`}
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
        title="Delete Subject"
        description={`Remove "${deleteTarget?.name}" from the examination variable set? This updates JSON storage immediately.`}
        confirmLabel="Delete Subject"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (deleteTarget) {
            await deleteSubject(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
      />
    </div>
  );
}
