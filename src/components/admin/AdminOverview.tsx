import React from 'react';
import {
  Users,
  BadgeCheck,
  Building2,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  Download,
  BarChart3,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  ReferenceLine,
} from 'recharts';
import { useCampus } from '../../context/CampusContext';
import { INITIAL_DAILY_TREND, INITIAL_MONTHLY_OVERVIEW } from '../../data/seedData';
import { downloadExcelXlsx, downloadPdfReport } from '../../utils/exportCsv';
import { StatusBadge } from '../shared/UiPrimitives';

interface AdminOverviewProps {
  onNavigate: (tab: string) => void;
  globalSearch: string;
}

const DONUT_DATA = [
  { name: 'Present', value: 4261, pct: '88.4%', color: '#16A34A' },
  { name: 'Absent', value: 443, pct: '9.2%', color: '#DC2626' },
  { name: 'Pending Verification', value: 116, pct: '2.4%', color: '#F59E0B' },
];

export const AdminOverview: React.FC<AdminOverviewProps> = ({ onNavigate, globalSearch }) => {
  const { state, pushToast } = useCampus();

  const totalStudents = 4820 + Math.max(0, state.students.length - 12);
  const totalFaculty = 218 + Math.max(0, state.faculty.length - 6);
  const totalDepartments = state.departments.length;
  const totalSubjects = 164 + Math.max(0, state.subjects.length - 9);
  const totalSessions = 12480 + Math.max(0, state.sessions.length - 6);

  const filteredSessions = state.sessions.filter((s) => {
    if (!globalSearch.trim()) return true;
    const q = globalSearch.toLowerCase();
    return (
      s.subjectCode.toLowerCase().includes(q) ||
      s.subjectName.toLowerCase().includes(q) ||
      s.facultyName.toLowerCase().includes(q) ||
      s.classLabel.toLowerCase().includes(q)
    );
  });

  const handleExportSummaryExcel = () => {
    downloadExcelXlsx(
      'amg-admin-summary-2026-12-28',
      'Institution Summary',
      'Institution-Wide Department Attendance Summary',
      ['Department', 'HOD', 'Students', 'Faculty', 'Attendance %', 'Daily Lock'],
      state.departments.map((d) => [
        d.name,
        d.hodName,
        d.studentCount,
        d.facultyCount,
        `${d.attendancePct}%`,
        d.dailyLocked ? 'Locked' : 'Pending',
      ]),
      [`Academic Year: ${state.config.academicYear}`, `Semester: ${state.config.activeSemester}`],
    );
    pushToast('Exported institution summary as Excel (.xlsx).', 'success');
  };

  const handleExportSummaryPdf = () => {
    downloadPdfReport(
      'amg-admin-summary-2026-12-28',
      'Institution-Wide Department Attendance Summary',
      ['Department', 'HOD', 'Students', 'Faculty', 'Attendance %', 'Daily Lock'],
      state.departments.map((d) => [
        d.name,
        d.hodName,
        d.studentCount,
        d.facultyCount,
        `${d.attendancePct}%`,
        d.dailyLocked ? 'Locked' : 'Pending',
      ]),
      [`Academic Year: ${state.config.academicYear}`, `Semester: ${state.config.activeSemester}`],
      [
        { label: 'Total Students', value: totalStudents.toLocaleString() },
        { label: 'Total Faculty', value: totalFaculty.toLocaleString() },
        { label: 'Departments', value: String(totalDepartments) },
        { label: 'Today %', value: '88.4%' },
      ],
    );
    pushToast('Exported institution summary as PDF.', 'success');
  };

  const deptBars = state.departments.slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[24px] sm:text-[28px] font-bold leading-[34px] tracking-[-0.25px] text-on-surface">
            Admin Attendance Overview
          </h1>
          <p className="text-[14px] text-on-surface-muted">
            Institution-wide attendance metrics for Monday, 28 Dec 2026
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleExportSummaryExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-surface border border-border-strong text-on-surface text-[12px] font-semibold hover:bg-surface-subtle transition-colors whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4 text-success" aria-hidden="true" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportSummaryPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-surface border border-border-strong text-on-surface text-[12px] font-semibold hover:bg-surface-subtle transition-colors whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4 text-danger" aria-hidden="true" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[12px] font-semibold hover:bg-secondary-hover transition-colors whitespace-nowrap shrink-0"
          >
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
            <span>Generate Report</span>
          </button>
        </div>
      </div>

      {/* 6 Overview KPI Cards */}
      <section aria-label="Institution overview metrics" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4 items-stretch">
        <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted">Total Students</span>
            <Users className="w-[18px] h-[18px] text-secondary shrink-0" aria-hidden="true" />
          </div>
          <p className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">
            {totalStudents.toLocaleString()}
          </p>
          <span className="text-[13px] text-on-surface-muted">Across 24 divisions</span>
        </article>

        <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted">Total Faculty</span>
            <BadgeCheck className="w-[18px] h-[18px] text-primary shrink-0" aria-hidden="true" />
          </div>
          <p className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">
            {totalFaculty.toLocaleString()}
          </p>
          <span className="text-[13px] text-on-surface-muted">196 active today</span>
        </article>

        <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted">Departments</span>
            <Building2 className="w-[18px] h-[18px] text-primary shrink-0" aria-hidden="true" />
          </div>
          <p className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">
            {totalDepartments}
          </p>
          <span className="text-[13px] text-on-surface-muted">All HODs assigned</span>
        </article>

        <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted">Total Subjects</span>
            <BookOpen className="w-[18px] h-[18px] text-secondary shrink-0" aria-hidden="true" />
          </div>
          <p className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">
            {totalSubjects}
          </p>
          <span className="text-[13px] text-on-surface-muted">112 Theory &bull; 52 Labs</span>
        </article>

        <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted">Total Sessions</span>
            <CalendarCheck2 className="w-[18px] h-[18px] text-primary shrink-0" aria-hidden="true" />
          </div>
          <p className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">
            {totalSessions.toLocaleString()}
          </p>
          <span className="text-[13px] text-on-surface-muted">142 held today</span>
        </article>

        <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted">Today&apos;s Attendance</span>
            <CheckCircle2 className="w-[18px] h-[18px] text-on-success-container shrink-0" aria-hidden="true" />
          </div>
          <p className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">88.4%</p>
          <StatusBadge tone="success">+1.8% vs last Mon</StatusBadge>
        </article>
      </section>

      {/* Row 2: Daily Trend + Present vs Absent */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <article className="lg:col-span-8 bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col justify-between gap-4">
          <header className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-headline text-[18px] font-semibold text-on-surface">Daily Attendance Trend</h2>
              <p className="text-[13px] text-on-surface-muted">
                7-day institution attendance percentage across all lectures and labs
              </p>
            </div>
            <span className="font-mono text-[12px] text-on-surface-muted">22 Dec – 28 Dec</span>
          </header>

          <div className="w-full h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={INITIAL_DAILY_TREND} margin={{ top: 10, right: 14, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#EEF0FF" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="day"
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                  tick={{ fill: '#545F73', fontSize: 12, fontWeight: 600 }}
                />
                <YAxis
                  domain={[78, 92]}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#545F73', fontSize: 12 }}
                />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Attendance']}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                    fontSize: '13px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="pct"
                  stroke="#2563EB"
                  strokeWidth={3}
                  fill="url(#trendFill)"
                  dot={{ r: 4, fill: '#172554', strokeWidth: 0 }}
                  activeDot={{ r: 6, fill: '#2563EB', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="lg:col-span-4 bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col justify-between gap-4">
          <header>
            <h2 className="font-headline text-[18px] font-semibold text-on-surface">Present vs Absent</h2>
            <p className="text-[13px] text-on-surface-muted">Today&apos;s 4,820 enrolled student slots</p>
          </header>

          <div className="relative w-full h-40 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={DONUT_DATA}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={64}
                  startAngle={90}
                  endAngle={-270}
                  stroke="none"
                >
                  {DONUT_DATA.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [Number(value).toLocaleString(), 'Students']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-headline text-[22px] font-semibold text-on-surface tabular-nums">88.4%</span>
              <span className="text-[12px] font-semibold text-on-surface-muted">Present</span>
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-3 border-t border-border">
            {DONUT_DATA.map((item) => (
              <div key={item.name} className="flex items-center justify-between text-[13px]">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="text-on-surface">{item.name}</span>
                </div>
                <span className="font-mono text-[12px] text-on-surface tabular-nums">
                  {item.value.toLocaleString()} ({item.pct})
                </span>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Row 3: Department-wise Percentage + Monthly Overview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <article className="lg:col-span-6 bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col gap-4">
          <header className="flex items-center justify-between">
            <div>
              <h2 className="font-headline text-[18px] font-semibold text-on-surface">Department-wise Attendance</h2>
              <p className="text-[13px] text-on-surface-muted">Current semester average across academic departments</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('departments')}
              className="text-[12px] font-semibold text-secondary hover:underline whitespace-nowrap shrink-0"
            >
              Manage
            </button>
          </header>

          <div className="flex flex-col gap-3.5">
            {deptBars.map((dept) => {
              const barColor =
                dept.attendancePct >= 88
                  ? 'bg-success'
                  : dept.attendancePct >= 80
                    ? 'bg-secondary'
                    : 'bg-warning';
              return (
                <div key={dept.id} className="flex flex-col gap-1.5">
                  <div className="flex justify-between items-center text-[13px]">
                    <span className="font-semibold text-on-surface">{dept.name}</span>
                    <span className="font-mono text-[12px] text-on-surface tabular-nums">
                      {dept.attendancePct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor} transition-all duration-300`}
                      style={{ width: `${dept.attendancePct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        <article className="lg:col-span-6 bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col justify-between gap-4">
          <header>
            <h2 className="font-headline text-[18px] font-semibold text-on-surface">Monthly Attendance Overview</h2>
            <p className="text-[13px] text-on-surface-muted">
              Jul – Dec 2026 monthly average vs {state.config.minAttendancePct}% threshold
            </p>
          </header>

          <div className="w-full h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={INITIAL_MONTHLY_OVERVIEW} margin={{ top: 14, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="month"
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                  tick={{ fill: '#545F73', fontSize: 12, fontWeight: 600 }}
                />
                <YAxis
                  domain={[60, 100]}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#545F73', fontSize: 12 }}
                />
                <Tooltip
                  formatter={(value) => [`${value}%`, 'Monthly Average']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                />
                <ReferenceLine
                  y={state.config.minAttendancePct}
                  stroke="#DC2626"
                  strokeDasharray="4 4"
                  label={{
                    value: `${state.config.minAttendancePct}% min`,
                    position: 'insideTopRight',
                    fill: '#DC2626',
                    fontSize: 11,
                  }}
                />
                <Bar dataKey="pct" radius={[4, 4, 0, 0]} maxBarSize={38}>
                  {INITIAL_MONTHLY_OVERVIEW.map((entry, idx) => (
                    <Cell
                      key={entry.month}
                      fill={idx === 3 || idx === 5 ? '#2563EB' : '#172554'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>

      {/* Row 4: Recent Attendance Activities */}
      <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
        <header className="px-6 py-4 border-b border-border flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-[18px] font-semibold text-on-surface">Recent Attendance Activities</h2>
            <p className="text-[13px] text-on-surface-muted">
              Latest completed and active sessions across departments
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('attendance')}
            className="text-[12px] font-semibold text-secondary hover:underline whitespace-nowrap shrink-0"
          >
            View all sessions
          </button>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-surface-subtle border-b border-border">
              <tr>
                <th scope="col" className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">
                  Subject &amp; Type
                </th>
                <th scope="col" className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">
                  Faculty
                </th>
                <th scope="col" className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">
                  Class / Div
                </th>
                <th scope="col" className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">
                  Method
                </th>
                <th scope="col" className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">
                  Attendance
                </th>
                <th scope="col" className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredSessions.slice(0, 6).map((s) => {
                const pct = s.totalCount > 0 ? ((s.presentCount / s.totalCount) * 100).toFixed(1) : '0.0';
                return (
                  <tr
                    key={s.id}
                    onClick={() => onNavigate('attendance')}
                    className="hover:bg-background cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 text-[14px] font-semibold text-on-surface whitespace-nowrap">
                      {s.subjectCode} &bull; {s.subjectName} ({s.lectureLabel})
                    </td>
                    <td className="px-4 py-3 text-[14px] text-on-surface whitespace-nowrap">{s.facultyName}</td>
                    <td className="px-4 py-3 text-[14px] text-on-surface-muted whitespace-nowrap">{s.classLabel}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge
                        tone={
                          s.method === 'QR + Geo-Fence'
                            ? 'secondary'
                            : s.method === 'QR Code'
                              ? 'primary'
                              : 'neutral'
                        }
                      >
                        {s.method}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 font-mono text-[13px] text-on-surface tabular-nums whitespace-nowrap">
                      {s.presentCount} / {s.totalCount} ({pct}%)
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge
                        tone={
                          s.status === 'Completed'
                            ? 'success'
                            : s.status === 'In Progress'
                              ? 'warning'
                              : s.status === 'Draft'
                                ? 'danger'
                                : 'neutral'
                        }
                        icon={s.status === 'Completed' ? 'check' : s.status === 'In Progress' ? 'clock' : 'none'}
                      >
                        {s.status}
                      </StatusBadge>
                    </td>
                  </tr>
                );
              })}
              {filteredSessions.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[14px] text-on-surface-muted">
                    No sessions match &ldquo;{globalSearch}&rdquo;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
