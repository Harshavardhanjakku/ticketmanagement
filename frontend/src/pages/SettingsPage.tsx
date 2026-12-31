import React, { useEffect, useState } from 'react';
import { Activity, Bell, KeyRound, Moon, Save, Server, Sun } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import type { UserSettings } from '../types';
import { navigate } from '../router';
import { validateResetPassword, type ValidationErrors } from '../utils/validation';

export function SettingsPage() {
  const { settings, updateSettings, apiBaseUrl, testApiHealth, changePassword, addToast } = useApp();
  const [draft, setDraft] = useState<UserSettings>(settings);
  const [healthResult, setHealthResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingHealth, setTestingHealth] = useState(false);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwErrors, setPwErrors] = useState<
    ValidationErrors<'currentPassword' | 'password' | 'confirmPassword'>
  >({});

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const handleSavePrefs = async () => {
    setSavingPreferences(true);
    try {
      await updateSettings(draft);
      addToast({ type: 'success', title: 'Preferences saved to PostgreSQL' });
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Could not save preferences',
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    } finally {
      setSavingPreferences(false);
    }
  };

  const handleTestHealth = async () => {
    setTestingHealth(true);
    setHealthResult(null);
    try {
      setHealthResult(await testApiHealth());
    } finally {
      setTestingHealth(false);
    }
  };

  const handlePasswordChange = async (event: React.FormEvent) => {
    event.preventDefault();
    const errors: ValidationErrors<'currentPassword' | 'password' | 'confirmPassword'> = {
      ...validateResetPassword({ password: newPassword, confirmPassword }),
    };
    if (!currentPassword) errors.currentPassword = 'Enter your current password.';
    setPwErrors(errors);
    if (Object.keys(errors).length > 0) return;

    try {
      await changePassword(currentPassword, newPassword);
      addToast({ type: 'success', title: 'Password changed. Sign in with your new password.' });
      navigate('/login', true);
    } catch (error) {
      addToast({
        type: 'error',
        title: 'Could not change password',
        description: error instanceof Error ? error.message : 'Please try again.',
      });
    }
  };

  return (
    <AppShell
      currentPath="/settings"
      breadcrumbs={[
        { label: 'Dashboard', path: '/dashboard' },
        { label: 'Settings' },
      ]}
    >
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[var(--td-ink)]">Settings</h1>
          <p className="mt-1 text-sm text-[var(--td-ink-secondary)]">
            Preferences and notifications are stored in your PostgreSQL account.
          </p>
        </div>

        <section className="nb-card p-6 space-y-5">
          <h2 className="text-lg font-extrabold text-[var(--td-ink)] inline-flex items-center gap-2">
            <Bell className="h-4 w-4" aria-hidden="true" />
            <span>Workspace & Notifications</span>
          </h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <span className="nb-label">Theme</span>
              <div className="grid grid-cols-2 gap-2">
                {(['light', 'dark'] as const).map((theme) => (
                  <button
                    key={theme}
                    type="button"
                    onClick={() => setDraft({ ...draft, theme })}
                    className={`nb-btn nb-btn-sm ${draft.theme === theme ? 'nb-btn-accent' : 'nb-btn-secondary'}`}
                  >
                    {theme === 'light' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    <span>{theme === 'light' ? 'Light' : 'Dark'}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label htmlFor="pref-page-size" className="nb-label">Default Table Rows</label>
              <select
                id="pref-page-size"
                value={draft.defaultPageSize}
                onChange={(event) =>
                  setDraft({ ...draft, defaultPageSize: Number(event.target.value) })
                }
                className="nb-input"
              >
                {[5, 10, 20, 50].map((size) => (
                  <option key={size} value={size}>{size} rows per page</option>
                ))}
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2.5 text-sm font-semibold text-[var(--td-ink)] cursor-pointer">
            <input
              type="checkbox"
              checked={draft.compactTables}
              onChange={(event) => setDraft({ ...draft, compactTables: event.target.checked })}
              className="nb-checkbox"
            />
            <span>Use compact row density in ticket tables</span>
          </label>
          <div className="pt-4 border-t-2 border-[var(--td-border)] space-y-2.5">
            <p className="nb-label">Notification Alerts</p>
            {(
              [
                ['emailOnAssignment', 'Notify when a ticket is assigned to me'],
                ['emailOnStatusChange', 'Notify when a ticket status changes'],
                ['emailOnComment', 'Notify when someone comments or replies'],
                ['criticalAlerts', 'Highlight Critical priority escalations'],
                ['weeklyDigest', 'Include weekly resolved ticket summary'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2.5 text-sm text-[var(--td-ink-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.notifications[key]}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      notifications: { ...draft.notifications, [key]: event.target.checked },
                    })
                  }
                  className="nb-checkbox"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
          <div className="flex justify-end pt-3">
            <button
              type="button"
              onClick={handleSavePrefs}
              disabled={savingPreferences}
              className="nb-btn nb-btn-primary"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              <span>{savingPreferences ? 'Saving...' : 'Save Preferences'}</span>
            </button>
          </div>
        </section>

        <section className="nb-card p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-[var(--td-ink)] inline-flex items-center gap-2">
            <Server className="h-4 w-4" aria-hidden="true" />
            <span>PostgreSQL API Connection</span>
          </h2>
          <div>
            <label htmlFor="api-base-url" className="nb-label">API Base URL from frontend/.env</label>
            <input
              id="api-base-url"
              type="url"
              value={apiBaseUrl || '(same origin)'}
              readOnly
              className="nb-input font-mono text-sm"
            />
          </div>
          {healthResult && (
            <div
              role="status"
              className={`p-3 rounded-[4px] border-2 border-[var(--td-border)] text-xs font-bold ${
                healthResult.ok ? 'bg-[#B8F36A] text-[#111111]' : 'bg-[var(--td-danger-soft)]'
              }`}
            >
              {healthResult.message}
            </div>
          )}
          <div className="flex justify-end">
            <button
              type="button"
              disabled={testingHealth}
              onClick={handleTestHealth}
              className="nb-btn nb-btn-secondary nb-btn-sm"
            >
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{testingHealth ? 'Checking...' : 'Test API + PostgreSQL'}</span>
            </button>
          </div>
        </section>

        <section className="nb-card p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-[var(--td-ink)] inline-flex items-center gap-2">
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>Change Password</span>
          </h2>
          <form onSubmit={handlePasswordChange} noValidate className="space-y-4">
            <div>
              <label htmlFor="pw-current" className="nb-label">Current Password</label>
              <input
                id="pw-current"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className={`nb-input ${pwErrors.currentPassword ? 'nb-input-error' : ''}`}
              />
              {pwErrors.currentPassword && <p role="alert" className="mt-1 text-xs text-[var(--td-danger)]">{pwErrors.currentPassword}</p>}
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pw-new" className="nb-label">New Password</label>
                <input
                  id="pw-new"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  className={`nb-input ${pwErrors.password ? 'nb-input-error' : ''}`}
                />
                {pwErrors.password && <p role="alert" className="mt-1 text-xs text-[var(--td-danger)]">{pwErrors.password}</p>}
              </div>
              <div>
                <label htmlFor="pw-confirm" className="nb-label">Confirm New Password</label>
                <input
                  id="pw-confirm"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  className={`nb-input ${pwErrors.confirmPassword ? 'nb-input-error' : ''}`}
                />
                {pwErrors.confirmPassword && <p role="alert" className="mt-1 text-xs text-[var(--td-danger)]">{pwErrors.confirmPassword}</p>}
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" className="nb-btn nb-btn-accent nb-btn-sm">
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Update Password</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
