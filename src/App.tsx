import React from 'react';
import { CampusProvider, useCampus } from './context/CampusContext';
import { LoginView } from './components/LoginView';
import { AdminPortal } from './components/admin/AdminPortal';
import { HodPortal } from './components/hod/HodPortal';
import { FacultyPortal } from './components/faculty/FacultyPortal';
import { StudentPortal } from './components/student/StudentPortal';
import { ToastContainer } from './components/shared/UiPrimitives';
import { OfflineIndicator } from './components/shared/PWAInstallButton';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected application error.' };
  }

  private handleResetAndReload = async () => {
    try {
      localStorage.removeItem('amg_attendance_state_v3');
    } catch {
      // ignore storage errors
    }
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore cache errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background p-6">
          <div className="max-w-md w-full rounded-lg border border-border bg-surface p-6 shadow-sm flex flex-col gap-3">
            <h1 className="font-headline text-[20px] font-bold text-on-surface">
              Unable to load AMG Attend
            </h1>
            <p className="text-[13px] text-on-surface-muted break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="mt-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover transition-colors"
            >
              Clear Cache &amp; Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function CampusAppRouter() {
  const { state } = useCampus();

  if (!state.currentUser) {
    return <LoginView />;
  }

  if (state.currentUser.role === 'admin') {
    return <AdminPortal />;
  }

  if (state.currentUser.role === 'hod') {
    return <HodPortal />;
  }

  if (state.currentUser.role === 'faculty') {
    return <FacultyPortal />;
  }

  return <StudentPortal />;
}

export default function App() {
  return (
    <AppErrorBoundary>
      <CampusProvider>
        <CampusAppRouter />
        <ToastContainer />
        <OfflineIndicator />
      </CampusProvider>
    </AppErrorBoundary>
  );
}
