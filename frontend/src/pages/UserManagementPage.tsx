import React, { useEffect, useState } from 'react';
import { Plus, RefreshCw, Save, Shield } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { usersApi } from '../api/endpoints';
import { useApp } from '../context/AppContext';
import type { User, UserRole } from '../types';
import { ROLE_LABELS } from '../utils/permissions';

const EMPTY_USER = {
  fullName: '',
  email: '',
  password: '',
  department: 'General',
  jobTitle: 'Team Member',
  role: 'REQUESTER' as UserRole,
  isActive: true,
};

export function UserManagementPage() {
  const { currentUser, addToast } = useApp();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState(EMPTY_USER);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({
    fullName: '',
    email: '',
    department: '',
    jobTitle: '',
  });

  const loadUsers = async () => {
    setLoading(true);
    try {
      setUsers(await usersApi.list());
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Could not load users',
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const createUser = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const created = await usersApi.create(draft);
      setUsers((items) => [...items, created].sort((a, b) => a.fullName.localeCompare(b.fullName)));
      setDraft(EMPTY_USER);
      setCreating(false);
      addToast({ type: 'success', title: 'User created', description: created.email });
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Could not create user',
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    }
  };

  const changeRole = async (user: User, role: UserRole) => {
    try {
      const updated = await usersApi.changeRole(user.id, role);
      setUsers((items) => items.map((item) => (item.id === updated.id ? updated : item)));
      addToast({ type: 'success', title: 'Role updated', description: `${user.fullName} is now ${ROLE_LABELS[role]}.` });
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Could not change role',
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    }
  };

  const changeStatus = async (user: User) => {
    const nextActive = !(user.isActive ?? true);
    try {
      const updated = await usersApi.changeStatus(user.id, nextActive);
      setUsers((items) => items.map((item) => (item.id === updated.id ? updated : item)));
      addToast({
        type: 'success',
        title: nextActive ? 'User activated' : 'User deactivated',
        description: user.fullName,
      });
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Could not update account',
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    }
  };

  const startEdit = (user: User) => {
    setEditingId(user.id);
    setEditDraft({
      fullName: user.fullName,
      email: user.email,
      department: user.department,
      jobTitle: user.jobTitle,
    });
  };

  const saveEdit = async (user: User) => {
    try {
      const updated = await usersApi.update(user.id, editDraft);
      setUsers((items) => items.map((item) => (item.id === updated.id ? updated : item)));
      setEditingId(null);
      addToast({ type: 'success', title: 'User details updated', description: updated.fullName });
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Could not update user',
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    }
  };

  if (!currentUser || currentUser.role !== 'ADMIN') return null;

  return (
    <AppShell
      currentPath="/users"
      breadcrumbs={[{ label: 'Dashboard', path: '/dashboard' }, { label: 'User Management' }]}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--td-ink)]">User Management</h1>
            <p className="mt-1 text-sm text-[var(--td-ink-secondary)]">
              Create accounts and control roles and access.
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => void loadUsers()} className="nb-btn nb-btn-secondary" disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button type="button" onClick={() => setCreating((value) => !value)} className="nb-btn nb-btn-primary">
              <Plus className="h-4 w-4" />
              Create User
            </button>
          </div>
        </div>

        {creating && (
          <form onSubmit={createUser} className="nb-card p-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {([
              ['fullName', 'Full name', 'text'],
              ['email', 'Email', 'email'],
              ['password', 'Temporary password', 'password'],
              ['department', 'Department', 'text'],
              ['jobTitle', 'Job title', 'text'],
            ] as const).map(([key, label, type]) => (
              <label key={key} className="space-y-1.5">
                <span className="nb-label">{label}</span>
                <input
                  className="nb-input"
                  type={type}
                  value={draft[key]}
                  onChange={(event) => setDraft((value) => ({ ...value, [key]: event.target.value }))}
                  required
                />
              </label>
            ))}
            <label className="space-y-1.5">
              <span className="nb-label">Role</span>
              <select
                className="nb-input"
                value={draft.role}
                onChange={(event) => setDraft((value) => ({ ...value, role: event.target.value as UserRole }))}
              >
                <option value="REQUESTER">Requester</option>
                <option value="SUPPORT_AGENT">Support Agent</option>
                <option value="ADMIN">Admin</option>
              </select>
            </label>
            <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
              <button type="submit" className="nb-btn nb-btn-primary">
                <Save className="h-4 w-4" />
                Save User
              </button>
            </div>
          </form>
        )}

        <section className="nb-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-2 border-[var(--td-border)] text-left">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-b border-[var(--td-border)]">
                  <td className="px-4 py-3">
                    {editingId === user.id ? (
                      <div className="grid gap-2 min-w-56">
                        <input
                          className="nb-input py-1"
                          aria-label="Full name"
                          value={editDraft.fullName}
                          onChange={(event) => setEditDraft((value) => ({ ...value, fullName: event.target.value }))}
                        />
                        <input
                          className="nb-input py-1"
                          aria-label="Email"
                          type="email"
                          value={editDraft.email}
                          onChange={(event) => setEditDraft((value) => ({ ...value, email: event.target.value }))}
                        />
                      </div>
                    ) : (
                      <>
                        <p className="font-bold">{user.fullName}</p>
                        <p className="text-xs text-[var(--td-ink-secondary)]">{user.email}</p>
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      className="nb-input py-1"
                      value={user.role}
                      disabled={user.id === currentUser.id}
                      onChange={(event) => void changeRole(user, event.target.value as UserRole)}
                    >
                      <option value="REQUESTER">Requester</option>
                      <option value="SUPPORT_AGENT">Support Agent</option>
                      <option value="ADMIN">Admin</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    {editingId === user.id ? (
                      <div className="grid gap-2 min-w-40">
                        <input
                          className="nb-input py-1"
                          aria-label="Department"
                          value={editDraft.department}
                          onChange={(event) => setEditDraft((value) => ({ ...value, department: event.target.value }))}
                        />
                        <input
                          className="nb-input py-1"
                          aria-label="Job title"
                          value={editDraft.jobTitle}
                          onChange={(event) => setEditDraft((value) => ({ ...value, jobTitle: event.target.value }))}
                        />
                      </div>
                    ) : (
                      user.department
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={user.id === currentUser.id}
                      onClick={() => void changeStatus(user)}
                      className={`nb-btn nb-btn-sm ${user.isActive ?? true ? 'nb-btn-danger' : 'nb-btn-secondary'}`}
                    >
                      <Shield className="h-3.5 w-3.5" />
                      {user.isActive ?? true ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    {editingId === user.id ? (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => void saveEdit(user)} className="nb-btn nb-btn-primary nb-btn-sm">
                          Save
                        </button>
                        <button type="button" onClick={() => setEditingId(null)} className="nb-btn nb-btn-secondary nb-btn-sm">
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => startEdit(user)} className="nb-btn nb-btn-secondary nb-btn-sm">
                        Edit
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </AppShell>
  );
}
