import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, Lock } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';

interface ProfileSecurityPanelProps {
  assignedSubjects?: string[];
  extraRows?: { label: string; value: string }[];
  compactHeader?: boolean;
}

export const ProfileSecurityPanel: React.FC<ProfileSecurityPanelProps> = ({
  assignedSubjects,
  extraRows,
  compactHeader = false,
}) => {
  const { state, changePassword } = useCampus();
  const user = state.currentUser;

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!user) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPassword !== confirmPassword) {
      setErrorMsg('New password and confirm password do not match.');
      return;
    }

    const res = changePassword(currentPassword, newPassword);
    if (!res.ok) {
      setErrorMsg(res.message);
      return;
    }

    setSuccessMsg(res.message);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
  };

  const defaultRows: { label: string; value: string; mono?: boolean }[] = [
    {
      label: user.rollNo ? 'Roll Number' : 'Employee ID',
      value: user.rollNo ?? user.employeeCode ?? 'EMP-1001',
      mono: true,
    },
    { label: 'Department', value: user.department ?? 'Administration' },
    { label: 'Email', value: user.email },
    { label: 'Phone', value: user.phone ?? '+91 98203 77812', mono: true },
  ];

  if (assignedSubjects && assignedSubjects.length > 0) {
    defaultRows.push({ label: 'Assigned Subjects', value: assignedSubjects.join(', '), mono: true });
  }
  if (extraRows) {
    extraRows.forEach((r) => defaultRows.push(r));
  }

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6">
      {!compactHeader && (
        <div>
          <h1 className="font-headline text-[24px] font-bold leading-tight text-on-surface">
            Profile &amp; Account Security
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-0.5">
            View institutional account details and update your password.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Profile Card */}
        <section className="lg:col-span-5 bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-full bg-primary text-on-primary flex items-center justify-center font-headline text-[20px] font-bold shrink-0">
              {user.initials}
            </div>
            <div className="min-w-0">
              <h2 className="font-title text-[16px] font-semibold text-on-surface truncate">{user.name}</h2>
              <p className="text-[13px] text-on-surface-muted truncate">{user.roleTitle}</p>
            </div>
          </div>

          <div className="divide-y divide-border text-[13px]">
            {defaultRows.map((row) => (
              <div key={row.label} className="py-2.5 flex justify-between items-start gap-3">
                <span className="text-on-surface-muted shrink-0">{row.label}</span>
                <span
                  className={`font-semibold text-on-surface text-right break-all ${
                    row.mono ? 'font-mono text-[12px] tabular-nums' : ''
                  }`}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Change Password Form */}
        <section className="lg:col-span-7 bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Lock className="w-[18px] h-[18px] text-primary" aria-hidden="true" />
            <h2 className="font-title text-[16px] font-semibold text-on-surface">Change Password</h2>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-on-surface">Current Password</span>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="px-3 py-2.5 rounded border border-border-strong bg-surface text-[14px] text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-on-surface">New Password</span>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="px-3 py-2.5 rounded border border-border-strong bg-surface text-[14px] text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-on-surface">Confirm Password</span>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="px-3 py-2.5 rounded border border-border-strong bg-surface text-[14px] text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none"
              />
            </label>

            {errorMsg && (
              <div className="p-3 rounded bg-danger-container text-on-danger-container flex items-center gap-2 text-[13px]">
                <AlertTriangle className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded bg-success-container text-on-success-container flex items-center gap-2 text-[13px]">
                <CheckCircle2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="px-5 py-2.5 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover transition-colors"
              >
                Update Password
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};
