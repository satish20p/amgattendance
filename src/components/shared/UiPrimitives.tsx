import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X, Clock } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';

export const StatusBadge: React.FC<{
  tone: 'success' | 'warning' | 'danger' | 'secondary' | 'primary' | 'neutral';
  icon?: 'check' | 'clock' | 'warning' | 'none';
  children: React.ReactNode;
}> = ({ tone, icon = 'none', children }) => {
  const styles: Record<typeof tone, string> = {
    success: 'bg-success-container text-on-success-container',
    warning: 'bg-warning-container text-on-warning-container',
    danger: 'bg-danger-container text-on-danger-container',
    secondary: 'bg-secondary-container text-on-secondary-container',
    primary: 'bg-primary-container text-on-primary-container',
    neutral: 'bg-surface-subtle text-on-surface-muted',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[12px] font-semibold leading-tight whitespace-nowrap shrink-0 ${styles[tone]}`}
    >
      {icon === 'check' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      {icon === 'clock' && <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      {icon === 'warning' && <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
};

export const Modal: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
}> = ({ open, title, subtitle, onClose, children, maxWidth = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-primary/40 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className={`w-full ${maxWidth} bg-surface border border-border rounded-lg shadow-xl overflow-hidden max-h-[90vh] flex flex-col`}>
        <div className="px-6 py-4 border-b border-border flex items-start justify-between gap-4">
          <div>
            <h3 className="font-headline text-[18px] font-semibold text-on-surface">{title}</h3>
            {subtitle && <p className="text-[13px] text-on-surface-muted mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useCampus();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
      {toasts.map((t) => {
        const cls =
          t.tone === 'success'
            ? 'bg-surface border-success/40 text-on-surface'
            : t.tone === 'danger'
              ? 'bg-surface border-danger/40 text-on-surface'
              : t.tone === 'warning'
                ? 'bg-surface border-warning/50 text-on-surface'
                : 'bg-surface border-secondary/30 text-on-surface';
        return (
          <div
            key={t.id}
            className={`pointer-events-auto border rounded-md shadow-lg px-4 py-3 flex items-center gap-3 ${cls}`}
          >
            {t.tone === 'success' && <CheckCircle2 className="w-4 h-4 text-success shrink-0" />}
            {t.tone === 'danger' && <XCircle className="w-4 h-4 text-danger shrink-0" />}
            {t.tone === 'warning' && <AlertTriangle className="w-4 h-4 text-warning shrink-0" />}
            {t.tone === 'info' && <Info className="w-4 h-4 text-secondary shrink-0" />}
            <span className="text-[13px] font-medium flex-1">{t.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="p-1 text-on-surface-muted hover:text-on-surface"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const RoleSwitcherBar: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { state, signInAsRole } = useCampus();
  const current = state.currentUser?.role;
  const roles: { id: 'admin' | 'hod' | 'faculty' | 'student'; label: string }[] = [
    { id: 'admin', label: 'Admin' },
    { id: 'hod', label: 'HOD' },
    { id: 'faculty', label: 'Faculty' },
    { id: 'student', label: 'Student' },
  ];

  return (
    <div
      className={`inline-flex items-center gap-1 p-0.5 rounded bg-surface-subtle border border-border ${
        compact ? '' : 'text-[12px]'
      }`}
      role="group"
      aria-label="Switch workspace role"
    >
      {roles.map((r) => (
        <button
          key={r.id}
          type="button"
          onClick={() => signInAsRole(r.id)}
          className={`px-2.5 py-1 rounded text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
            current === r.id
              ? 'bg-primary text-on-primary shadow-sm'
              : 'text-on-surface-muted hover:text-on-surface'
          }`}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
};
