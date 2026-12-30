import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  QrCode,
  Home,
  ClipboardCheck,
  User,
  LocateFixed,
  AlertTriangle,
  LogOut,
  ShieldCheck,
  Clock,
  ChevronRight,
  Lock,
  FileSpreadsheet,
  FileText,
  Search,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { downloadExcelWorkbook, downloadPdfReport } from '../../utils/exportCsv';
import { RoleSwitcherBar, StatusBadge, Modal } from '../shared/UiPrimitives';
import { ProfileSecurityPanel } from '../shared/ProfileSecurityPanel';
import { PWAInstallButton } from '../shared/PWAInstallButton';

type StudentTab = 'home' | 'attendance' | 'mark' | 'alerts' | 'profile';

export const StudentPortal: React.FC = () => {
  const { state, signOut, studentMarkLiveAttendance, markAllNotificationsRead, pushToast } = useCampus();
  const [activeTab, setActiveTab] = useState<StudentTab>('home');
  const [markMethod, setMarkMethod] = useState<'geo' | 'qr'>('geo');
  const [tokenInput, setTokenInput] = useState('');
  const [simDistance, setSimDistance] = useState(14);
  const [markFeedback, setMarkFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [historySubjectFilter, setHistorySubjectFilter] = useState('All');
  const [historyStatusFilter, setHistoryStatusFilter] = useState('All');
  const [historySearch, setHistorySearch] = useState('');
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [liveCountdownSec, setLiveCountdownSec] = useState(state.liveQr.rotationIntervalSec || 120);

  // Resolve active logged-in student dynamically so ANY of the 844 students works end-to-end
  const activeRoll = state.currentUser?.rollNo ?? 'CSE2401';
  const activeRecord = useMemo(
    () => state.students.find((s) => s.rollNo.toLowerCase() === activeRoll.toLowerCase()) ?? null,
    [state.students, activeRoll],
  );
  const activeName = activeRecord?.name ?? state.currentUser?.name ?? 'Aarav Deshmukh';
  const activeInitials =
    state.currentUser?.initials ??
    activeName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  const activeEmail = activeRecord?.email ?? state.currentUser?.email ?? 'aarav.d@amg.edu.in';
  const activePhone = activeRecord?.phone ?? state.currentUser?.phone ?? 'Not Provided';
  const activeEnrollment = activeRecord?.enrollmentNo ?? state.currentUser?.enrollmentNo ?? activeRoll;
  const activeClassLabel = activeRecord?.classLabel ?? state.currentUser?.program ?? 'SY CSE';
  const activeDivision = activeRecord?.division ?? state.currentUser?.division ?? 'Div A';
  const activeSemester = activeRecord?.semester ?? state.currentUser?.semester ?? 'Sem IV';
  const activeBatch = activeRecord?.labBatch ?? 'B1';
  const activeDivisionKey = `${activeClassLabel} • ${activeDivision}`;

  useEffect(() => {
    const updateCountdown = () => {
      const interval = Math.max(10, state.liveQr.rotationIntervalSec || 120);
      const elapsed = Math.floor((Date.now() - state.liveQr.rotatedAt) / 1000);
      const remaining = Math.max(0, interval - (elapsed % interval));
      setLiveCountdownSec(remaining);
    };
    updateCountdown();
    if (!state.liveQr.active) return;
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [state.liveQr.active, state.liveQr.rotatedAt, state.liveQr.rotationIntervalSec, state.liveQr.token]);

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const notifications = state.notifications.filter((n) => n.role === 'student' || n.role === 'all');
  const unreadCount = notifications.filter((n) => !n.read).length;

  const isDefaultDemoStudent = activeRoll.toUpperCase() === 'CSE2401';
  const totalAttended = isDefaultDemoStudent
    ? state.studentSubjects.reduce((sum, s) => sum + s.attended, 0)
    : activeRecord?.attended ?? 0;
  const totalHeld = isDefaultDemoStudent
    ? state.studentSubjects.reduce((sum, s) => sum + s.total, 0)
    : activeRecord?.total ?? 0;
  const overallPct = totalHeld > 0 ? (totalAttended / totalHeld) * 100 : 100;
  const minThreshold = state.config.minAttendancePct;
  const isEligible = overallPct >= minThreshold;

  const activeSession = state.sessions.find((s) => s.id === state.liveQr.sessionId);
  const alreadyCheckedInLive =
    state.liveQr.recentCheckIns.some((c) => c.rollNo === activeRoll) ||
    activeSession?.marks?.[activeRoll] === 'Present';

  const todayName = (['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()] || 'Mon') as
    | 'Mon'
    | 'Tue'
    | 'Wed'
    | 'Thu'
    | 'Fri'
    | 'Sat'
    | 'Sun';
  const scheduleDay = todayName === 'Sun' ? 'Mon' : todayName;
  const todaySlots = useMemo(
    () =>
      state.timetable
        .filter(
          (t) =>
            t.division === activeDivisionKey &&
            t.day === scheduleDay &&
            (!t.labBatch || t.labBatch === activeBatch),
        )
        .slice(0, 5),
    [state.timetable, activeDivisionKey, scheduleDay, activeBatch],
  );

  const handleMarkSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = studentMarkLiveAttendance(tokenInput, simDistance);
    setMarkFeedback(res);
    if (res.ok) setTokenInput('');
  };

  const handleQuickDemoScan = () => {
    if (!state.liveQr.active) {
      setMarkFeedback({ ok: false, message: 'No active QR session open right now. Start one in Faculty portal.' });
      return;
    }
    const res = studentMarkLiveAttendance(state.liveQr.token, simDistance);
    setMarkFeedback(res);
    setTokenInput('');
  };

  const handleDownloadStudentExcel = () => {
    downloadExcelWorkbook(`amg-student-attendance-${activeRoll}`, [
      {
        sheetName: 'Subject Summary',
        title: 'Student Subject-wise Attendance Report',
        headers: ['Subject Code', 'Subject Name', 'Type', 'Faculty', 'Attended', 'Total', 'Attendance %', 'Eligibility'],
        rows: state.studentSubjects.map((sub) => {
          const pct = sub.total > 0 ? (sub.attended / sub.total) * 100 : 100;
          return [
            sub.code,
            sub.name,
            sub.type,
            sub.facultyName,
            sub.attended,
            sub.total,
            `${pct.toFixed(1)}%`,
            pct >= minThreshold ? 'Eligible' : 'Low (<' + minThreshold + '%)',
          ];
        }),
        metadataLines: [
          `Student: ${activeName} (${activeRoll})`,
          `Program: ${activeClassLabel} • ${activeSemester} • ${activeDivision} • Batch ${activeBatch}`,
          `Overall Attendance: ${overallPct.toFixed(1)}% (${totalAttended}/${totalHeld})`,
        ],
      },
      {
        sheetName: 'Attendance History',
        title: 'Student Date-wise Attendance Log',
        headers: ['Date & Time', 'Subject Code', 'Subject Name', 'Verification Method', 'Status'],
        rows: state.studentActivities.map((act) => [
          act.timestamp,
          act.subjectCode,
          act.subjectName,
          act.method,
          act.status,
        ]),
        metadataLines: [`Student: ${activeName} (${activeRoll})`],
      },
    ]);
    pushToast('Downloaded your attendance report as Excel (.xlsx).', 'success');
  };

  const handleDownloadStudentPdf = () => {
    downloadPdfReport(
      `amg-student-attendance-${activeRoll}`,
      `Student Attendance Report — ${activeName} (${activeRoll})`,
      ['Subject Code', 'Subject Name', 'Type', 'Faculty', 'Attended', 'Total', 'Attendance %', 'Status'],
      state.studentSubjects.map((sub) => {
        const pct = sub.total > 0 ? (sub.attended / sub.total) * 100 : 100;
        return [
          sub.code,
          sub.name,
          sub.type,
          sub.facultyName,
          sub.attended,
          sub.total,
          `${pct.toFixed(1)}%`,
          pct >= minThreshold ? 'Eligible' : 'Low',
        ];
      }),
      [`Program: ${activeClassLabel} • ${activeSemester} • ${activeDivision}`, `Min Required: ${minThreshold}%`],
      [
        { label: 'Overall %', value: `${overallPct.toFixed(1)}%` },
        { label: 'Attended / Held', value: `${totalAttended} / ${totalHeld}` },
        { label: 'Subjects', value: String(state.studentSubjects.length) },
        { label: 'Status', value: isEligible ? 'Eligible' : 'Below Target' },
      ],
      [
        {
          heading: 'Date-wise Attendance Log',
          headers: ['Date & Time', 'Subject Code', 'Subject Name', 'Method', 'Status'],
          rows: state.studentActivities.map((act) => [
            act.timestamp,
            act.subjectCode,
            act.subjectName,
            act.method,
            act.status,
          ]),
        },
      ],
    );
    pushToast('Downloaded your attendance report as PDF.', 'success');
  };

  const navItems: { id: StudentTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'attendance', label: 'Attendance', icon: ClipboardCheck },
    { id: 'mark', label: 'Mark', icon: QrCode },
    { id: 'alerts', label: 'Alerts', icon: Bell },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background pb-20 lg:pb-8">
      {/* Top Student Header */}
      <header className="bg-primary text-on-primary">
        <div className="bg-primary-hover/80 border-b border-on-primary/10">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-[12px]">
            <span className="font-semibold text-on-primary truncate">Ashokrao Mane Group of Institution</span>
            <span className="text-primary-container font-medium">AMG Attendance Management • Student Portal</span>
          </div>
        </div>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-3.5 pb-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-secondary text-on-secondary border-2 border-on-primary/20 flex items-center justify-center font-headline text-[16px] font-bold shrink-0">
                {activeInitials}
              </div>
              <div className="min-w-0">
                <p className="text-[13px] text-primary-container leading-tight">Welcome,</p>
                <h1 className="font-headline text-[18px] sm:text-[20px] font-semibold text-on-primary truncate">
                  {activeName}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <PWAInstallButton variant="light" />
              <div className="hidden lg:flex">
                <RoleSwitcherBar compact />
              </div>
              <button
                type="button"
                aria-label={`Notifications, ${unreadCount} unread`}
                onClick={() => setActiveTab('alerts')}
                className="relative p-2.5 rounded-full bg-sidebar-active text-on-primary hover:bg-secondary transition-colors"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-warning" />}
              </button>
            </div>
          </div>

          {/* Academic Identity Strip + Desktop Nav */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="rounded bg-sidebar-active px-3 py-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-primary-container flex-1 lg:flex-initial">
              <span className="font-mono text-[12px] text-on-primary font-semibold">Roll: {activeRoll}</span>
              <span className="text-[13px]">
                {activeClassLabel} &bull; {activeSemester} &bull; {activeDivision} &bull; Batch {activeBatch}
              </span>
            </div>

            <nav aria-label="Student desktop navigation" className="hidden lg:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded text-[13px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-secondary text-on-secondary'
                        : 'text-primary-container hover:bg-sidebar-active'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4 lg:pt-6 flex-1">
        {activeTab === 'home' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
            {/* Left Column (Primary Summary & Timetable) */}
            <div className="lg:col-span-7 flex flex-col gap-5">
              {/* Overall Attendance Summary Card */}
              <section className="bg-surface border border-border rounded-md p-4 sm:p-5 shadow-sm flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[12px] font-semibold tracking-[0.2px] text-on-surface-muted uppercase">
                      Overall Attendance
                    </p>
                    <div className="flex items-baseline gap-2.5 mt-0.5 flex-wrap">
                      <span className="font-headline text-[30px] sm:text-[34px] font-bold leading-none text-on-surface tabular-nums">
                        {overallPct.toFixed(1)}%
                      </span>
                      <span className="text-[13px] text-on-surface-muted tabular-nums">
                        {totalAttended} / {totalHeld} lectures
                      </span>
                    </div>
                  </div>
                  <StatusBadge tone={isEligible ? 'success' : 'danger'} icon={isEligible ? 'check' : 'warning'}>
                    {isEligible ? 'Eligible' : 'Low'}
                  </StatusBadge>
                </div>

                <div className="w-full h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      isEligible ? 'bg-success' : 'bg-danger'
                    }`}
                    style={{ width: `${Math.min(100, overallPct)}%` }}
                  />
                </div>

                <div className="pt-1 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] text-on-surface-muted">
                    Minimum required: {minThreshold.toFixed(1)}%
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadStudentExcel}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-on-surface text-[12px] font-semibold hover:bg-surface-subtle transition-colors whitespace-nowrap"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-success" />
                      <span>Excel</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadStudentPdf}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-on-surface text-[12px] font-semibold hover:bg-surface-subtle transition-colors whitespace-nowrap"
                    >
                      <FileText className="w-3.5 h-3.5 text-danger" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('mark')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-secondary text-on-secondary text-[12px] font-semibold hover:bg-secondary-hover transition-colors whitespace-nowrap shrink-0"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>Mark Now</span>
                    </button>
                  </div>
                </div>
              </section>

              {/* Today's Timetable */}
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">
                    {scheduleDay}&apos;s Timetable ({activeDivisionKey})
                  </h2>
                  <span className="font-mono text-[12px] text-on-surface-muted">
                    Batch {activeBatch}
                  </span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {state.liveQr.active && (
                    <article
                      onClick={() => setActiveTab('mark')}
                      className="bg-surface border border-secondary rounded-md p-3.5 sm:p-4 shadow-sm flex items-center justify-between gap-3 cursor-pointer hover:bg-secondary-container/20 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="px-2.5 py-1.5 rounded bg-secondary text-on-secondary text-center shrink-0">
                          <p className="font-mono text-[12px] font-semibold tabular-nums leading-tight">LIVE</p>
                          <p className="font-mono text-[10px] leading-tight">{formatCountdown(liveCountdownSec)}</p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold text-on-surface truncate">
                            {state.liveQr.subjectCode} &bull; {state.liveQr.subjectName}
                          </p>
                          <p className="text-[13px] text-on-surface-muted truncate">
                            {state.liveQr.room} &bull; {alreadyCheckedInLive ? 'Verified Present' : 'Tap to mark attendance now'}
                          </p>
                        </div>
                      </div>
                      {alreadyCheckedInLive ? (
                        <StatusBadge tone="success" icon="check">Present</StatusBadge>
                      ) : (
                        <StatusBadge tone="secondary">Mark Now</StatusBadge>
                      )}
                    </article>
                  )}

                  {todaySlots.map((slot) => {
                    const [timePart, ampm] = slot.time.split(' ');
                    return (
                      <article
                        key={slot.id}
                        className="bg-surface border border-border rounded-md p-3.5 sm:p-4 shadow-sm flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="px-2.5 py-1.5 rounded bg-surface-subtle text-on-surface text-center shrink-0">
                            <p className="font-mono text-[12px] font-semibold tabular-nums leading-tight">{timePart}</p>
                            <p className="text-[11px] font-semibold leading-tight">{ampm ?? ''}</p>
                          </div>
                          <div className="min-w-0">
                            <p className="text-[14px] font-semibold text-on-surface truncate">
                              {slot.subjectName}
                            </p>
                            <p className="text-[13px] text-on-surface-muted truncate">
                              {slot.room} &bull; {slot.facultyName}
                            </p>
                          </div>
                        </div>
                        <StatusBadge tone={slot.type === 'Lab' ? 'secondary' : 'neutral'}>
                          {slot.labBatch ? `Lab ${slot.labBatch}` : 'Lecture'}
                        </StatusBadge>
                      </article>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Right Column (Subject-wise Summary & Recent Activity) */}
            <div className="lg:col-span-5 flex flex-col gap-5">
              {/* Subject-wise Attendance Summary */}
              <section className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">Subject-wise Summary</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('attendance')}
                    className="text-[12px] font-semibold text-secondary hover:underline"
                  >
                    See all
                  </button>
                </div>

                <div className="bg-surface border border-border rounded-md p-4 sm:p-5 shadow-sm flex flex-col gap-3.5">
                  {state.studentSubjects.slice(0, 3).map((sub) => {
                    const pct = sub.total > 0 ? (sub.attended / sub.total) * 100 : 100;
                    const barColor =
                      pct >= 85 ? 'bg-success' : pct >= minThreshold ? 'bg-warning' : 'bg-danger';
                    const textColor =
                      pct >= 85
                        ? 'text-on-success-container'
                        : pct >= minThreshold
                          ? 'text-on-warning-container'
                          : 'text-on-danger-container';
                    return (
                      <div key={sub.code} className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-semibold text-on-surface truncate">
                            {sub.code} &bull; {sub.name}
                          </span>
                          <span className={`font-mono text-[12px] font-semibold tabular-nums shrink-0 ${textColor}`}>
                            {pct.toFixed(1)}%{pct < minThreshold ? ' (Low)' : ''}
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden">
                          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(100, pct)}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Recent Attendance Activity */}
              <section className="flex flex-col gap-2.5">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">Recent Activity</h2>
                <div className="bg-surface border border-border rounded-md divide-y divide-border shadow-sm">
                  {state.studentActivities.slice(0, 4).map((act) => (
                    <div key={act.id} className="p-3.5 sm:px-4 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-on-surface truncate">
                          {act.subjectCode} &bull; {act.subjectName}
                        </p>
                        <p className="text-[12px] text-on-surface-muted truncate">
                          {act.timestamp} &bull; {act.method}
                        </p>
                      </div>
                      <StatusBadge
                        tone={act.status === 'Present' ? 'success' : act.status === 'Late' ? 'warning' : 'danger'}
                      >
                        {act.status}
                      </StatusBadge>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>
        )}

        {activeTab === 'attendance' && (
          <div className="max-w-4xl mx-auto flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-headline text-[22px] font-bold text-on-surface">All Attendance &amp; Subject Summary</h2>
                <p className="text-[13px] text-on-surface-muted">
                  {activeSemester} • {activeClassLabel} • {activeDivision} • Ashokrao Mane Group of Institution
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadStudentExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold text-on-surface hover:bg-surface-subtle"
                >
                  <FileSpreadsheet className="w-4 h-4 text-success" />
                  <span>Download Excel</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadStudentPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold text-on-surface hover:bg-surface-subtle"
                >
                  <FileText className="w-4 h-4 text-danger" />
                  <span>Download PDF</span>
                </button>
                <span className="font-mono text-[13px] font-semibold px-3 py-1.5 rounded bg-primary text-on-primary tabular-nums">
                  {overallPct.toFixed(1)}%
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {state.studentSubjects.map((sub) => {
                const pct = sub.total > 0 ? (sub.attended / sub.total) * 100 : 100;
                const below = pct < minThreshold;
                const absent = Math.max(0, sub.total - sub.attended);

                return (
                  <article
                    key={sub.code}
                    className={`bg-surface rounded-md p-4 shadow-sm flex flex-col gap-2.5 border ${
                      below ? 'border-danger/50' : 'border-border'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[12px] text-on-surface-muted">{sub.code}</p>
                        <h3 className="font-title text-[16px] font-semibold text-on-surface">{sub.name}</h3>
                      </div>
                      <StatusBadge tone={below ? 'danger' : pct >= 85 ? 'success' : 'warning'}>
                        {pct.toFixed(1)}%{below ? ' (Low)' : ''}
                      </StatusBadge>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden">
                      <div
                        className={`h-full rounded-full ${below ? 'bg-danger' : pct >= 85 ? 'bg-success' : 'bg-warning'}`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                    <div className="grid grid-cols-3 text-[13px] pt-1">
                      <div>
                        <span className="text-on-surface-muted block text-[12px]">Total</span>
                        <span className="font-mono font-semibold tabular-nums">{sub.total}</span>
                      </div>
                      <div>
                        <span className="text-on-surface-muted block text-[12px]">Attended</span>
                        <span className="font-mono font-semibold text-on-success-container tabular-nums">{sub.attended}</span>
                      </div>
                      <div>
                        <span className="text-on-surface-muted block text-[12px]">Absent</span>
                        <span className="font-mono font-semibold text-on-danger-container tabular-nums">{absent}</span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Date-wise Attendance History */}
            <section className="flex flex-col gap-2.5 pt-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-title text-[16px] font-semibold text-on-surface">Date-wise Attendance Log</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-on-surface-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder="Search subject or date..."
                      className="pl-8 pr-2.5 py-1.5 rounded border border-border text-[13px] bg-surface w-44"
                    />
                  </div>
                  <select
                    aria-label="Filter by subject"
                    value={historySubjectFilter}
                    onChange={(e) => setHistorySubjectFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded border border-border text-[13px] bg-surface"
                  >
                    <option value="All">All Subjects</option>
                    {state.studentSubjects.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.code}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter by status"
                    value={historyStatusFilter}
                    onChange={(e) => setHistoryStatusFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded border border-border text-[13px] bg-surface"
                  >
                    <option value="All">All Status</option>
                    <option value="Present">Present</option>
                    <option value="Absent">Absent</option>
                    <option value="Late">Late</option>
                  </select>
                </div>
              </div>
              <div className="bg-surface border border-border rounded-md divide-y divide-border shadow-sm">
                {state.studentActivities
                  .filter((act) => {
                    const mSub = historySubjectFilter === 'All' || act.subjectCode === historySubjectFilter;
                    const mStat = historyStatusFilter === 'All' || act.status === historyStatusFilter;
                    const q = historySearch.trim().toLowerCase();
                    const mSearch =
                      !q ||
                      act.subjectCode.toLowerCase().includes(q) ||
                      act.subjectName.toLowerCase().includes(q) ||
                      act.timestamp.toLowerCase().includes(q) ||
                      act.method.toLowerCase().includes(q);
                    return mSub && mStat && mSearch;
                  })
                  .map((act) => (
                    <div key={act.id} className="p-3.5 sm:px-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[13px] font-semibold text-on-surface">
                          {act.subjectCode} • {act.subjectName}
                        </p>
                        <p className="text-[12px] text-on-surface-muted">
                          {act.timestamp} • {act.method}
                        </p>
                      </div>
                      <StatusBadge tone={act.status === 'Present' ? 'success' : act.status === 'Late' ? 'warning' : 'danger'}>
                        {act.status}
                      </StatusBadge>
                    </div>
                  ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'mark' && (
          <div className="max-w-lg mx-auto flex flex-col gap-4">
            <div>
              <h2 className="font-headline text-[22px] font-bold text-on-surface">Mark Attendance</h2>
              <p className="text-[13px] text-on-surface-muted">
                {state.liveQr.active
                  ? `${state.liveQr.subjectCode} • ${state.liveQr.subjectName} • Room ${state.liveQr.room}`
                  : 'Waiting for an active lecture session'}
              </p>
            </div>

            {/* Method Tabs (Geo-Fencing vs QR Code Scan) */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-surface-subtle border border-border">
              <button
                type="button"
                onClick={() => {
                  setMarkMethod('geo');
                  setMarkFeedback(null);
                }}
                className={`py-2 rounded text-[13px] font-semibold transition-colors ${
                  markMethod === 'geo' ? 'bg-surface text-secondary shadow-sm' : 'text-on-surface-muted'
                }`}
              >
                Geo-Fencing
              </button>
              <button
                type="button"
                onClick={() => {
                  setMarkMethod('qr');
                  setMarkFeedback(null);
                }}
                className={`py-2 rounded text-[13px] font-semibold transition-colors ${
                  markMethod === 'qr' ? 'bg-surface text-secondary shadow-sm' : 'text-on-surface-muted'
                }`}
              >
                QR Code Scan
              </button>
            </div>

            {alreadyCheckedInLive && state.liveQr.active && (
              <div className="p-3 rounded-md bg-success-container text-on-success-container flex items-center gap-2.5 text-[13px] font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>You are already marked Present for {state.liveQr.subjectCode} ({activeRoll}).</span>
              </div>
            )}

            {markMethod === 'geo' ? (
              <section className="bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-on-surface">GPS Location Status</span>
                  <StatusBadge
                    tone={
                      !state.liveQr.geoFenceEnabled
                        ? 'neutral'
                        : simDistance <= state.liveQr.geoRadiusMeters
                          ? 'success'
                          : 'danger'
                    }
                    icon={
                      !state.liveQr.geoFenceEnabled
                        ? 'none'
                        : simDistance <= state.liveQr.geoRadiusMeters
                          ? 'check'
                          : 'warning'
                    }
                  >
                    {!state.liveQr.geoFenceEnabled
                      ? 'Geo-Fence Disabled'
                      : simDistance <= state.liveQr.geoRadiusMeters
                        ? 'Inside Permitted Area'
                        : 'Outside Area'}
                  </StatusBadge>
                </div>

                <div className="divide-y divide-border text-[13px]">
                  <div className="py-2 flex justify-between">
                    <span className="text-on-surface-muted">Location Permission</span>
                    <span className="font-semibold text-on-success-container">Granted</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-on-surface-muted">Distance from Class</span>
                    <span className="font-mono font-semibold text-on-surface tabular-nums">{simDistance} meters</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-on-surface-muted">Allowed Radius</span>
                    <span className="font-mono text-on-surface tabular-nums">{state.liveQr.geoRadiusMeters} meters</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-on-surface-muted">GPS Accuracy</span>
                    <span className="font-mono text-on-surface">± 6m (High)</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-on-surface-muted">Token Refresh In</span>
                    <span className="font-mono text-on-warning-container font-semibold tabular-nums">
                      {state.liveQr.active ? formatCountdown(liveCountdownSec) : 'Closed'}
                    </span>
                  </div>
                </div>

                <div className="pt-1">
                  <label className="flex items-center justify-between text-[12px] text-on-surface-muted mb-1">
                    <span className="inline-flex items-center gap-1">
                      <LocateFixed className="w-3.5 h-3.5 text-secondary" />
                      Simulate GPS Distance
                    </span>
                    <span className="font-mono font-semibold text-on-surface">{simDistance}m</span>
                  </label>
                  <input
                    type="range"
                    min={5}
                    max={90}
                    value={simDistance}
                    onChange={(e) => setSimDistance(Number(e.target.value))}
                    className="w-full accent-secondary"
                  />
                </div>

                <div className="flex flex-col gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => pushToast(`Location re-verified: ${simDistance}m from ${state.liveQr.room}.`, 'info')}
                    className="w-full py-2.5 rounded border border-border-strong bg-surface text-on-surface text-[13px] font-semibold hover:bg-surface-subtle"
                  >
                    Verify Location Again
                  </button>
                  <button
                    type="button"
                    disabled={!state.liveQr.active || alreadyCheckedInLive}
                    onClick={() => {
                      const res = studentMarkLiveAttendance('__GEO_ONLY__', simDistance, 'QR + Geo-Fence');
                      setMarkFeedback(res);
                    }}
                    className="w-full py-3 rounded bg-secondary text-on-secondary text-[14px] font-semibold hover:bg-secondary-hover disabled:opacity-50"
                  >
                    {alreadyCheckedInLive
                      ? 'Already Marked Present'
                      : !state.liveQr.active
                        ? 'Session Closed'
                        : 'Mark Attendance'}
                  </button>
                </div>
              </section>
            ) : (
              <section className="bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col items-center text-center gap-4">
                <div className="w-full flex items-center justify-between text-[13px]">
                  <span className="text-on-surface-muted">Camera Permission</span>
                  <span className="font-semibold text-on-success-container">Active</span>
                </div>

                <div className="w-52 h-52 rounded-lg bg-primary flex items-center justify-center border-4 border-secondary">
                  <div className="w-36 h-36 border-2 border-dashed border-on-primary/70 rounded flex flex-col items-center justify-center gap-2 text-on-primary">
                    <QrCode className="w-10 h-10" aria-hidden="true" />
                    <span className="text-[12px]">
                      {state.liveQr.active ? `Refresh: ${formatCountdown(liveCountdownSec)}` : 'Session Closed'}
                    </span>
                  </div>
                </div>

                {state.liveQr.active ? (
                  <div className="w-full bg-background border border-border rounded p-3 text-left text-[13px]">
                    <p className="font-semibold text-on-surface">Active Session</p>
                    <p className="text-on-surface-muted">
                      {state.liveQr.subjectCode} • {state.liveQr.subjectName} • {state.liveQr.room}
                    </p>
                    <p className="font-mono text-[12px] text-secondary mt-1">
                      Live token: <strong>{state.liveQr.token}</strong>
                    </p>
                  </div>
                ) : (
                  <div className="w-full bg-background border border-border rounded p-3 text-[13px] text-on-surface-muted">
                    No active QR session open right now.
                  </div>
                )}

                <form onSubmit={handleMarkSubmit} className="w-full flex flex-col gap-2.5">
                  <input
                    type="text"
                    value={tokenInput}
                    disabled={!state.liveQr.active || alreadyCheckedInLive}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder={state.liveQr.active ? state.liveQr.token : 'Enter token'}
                    className="w-full px-3 py-2 rounded border border-border-strong font-mono text-[13px] uppercase text-center disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={!state.liveQr.active || alreadyCheckedInLive}
                    className="w-full py-2.5 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover disabled:opacity-50"
                  >
                    {alreadyCheckedInLive ? 'Already Marked Present' : 'Confirm Attendance'}
                  </button>
                  <button
                    type="button"
                    disabled={!state.liveQr.active || alreadyCheckedInLive}
                    onClick={handleQuickDemoScan}
                    className="w-full py-2 rounded border border-secondary text-secondary bg-secondary-container/30 text-[13px] font-semibold disabled:opacity-50"
                  >
                    Simulate Camera Scan
                  </button>
                </form>
              </section>
            )}

            {markFeedback && (
              <div
                className={`p-3 rounded-md flex items-center gap-2.5 text-[13px] font-medium ${
                  markFeedback.ok
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-danger-container text-on-danger-container'
                }`}
              >
                {markFeedback.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{markFeedback.message}</span>
              </div>
            )}
          </div>
        )}

        {activeTab === 'alerts' && (
          <div className="max-w-2xl mx-auto flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-headline text-[22px] font-bold text-on-surface">Notifications</h2>
                <p className="text-[13px] text-on-surface-muted">{unreadCount} unread attendance alerts</p>
              </div>
              <button
                type="button"
                onClick={() => markAllNotificationsRead('student')}
                className="text-[12px] font-semibold text-secondary underline"
              >
                Mark all read
              </button>
            </div>
            <div className="flex flex-col gap-2.5">
              {notifications.map((n) => (
                <article
                  key={n.id}
                  className={`bg-surface rounded-md p-3.5 shadow-sm flex items-start gap-3 border ${
                    !n.read && n.tone === 'danger'
                      ? 'border-danger/50'
                      : !n.read
                        ? 'border-secondary'
                        : 'border-border'
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                      n.tone === 'danger'
                        ? 'bg-danger-container text-on-danger-container'
                        : n.tone === 'success'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-secondary-container text-secondary'
                    }`}
                  >
                    {n.tone === 'danger' ? (
                      <AlertTriangle className="w-[18px] h-[18px]" />
                    ) : n.tone === 'success' ? (
                      <CheckCircle2 className="w-[18px] h-[18px]" />
                    ) : (
                      <QrCode className="w-[18px] h-[18px]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-on-surface">{n.title}</p>
                      {!n.read && (
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            n.tone === 'danger' ? 'bg-danger' : 'bg-secondary'
                          }`}
                        />
                      )}
                    </div>
                    <p className="text-[13px] text-on-surface-muted mt-0.5">{n.message}</p>
                    <p className="font-mono text-[11px] text-on-surface-muted mt-1">{n.time}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="max-w-lg mx-auto flex flex-col gap-4">
            <section className="bg-primary text-on-primary rounded-lg p-6 flex flex-col items-center text-center gap-2 shadow-sm">
              <div className="w-20 h-20 rounded-full bg-secondary text-on-secondary border-4 border-on-primary/20 flex items-center justify-center font-headline text-[24px] font-bold">
                {activeInitials}
              </div>
              <h2 className="font-headline text-[20px] font-bold text-on-primary">{activeName}</h2>
              <p className="font-mono text-[12px] text-primary-container">Roll No: {activeRoll} • {activeEnrollment}</p>
              <div className="mt-1">
                <StatusBadge tone={isEligible ? 'success' : 'danger'}>
                  {isEligible ? 'Exam Eligible' : 'Below Threshold'}
                </StatusBadge>
              </div>
            </section>

            {/* Read-only Academic Profile */}
            <section className="bg-surface border border-border rounded-md p-4 shadow-sm divide-y divide-border text-[13px]">
              <div className="py-2.5 flex justify-between"><span className="text-on-surface-muted">Department</span><span className="font-semibold text-on-surface">{activeRecord?.department ?? state.currentUser?.department ?? 'CSE'}</span></div>
              <div className="py-2.5 flex justify-between"><span className="text-on-surface-muted">Course</span><span className="font-semibold text-on-surface">{activeClassLabel}</span></div>
              <div className="py-2.5 flex justify-between"><span className="text-on-surface-muted">Semester, Div &amp; Batch</span><span className="font-semibold text-on-surface">{activeSemester} • {activeDivision} • {activeBatch}</span></div>
              <div className="py-2.5 flex justify-between"><span className="text-on-surface-muted">Institutional Email</span><span className="text-on-surface truncate ml-2">{activeEmail}</span></div>
              <div className="py-2.5 flex justify-between"><span className="text-on-surface-muted">Contact</span><span className="font-mono text-on-surface">{activePhone}</span></div>
            </section>

            <p className="text-[12px] text-on-surface-muted px-1 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-secondary shrink-0" />
              <span>Academic records are read-only. Contact the CSE Department office for corrections.</span>
            </p>

            {/* Account Actions */}
            <section className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => setPasswordModalOpen(true)}
                className="w-full py-2.5 px-4 rounded-md bg-surface border border-border-strong text-on-surface text-[13px] font-semibold flex items-center justify-between hover:bg-surface-subtle"
              >
                <span className="inline-flex items-center gap-2">
                  <Lock className="w-4 h-4 text-primary" />
                  Change Password
                </span>
                <ChevronRight className="w-4 h-4 text-on-surface-muted" />
              </button>
              <button
                type="button"
                onClick={signOut}
                className="w-full py-2.5 px-4 rounded-md bg-danger-container text-on-danger-container text-[13px] font-semibold flex items-center justify-center gap-2 hover:opacity-90"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </section>

            <Modal
              open={passwordModalOpen}
              onClose={() => setPasswordModalOpen(false)}
              title="Change Password & Security"
              maxWidth="max-w-3xl"
            >
              <ProfileSecurityPanel compactHeader />
            </Modal>
          </div>
        )}
      </main>

      <footer className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 pb-2 text-[12px] text-on-surface-muted flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold text-on-surface">Ashokrao Mane Group of Institution</span>
        <span>AMG Attendance Management • Student Portal</span>
      </footer>

      {/* Fixed Mobile Bottom Navigation (matches Stitch Student_Mobile_Home.html) */}
      <nav
        aria-label="Student mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 bg-surface border-t border-border px-2 py-1.5 grid grid-cols-5 items-center z-30 shadow-md"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[44px] transition-colors ${
                active ? 'text-secondary font-semibold' : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              <Icon className="w-[22px] h-[22px]" aria-hidden="true" />
              <span className="text-[11px] font-semibold leading-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
