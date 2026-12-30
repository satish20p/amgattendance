import React from 'react';
import {
  PlusCircle,
  BookOpen,
  Users,
  Presentation,
  FlaskConical,
  ClipboardCheck,
  Clock,
  QrCode,
  LocateFixed,
  ListChecks,
  FileUp,
  CheckCircle2,
  BarChart3,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { StatusBadge } from '../shared/UiPrimitives';
import { resolveSubjectLabStudents } from '../shared/SubjectLabMapperModal';

interface FacultyOverviewProps {
  onNavigate: (tab: string, sessionId?: string) => void;
}

export const FacultyOverview: React.FC<FacultyOverviewProps> = ({ onNavigate }) => {
  const { state, startLiveQrSession, finalizeSession } = useCampus();

  const activeFacultyName = state.currentUser?.name ?? 'Ms. Shwetali Tanaji Lohar';
  const activeDept =
    state.faculty.find((f) => f.name.toLowerCase() === activeFacultyName.toLowerCase())?.department ??
    'CSE';

  const assignedSubjects = state.subjects.filter(
    (s) => s.facultyName.trim().toLowerCase() === activeFacultyName.trim().toLowerCase(),
  );
  const assignedSubjectCodes = new Set(assignedSubjects.map((s) => s.code));
  const assignedDivisionsSet = new Set<string>();
  assignedSubjects.forEach((s) => {
    if (s.division && s.classLabel) assignedDivisionsSet.add(`${s.classLabel} • ${s.division}`);
    else if (s.division) assignedDivisionsSet.add(s.division);
  });
  const totalMappedStudents = new Set(
    assignedSubjects.flatMap((sub) =>
      resolveSubjectLabStudents(sub, state.students).students.map((st) => st.id),
    ),
  ).size;

  const assignedClasses =
    assignedDivisionsSet.size > 0
      ? state.classes.filter((c) => assignedDivisionsSet.has(c.name))
      : state.classes.filter((c) => c.department === activeDept);

  const facultyTimetable = state.timetable.filter(
    (t) =>
      t.facultyName.trim().toLowerCase() === activeFacultyName.trim().toLowerCase() ||
      assignedSubjectCodes.has(t.subjectCode),
  );
  const facultySessions = state.sessions.filter(
    (s) =>
      s.facultyName.trim().toLowerCase() === activeFacultyName.trim().toLowerCase() ||
      assignedSubjectCodes.has(s.subjectCode),
  );
  const todayLectures = facultyTimetable.filter((s) => s.day === 'Mon' && s.type === 'Lecture').length;
  const todayLabs = facultyTimetable.filter((s) => s.day === 'Mon' && s.type === 'Lab').length;
  const pendingDraft = facultySessions.find((s) => s.status === 'Draft');
  const pendingCount = facultySessions.filter((s) => s.status === 'Draft').length;
  const totalSessions = facultySessions.length;
  const avgPct =
    totalSessions > 0
      ? (
          facultySessions.reduce(
            (sum, s) => sum + (s.totalCount > 0 ? (s.presentCount / s.totalCount) * 100 : 0),
            0,
          ) / totalSessions
        ).toFixed(1)
      : '0.0';

  const cs301 = state.sessions.find((s) => s.id === 'ses-cs301-14') ?? facultySessions[0];
  const cs304 = state.sessions.find((s) => s.id === 'ses-cs304-11') ?? facultySessions[1];
  const cs301l = state.sessions.find((s) => s.id === 'ses-cs301l-07') ?? facultySessions[2];

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[24px] sm:text-[28px] font-bold leading-[34px] tracking-[-0.25px] text-on-surface">
            Welcome, {activeFacultyName}
          </h1>
          <p className="text-[14px] text-on-surface-muted">
            Monday, 28 Dec 2026 &bull; {todayLectures} lecture{todayLectures === 1 ? '' : 's'} and {todayLabs} lab{todayLabs === 1 ? '' : 's'} scheduled today &bull; {totalMappedStudents} mapped students
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('create-session')}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-secondary text-on-secondary text-[14px] font-semibold hover:bg-secondary-hover transition-colors whitespace-nowrap shrink-0"
        >
          <PlusCircle className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Create Attendance Session</span>
        </button>
      </div>

      {/* 6 Faculty Overview KPI Cards */}
      <section aria-label="Faculty summary metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4 items-stretch">
        <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted">Assigned Subjects</span>
            <BookOpen className="w-[18px] h-[18px] text-primary shrink-0" aria-hidden="true" />
          </div>
          <p className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">{assignedSubjects.length}</p>
          <span className="text-[13px] text-on-surface-muted truncate">
            {assignedSubjects.map((s) => s.code).join(', ') || 'No subjects yet'}
          </span>
        </article>

        <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted">Mapped Students</span>
            <Users className="w-[18px] h-[18px] text-secondary shrink-0" aria-hidden="true" />
          </div>
          <p className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">{totalMappedStudents}</p>
          <span className="text-[13px] text-on-surface-muted truncate">
            {assignedClasses.length} assigned division{assignedClasses.length === 1 ? '' : 's'}
          </span>
        </article>

        <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted">Weekly Lectures</span>
            <Presentation className="w-[18px] h-[18px] text-secondary shrink-0" aria-hidden="true" />
          </div>
          <p className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">
            {facultyTimetable.filter((t) => t.type === 'Lecture').length}
          </p>
          <span className="text-[13px] text-on-surface-muted">Lecture slots</span>
        </article>

        <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted">Weekly Labs</span>
            <FlaskConical className="w-[18px] h-[18px] text-primary shrink-0" aria-hidden="true" />
          </div>
          <p className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">
            {facultyTimetable.filter((t) => t.type === 'Lab').length}
          </p>
          <span className="text-[13px] text-on-surface-muted">Practical batches</span>
        </article>

        <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted">Total Sessions</span>
            <ClipboardCheck className="w-[18px] h-[18px] text-primary shrink-0" aria-hidden="true" />
          </div>
          <p className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">{totalSessions}</p>
          <span className="text-[13px] text-on-surface-muted">{avgPct}% avg attendance</span>
        </article>

        <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted">Pending Attendance</span>
            <Clock className={`w-[18px] h-[18px] shrink-0 ${pendingCount > 0 ? 'text-on-warning-container' : 'text-on-success-container'}`} aria-hidden="true" />
          </div>
          <p className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">{pendingCount}</p>
          {pendingCount > 0 ? (
            <StatusBadge tone="warning">Action Needed</StatusBadge>
          ) : (
            <StatusBadge tone="success">All Finalized</StatusBadge>
          )}
        </article>
      </section>

      {/* Quick Attendance Operations */}
      <section aria-label="Quick attendance operations" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        <button
          type="button"
          onClick={() => onNavigate('qr-attendance')}
          className="text-left bg-surface border border-border rounded-md p-4 shadow-sm hover:border-secondary transition-colors flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded bg-secondary-container text-secondary flex items-center justify-center shrink-0">
            <QrCode className="w-[22px] h-[22px]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-title text-[16px] font-semibold text-on-surface">QR Code Attendance</h2>
            <p className="text-[13px] text-on-surface-muted">Start dynamic rotating QR</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('geofence')}
          className="text-left bg-surface border border-border rounded-md p-4 shadow-sm hover:border-secondary transition-colors flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded bg-primary-container text-primary flex items-center justify-center shrink-0">
            <LocateFixed className="w-[22px] h-[22px]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-title text-[16px] font-semibold text-on-surface">Geo-Fencing Setup</h2>
            <p className="text-[13px] text-on-surface-muted">
              Configure GPS &amp; {state.config.defaultGeoRadiusMeters}m radius
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('manual')}
          className="text-left bg-surface border border-border rounded-md p-4 shadow-sm hover:border-secondary transition-colors flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded bg-success-container text-on-success-container flex items-center justify-center shrink-0">
            <ListChecks className="w-[22px] h-[22px]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-title text-[16px] font-semibold text-on-surface">Manual Attendance</h2>
            <p className="text-[13px] text-on-surface-muted">Mark roll-wise Present/Absent</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('reports')}
          className="text-left bg-surface border border-border rounded-md p-4 shadow-sm hover:border-secondary transition-colors flex items-center gap-3.5"
        >
          <div className="w-10 h-10 rounded bg-surface-subtle text-primary flex items-center justify-center shrink-0">
            <BarChart3 className="w-[22px] h-[22px]" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-title text-[16px] font-semibold text-on-surface">Excel &amp; PDF Reports</h2>
            <p className="text-[13px] text-on-surface-muted">Download full analytics</p>
          </div>
        </button>
      </section>

      {/* Today's Schedule & Pending Action */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <article className="lg:col-span-8 bg-surface border border-border rounded-md shadow-sm overflow-hidden flex flex-col">
          <header className="px-6 py-4 border-b border-border flex items-center justify-between gap-4">
            <div>
              <h2 className="font-headline text-[18px] font-semibold text-on-surface">
                Today&apos;s Lecture &amp; Lab Schedule
              </h2>
              <p className="text-[13px] text-on-surface-muted">
                Launch or review attendance directly from your timetable
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('timetable')}
              className="text-[12px] font-semibold text-secondary hover:underline whitespace-nowrap shrink-0"
            >
              Full timetable
            </button>
          </header>

          <div className="divide-y divide-border flex-1">
            {cs301 && (
              <div className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="font-mono text-[12px] px-2.5 py-1.5 rounded bg-surface-subtle text-on-surface tabular-nums shrink-0">
                    09:00 AM
                  </span>
                  <div className="min-w-0">
                    <p className="font-title text-[15px] font-semibold text-on-surface">
                      {cs301.subjectCode} &bull; {cs301.subjectName} ({cs301.lectureLabel})
                    </p>
                    <p className="text-[13px] text-on-surface-muted">
                      {cs301.classLabel} &bull; Room {cs301.room}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusBadge tone="success" icon="check">
                    {cs301.presentCount} / {cs301.totalCount} Present
                  </StatusBadge>
                  <button
                    type="button"
                    onClick={() => onNavigate('edit-attendance', cs301.id)}
                    className="px-3 py-1.5 rounded border border-border-strong bg-surface text-on-surface text-[12px] font-semibold hover:bg-surface-subtle"
                  >
                    View
                  </button>
                </div>
              </div>
            )}

            {cs304 && (
              <div className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 bg-secondary-container/25">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="font-mono text-[12px] px-2.5 py-1.5 rounded bg-secondary text-on-secondary tabular-nums shrink-0">
                    11:00 AM
                  </span>
                  <div className="min-w-0">
                    <p className="font-title text-[15px] font-semibold text-on-surface">
                      {cs304.subjectCode} &bull; {cs304.subjectName} ({cs304.lectureLabel})
                    </p>
                    <p className="text-[13px] text-on-surface-muted">
                      {cs304.classLabel} &bull; Room {cs304.room}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusBadge tone={cs304.status === 'Completed' ? 'success' : 'warning'} icon={cs304.status === 'Completed' ? 'check' : 'clock'}>
                    {cs304.status === 'Completed' ? `${cs304.presentCount} / ${cs304.totalCount} Done` : 'Starting Now'}
                  </StatusBadge>
                  <button
                    type="button"
                    onClick={() => {
                      startLiveQrSession(cs304.id);
                      onNavigate('qr-attendance', cs304.id);
                    }}
                    className="px-3 py-1.5 rounded bg-secondary text-on-secondary text-[12px] font-semibold hover:bg-secondary-hover"
                  >
                    {state.liveQr.active && state.liveQr.sessionId === cs304.id ? 'Open Live QR' : 'Start Session'}
                  </button>
                </div>
              </div>
            )}

            {cs301l && (
              <div className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="font-mono text-[12px] px-2.5 py-1.5 rounded bg-surface-subtle text-on-surface tabular-nums shrink-0">
                    02:00 PM
                  </span>
                  <div className="min-w-0">
                    <p className="font-title text-[15px] font-semibold text-on-surface">
                      {cs301l.subjectCode} &bull; {cs301l.subjectName} ({cs301l.lectureLabel})
                    </p>
                    <p className="text-[13px] text-on-surface-muted">
                      {cs301l.classLabel} &bull; Computer {cs301l.room}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <StatusBadge tone="neutral">Scheduled</StatusBadge>
                  <button
                    type="button"
                    onClick={() => onNavigate('manual', cs301l.id)}
                    className="px-3 py-1.5 rounded border border-border-strong bg-surface text-on-surface text-[12px] font-semibold hover:bg-surface-subtle"
                  >
                    Prepare
                  </button>
                </div>
              </div>
            )}
          </div>
        </article>

        {/* Pending Attendance Reminder Card */}
        <article className="lg:col-span-4 bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col justify-between gap-4">
          {pendingDraft ? (
            <>
              <div className="flex flex-col gap-3">
                <div>
                  <StatusBadge tone="warning" icon="warning">
                    {pendingCount} Pending Submission{pendingCount > 1 ? 's' : ''}
                  </StatusBadge>
                </div>
                <h2 className="font-headline text-[18px] font-semibold text-on-surface">
                  {pendingDraft.subjectCode} &bull; {pendingDraft.subjectName}
                </h2>
                <p className="text-[14px] leading-[20px] text-on-surface-muted">
                  {pendingDraft.lectureLabel} ({pendingDraft.date}, {pendingDraft.classLabel}) was saved as a draft
                  with {pendingDraft.presentCount}/{pendingDraft.totalCount} students marked. Finalize before HOD
                  daily lock at {state.config.dailyLockTime}.
                </p>
              </div>
              <footer className="pt-3 border-t border-border flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('edit-attendance', pendingDraft.id)}
                  className="px-3 py-2 rounded border border-border-strong text-[12px] font-semibold text-on-surface hover:bg-surface-subtle"
                >
                  Review
                </button>
                <button
                  type="button"
                  onClick={() => finalizeSession(pendingDraft.id)}
                  className="px-3.5 py-2 rounded bg-secondary text-on-secondary text-[12px] font-semibold hover:bg-secondary-hover"
                >
                  Finalize Attendance
                </button>
              </footer>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center text-center gap-3 my-auto py-6">
              <div className="w-12 h-12 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h2 className="font-headline text-[18px] font-semibold text-on-surface">All Submissions Finalized</h2>
              <p className="text-[13px] text-on-surface-muted">
                No draft attendance sheets remain open before the {state.config.dailyLockTime} daily lock.
              </p>
            </div>
          )}
        </article>
      </section>
    </div>
  );
};
