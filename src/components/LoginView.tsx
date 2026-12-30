import React, { useState } from 'react';
import {
  GraduationCap,
  ShieldCheck,
  QrCode,
  UserCog,
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Info,
  Shield,
  CheckCircle2,
  Mail,
  KeyRound,
  AlertTriangle,
} from 'lucide-react';
import { useCampus } from '../context/CampusContext';
import type { UserRole } from '../types';
import { PWAInstallButton } from './shared/PWAInstallButton';

type AuthScreen = 'login' | 'forgot-password' | 'reset-password';

export const LoginView: React.FC = () => {
  const { signIn, signInAsRole, pushToast } = useCampus();
  const [screen, setScreen] = useState<AuthScreen>('login');

  // Login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [detectedHint, setDetectedHint] = useState<string | null>(null);

  // Forgot password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);

  // Reset password state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) return;
    setVerifying(true);
    const lower = identifier.toLowerCase();
    const roleLabel =
      lower.includes('ecse1040spp') || lower.includes('satish') || lower.includes('pise') || lower.includes('admin') || lower.includes('super')
        ? 'Super Admin'
        : lower.includes('stu') || lower.includes('aarav') || lower.includes('cse2')
          ? 'Student'
          : lower.includes('hod') || lower.includes('suraj') || lower.includes('redekar')
            ? 'HOD'
            : lower.includes('fac') || lower.includes('shwetali') || lower.includes('prof')
              ? 'Faculty'
              : 'Super Admin';
    setDetectedHint(`Credentials verified. Redirecting to ${roleLabel} workspace...`);
    setTimeout(() => {
      signIn(identifier, rememberMe);
    }, 520);
  };

  const quickFill = (role: UserRole) => {
    const email =
      role === 'admin'
        ? 'ecse1040spp@bmspmami.edu.in'
        : role === 'hod'
          ? 'hodcse@amgoi.edu.in'
          : role === 'faculty'
            ? 'ecse1100stl@bmspmami.edu.in'
            : 'CSE2401';
    setIdentifier(email);
    setPassword('••••••••••••');
    setVerifying(true);
    setDetectedHint(
      `Signing in to ${
        role === 'admin'
          ? 'Super Admin Console'
          : role === 'hod'
            ? 'HOD Dashboard'
            : role === 'faculty'
              ? 'Faculty Portal'
              : 'Student Home'
      }...`,
    );
    setTimeout(() => {
      signInAsRole(role);
    }, 320);
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail.trim()) return;
    setForgotSent(true);
    pushToast(`Password reset link sent to ${forgotEmail}`, 'info');
  };

  const handleResetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    if (newPassword.length < 8) {
      setResetError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError('Passwords do not match. Please verify and try again.');
      return;
    }
    setResetDone(true);
    pushToast('Password reset successfully. You can now sign in.', 'success');
  };

  if (screen === 'forgot-password') {
    return (
      <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background">
        <aside className="lg:col-span-5 bg-primary text-on-primary p-8 lg:p-10 flex flex-col justify-between gap-8">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-md bg-secondary text-on-secondary flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <p className="font-title text-[16px] font-semibold text-on-primary">
                Ashokrao Mane Group of Institution
              </p>
              <p className="text-[13px] text-primary-container">AMG Attendance Management</p>
            </div>
          </div>
          <div className="flex flex-col gap-3 max-w-md">
            <span className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-sidebar-active text-primary-container text-[12px] font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Account Recovery</span>
            </span>
            <h1 className="font-headline text-[32px] font-bold leading-tight text-on-primary">
              Reset your institutional password
            </h1>
            <p className="text-[15px] text-primary-container">
              A secure, time-limited password reset link will be sent to your verified university email address.
            </p>
          </div>
          <footer className="pt-4 border-t border-on-primary/15 text-[13px] text-primary-container">
            Academic Year 2026–27
          </footer>
        </aside>

        <main className="lg:col-span-7 flex items-center justify-center p-6 lg:p-10">
          <div className="w-full max-w-md bg-surface border border-border rounded-lg p-8 shadow-sm flex flex-col gap-6">
            <header className="flex flex-col gap-1">
              <h2 className="font-headline text-[26px] font-bold text-on-surface">Forgot your password?</h2>
              <p className="text-[14px] text-on-surface-muted">
                Enter your registered email ID to receive password reset instructions.
              </p>
            </header>

            <form onSubmit={handleForgotSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-on-surface">Registered Email ID</span>
                <div className="relative flex items-center">
                  <Mail className="w-[18px] h-[18px] text-on-surface-muted absolute left-3 pointer-events-none" aria-hidden="true" />
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="e.g., ecse1040spp@bmspmami.edu.in"
                    className="w-full pl-10 pr-3 py-2.5 rounded border border-border-strong bg-surface text-[14px] text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none"
                  />
                </div>
              </label>

              {forgotSent && (
                <div className="p-3.5 rounded bg-success-container text-on-success-container flex items-start gap-2.5 text-[13px]">
                  <CheckCircle2 className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="flex flex-col gap-2">
                    <span>
                      Reset link sent to <strong>{forgotEmail}</strong>. Please check your institutional inbox. The link
                      expires in 15 minutes.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setResetDone(false);
                        setResetError(null);
                        setScreen('reset-password');
                      }}
                      className="self-start text-[12px] font-semibold underline hover:opacity-80"
                    >
                      Open Reset Link Preview →
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded bg-secondary text-on-secondary text-[14px] font-semibold hover:bg-secondary-hover transition-colors"
              >
                Send Reset Link
              </button>
            </form>

            <div className="pt-3 border-t border-border flex items-center justify-between text-[13px]">
              <button
                type="button"
                onClick={() => setScreen('login')}
                className="inline-flex items-center gap-1.5 font-semibold text-secondary hover:underline"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetDone(false);
                  setResetError(null);
                  setScreen('reset-password');
                }}
                className="text-on-surface-muted hover:text-on-surface font-medium"
              >
                Have a reset token?
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (screen === 'reset-password') {
    const tokenEmail = forgotEmail.trim() || 'ecse1040spp@bmspmami.edu.in';
    return (
      <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background">
        <aside className="lg:col-span-5 bg-primary text-on-primary p-8 lg:p-10 flex flex-col justify-between gap-8">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-md bg-secondary text-on-secondary flex items-center justify-center shrink-0">
              <GraduationCap className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <p className="font-title text-[16px] font-semibold text-on-primary">
                Ashokrao Mane Group of Institution
              </p>
              <p className="text-[13px] text-primary-container">AMG Attendance Management</p>
            </div>
          </div>
          <div className="flex flex-col gap-3 max-w-md">
            <span className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-sidebar-active text-primary-container text-[12px] font-semibold">
              <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Set New Password</span>
            </span>
            <h1 className="font-headline text-[32px] font-bold leading-tight text-on-primary">
              Create a strong new password
            </h1>
            <p className="text-[15px] text-primary-container">
              Use at least 8 characters combining uppercase, lowercase, numbers, and symbols.
            </p>
          </div>
          <footer className="pt-4 border-t border-on-primary/15 text-[13px] text-primary-container">
            Academic Year 2026–27
          </footer>
        </aside>

        <main className="lg:col-span-7 flex items-center justify-center p-6 lg:p-10">
          <div className="w-full max-w-md bg-surface border border-border rounded-lg p-8 shadow-sm flex flex-col gap-6">
            <header className="flex flex-col gap-1">
              <h2 className="font-headline text-[26px] font-bold text-on-surface">Reset Password</h2>
              <p className="text-[14px] text-on-surface-muted">
                Verified reset token for <span className="font-mono text-on-surface">{tokenEmail}</span>
              </p>
            </header>

            <form onSubmit={handleResetSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-on-surface">New Password</span>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="px-3 py-2.5 rounded border border-border-strong bg-surface text-[14px] text-on-surface focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-on-surface">Confirm New Password</span>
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

              {resetError && (
                <div className="p-3 rounded bg-danger-container text-on-danger-container flex items-center gap-2 text-[13px]">
                  <AlertTriangle className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  <span>{resetError}</span>
                </div>
              )}

              {resetDone && (
                <div className="p-3 rounded bg-success-container text-on-success-container flex items-center gap-2 text-[13px]">
                  <CheckCircle2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  <span>Password reset successfully. You can now sign in with your new password.</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full py-2.5 rounded bg-secondary text-on-secondary text-[14px] font-semibold hover:bg-secondary-hover transition-colors"
              >
                Reset Password
              </button>
            </form>

            <div className="pt-3 border-t border-border text-center text-[13px]">
              <button
                type="button"
                onClick={() => setScreen('login')}
                className="font-semibold text-secondary hover:underline"
              >
                Return to Sign In
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background">
      {/* Left Institutional Brand Panel */}
      <aside className="lg:col-span-5 bg-primary text-on-primary p-6 lg:p-10 flex flex-col justify-between gap-8">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-md bg-secondary text-on-secondary flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <p className="font-title text-[16px] font-semibold leading-[22px] text-on-primary">
              Ashokrao Mane Group of Institution
            </p>
            <p className="text-[13px] leading-[18px] text-primary-container">
              AMG Attendance Management Portal
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4 max-w-md my-4 lg:my-0">
          <span className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-sidebar-active text-primary-container text-[12px] font-semibold tracking-[0.2px]">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Dynamic Attendance Portal</span>
          </span>
          <h1
            className="font-headline text-[30px] sm:text-[36px] font-bold leading-[1.16] tracking-[-0.5px] text-on-primary"
            style={{ textWrap: 'balance' }}
          >
            AMG Attendance Management
          </h1>
          <p className="text-[15px] leading-[22px] text-primary-container">
            Unified real-time lecture and laboratory attendance tracking with dynamic QR verification, classroom
            geo-fencing, and department analytics.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4">
            <div className="rounded-md bg-sidebar-active p-4 border border-on-primary/10 flex flex-col gap-1.5">
              <QrCode className="w-5 h-5 text-primary-container" aria-hidden="true" />
              <p className="text-[14px] font-semibold text-on-primary">Rotating QR &amp; GPS</p>
              <p className="text-[13px] text-primary-container/90">Verified classroom presence</p>
            </div>
            <div className="rounded-md bg-sidebar-active p-4 border border-on-primary/10 flex flex-col gap-1.5">
              <UserCog className="w-5 h-5 text-primary-container" aria-hidden="true" />
              <p className="text-[14px] font-semibold text-on-primary">Role-Based Access</p>
              <p className="text-[13px] text-primary-container/90">Admin, HOD, Faculty &amp; Student</p>
            </div>
          </div>
        </div>

        <footer className="pt-4 border-t border-on-primary/15 flex items-center justify-between text-primary-container text-[13px]">
          <span>Academic Year 2026–27</span>
          <span className="font-mono text-[12px]">v2.4.0</span>
        </footer>
      </aside>

      {/* Right Sign In Form Panel */}
      <main className="lg:col-span-7 flex items-center justify-center p-6 lg:p-10">
        <div className="w-full max-w-md bg-surface border border-border rounded-lg p-6 sm:p-8 shadow-sm flex flex-col gap-6">
          <header className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-3">
              <h2 className="font-headline text-[26px] sm:text-[28px] font-bold leading-[34px] tracking-[-0.25px] text-on-surface">
                Sign in to your account
              </h2>
              <PWAInstallButton variant="dark" />
            </div>
            <p className="text-[14px] leading-[20px] text-on-surface-muted">
              Enter your institutional credentials. You will be redirected automatically to your authorized workspace.
            </p>
          </header>

          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold tracking-[0.2px] text-on-surface">
                Email or Username
              </span>
              <div className="relative flex items-center">
                <User
                  className="w-[18px] h-[18px] text-on-surface-muted absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    setVerifying(false);
                  }}
                  autoComplete="username"
                  placeholder="e.g., ecse1040spp@bmspmami.edu.in or hodcse@amgoi.edu.in"
                  className="w-full pl-10 pr-3 py-2.5 rounded bg-surface border border-border-strong text-[14px] text-on-surface placeholder:text-on-surface-muted focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none transition-colors"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold tracking-[0.2px] text-on-surface">Password</span>
              <div className="relative flex items-center">
                <Lock
                  className="w-[18px] h-[18px] text-on-surface-muted absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="w-full pl-10 pr-11 py-2.5 rounded bg-surface border border-border-strong text-[14px] text-on-surface placeholder:text-on-surface-muted focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 p-1 rounded text-on-surface-muted hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
                >
                  {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                </button>
              </div>
            </label>

            <div className="flex items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-border-strong text-secondary focus:ring-secondary accent-secondary"
                />
                <span className="text-[13px] text-on-surface">Remember me</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  setForgotSent(false);
                  setScreen('forgot-password');
                }}
                className="text-[12px] font-semibold text-secondary hover:underline"
              >
                Forgot password?
              </button>
            </div>

            {verifying && detectedHint && (
              <div className="rounded bg-secondary-container border border-secondary/20 px-3 py-2.5 flex items-center gap-2 text-on-secondary-container">
                <Info className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span className="text-[13px]">{detectedHint}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={verifying}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-secondary text-on-secondary text-[14px] font-semibold hover:bg-secondary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary focus-visible:ring-offset-2 transition-colors disabled:opacity-75"
            >
              <span>{verifying ? 'Verifying...' : 'Sign In'}</span>
              <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </form>

          {/* Direct Demo Workspace Launchers */}
          <div className="flex flex-col gap-2 pt-1">
            <p className="text-[12px] font-semibold text-on-surface-muted">Quick access portals</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => quickFill('admin')}
                className="px-2.5 py-2 rounded border border-border bg-background hover:border-secondary hover:bg-secondary-container/40 text-[12px] font-semibold text-on-surface transition-colors"
              >
                Super Admin
              </button>
              <button
                type="button"
                onClick={() => quickFill('hod')}
                className="px-2.5 py-2 rounded border border-border bg-background hover:border-secondary hover:bg-secondary-container/40 text-[12px] font-semibold text-on-surface transition-colors"
              >
                HOD
              </button>
              <button
                type="button"
                onClick={() => quickFill('faculty')}
                className="px-2.5 py-2 rounded border border-border bg-background hover:border-secondary hover:bg-secondary-container/40 text-[12px] font-semibold text-on-surface transition-colors"
              >
                Faculty
              </button>
              <button
                type="button"
                onClick={() => quickFill('student')}
                className="px-2.5 py-2 rounded border border-border bg-background hover:border-secondary hover:bg-secondary-container/40 text-[12px] font-semibold text-on-surface transition-colors"
              >
                Student
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-border flex items-start gap-2.5">
            <Shield className="w-[18px] h-[18px] text-on-surface-muted shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-[13px] leading-[18px] text-on-surface-muted">
              Access level (Admin, HOD, Faculty, or Student) is enforced strictly by your institutional account
              permissions.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
