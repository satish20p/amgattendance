import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { downloadExcelXlsx, downloadPdfReport } from '../../utils/exportCsv';
import { StatusBadge } from './UiPrimitives';

type ReportType =
  | 'subject'
  | 'daily'
  | 'student'
  | 'class'
  | 'faculty'
  | 'lecture'
  | 'lab'
  | 'monthly'
  | 'low';

interface ReportsAnalyticsViewProps {
  defaultDept?: string;
}

export const ReportsAnalyticsView: React.FC<ReportsAnalyticsViewProps> = ({ defaultDept = 'All' }) => {
  const { state, pushToast } = useCampus();
  const [reportType, setReportType] = useState<ReportType>('subject');
  const [deptFilter, setDeptFilter] = useState(defaultDept);
  const [semFilter, setSemFilter] = useState('All');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [fromDate, setFromDate] = useState('2026-12-01');
  const [toDate, setToDate] = useState('2026-12-28');

  const threshold = state.config.minAttendancePct;

  const filteredSessions = useMemo(
    () =>
      state.sessions.filter(
        (s) =>
          (deptFilter === 'All' || s.department === deptFilter) &&
          (subjectFilter === 'All' || s.subjectCode === subjectFilter),
      ),
    [state.sessions, deptFilter, subjectFilter],
  );

  const filteredStudents = useMemo(
    () =>
      state.students.filter(
        (st) =>
          (deptFilter === 'All' || st.department === deptFilter) &&
          (semFilter === 'All' || st.semester === semFilter),
      ),
    [state.students, deptFilter, semFilter],
  );

  const rows = useMemo(() => {
    if (reportType === 'subject' || reportType === 'lecture' || reportType === 'lab') {
      const relevantSubjects = state.subjects.filter((sub) => {
        if (deptFilter !== 'All' && sub.department !== deptFilter) return false;
        if (semFilter !== 'All' && sub.semester !== semFilter) return false;
        if (subjectFilter !== 'All' && sub.code !== subjectFilter) return false;
        if (reportType === 'lecture' && sub.type !== 'Theory') return false;
        if (reportType === 'lab' && sub.type !== 'Lab') return false;
        return true;
      });
      return relevantSubjects.map((sub) => {
        const subSessions = state.sessions.filter((s) => s.subjectCode === sub.code);
        const conducted = subSessions.length || 12;
        const avgPct =
          subSessions.length > 0
            ? (
                subSessions.reduce((acc, s) => acc + (s.totalCount > 0 ? (s.presentCount / s.totalCount) * 100 : 0), 0) /
                subSessions.length
              ).toFixed(1)
            : sub.code === 'MA301'
              ? '71.4'
              : sub.code === 'ME302'
                ? '73.3'
                : '88.5';
        const pctNum = parseFloat(avgPct);
        const totalStu = sub.type === 'Lab' ? 32 : 62;
        const presentAvg = Math.round((pctNum / 100) * totalStu);
        const absentAvg = Math.max(0, totalStu - presentAvg);
        return {
          col1: sub.code,
          col2: `${sub.name} (${sub.type})`,
          col3: sub.facultyName,
          col4: String(conducted),
          col5: String(presentAvg),
          col6: String(absentAvg),
          pct: pctNum,
          status: pctNum >= threshold ? 'Healthy' : pctNum >= 70 ? 'At Risk' : 'Critical',
        };
      });
    }

    if (reportType === 'student' || reportType === 'low') {
      const list = filteredStudents
        .map((st) => {
          const pct = st.total > 0 ? (st.attended / st.total) * 100 : 0;
          return {
            col1: st.rollNo,
            col2: st.name,
            col3: `${st.classLabel} • ${st.division}`,
            col4: String(st.total),
            col5: String(st.attended),
            col6: String(st.total - st.attended),
            pct,
            status: pct >= threshold ? 'Eligible' : pct >= 70 ? 'Warning' : 'Defaulter',
          };
        })
        .filter((r) => (reportType === 'low' ? r.pct < threshold : true));
      return list;
    }

    if (reportType === 'class') {
      return state.classes
        .filter((c) => deptFilter === 'All' || c.department === deptFilter)
        .map((c) => {
          const dept = state.departments.find((d) => d.code === c.department);
          const pct = dept?.attendancePct ?? 86.2;
          const present = Math.round((pct / 100) * c.studentsCount);
          return {
            col1: c.name,
            col2: `${c.department} • ${c.semester}`,
            col3: c.counselor,
            col4: String(c.studentsCount),
            col5: String(present),
            col6: String(c.studentsCount - present),
            pct,
            status: pct >= threshold ? 'Healthy' : 'At Risk',
          };
        });
    }

    if (reportType === 'faculty') {
      return state.faculty
        .filter((f) => deptFilter === 'All' || f.department === deptFilter)
        .map((f) => {
          const pct = f.activeToday ? 89.4 : 84.1;
          return {
            col1: f.code,
            col2: f.name,
            col3: f.subjects.join(', '),
            col4: String(f.sessionsConducted),
            col5: String(Math.round(f.sessionsConducted * 0.9)),
            col6: String(Math.round(f.sessionsConducted * 0.1)),
            pct,
            status: f.activeToday ? 'Active' : 'On Leave',
          };
        });
    }

    if (reportType === 'monthly') {
      const months = [
        { label: 'Jul 2026', total: 240, pct: 83.2 },
        { label: 'Aug 2026', total: 268, pct: 86.1 },
        { label: 'Sep 2026', total: 252, pct: 84.4 },
        { label: 'Oct 2026', total: 276, pct: 89.0 },
        { label: 'Nov 2026', total: 260, pct: 87.3 },
        { label: 'Dec 2026', total: 214, pct: 88.4 },
      ];
      return months.map((m) => {
        const present = Math.round((m.pct / 100) * m.total * 52);
        const totalCap = m.total * 52;
        return {
          col1: m.label,
          col2: deptFilter === 'All' ? 'All Departments' : deptFilter,
          col3: state.config.activeSemester,
          col4: String(m.total),
          col5: String(present),
          col6: String(totalCap - present),
          pct: m.pct,
          status: m.pct >= threshold ? 'On Target' : 'Below Target',
        };
      });
    }

    // daily
    return filteredSessions.map((s) => {
      const pct = s.totalCount > 0 ? (s.presentCount / s.totalCount) * 100 : 0;
      return {
        col1: s.subjectCode,
        col2: `${s.subjectName} • ${s.lectureLabel}`,
        col3: s.classLabel,
        col4: s.date,
        col5: String(s.presentCount),
        col6: String(Math.max(0, s.totalCount - s.presentCount)),
        pct,
        status: s.status,
      };
    });
  }, [reportType, state.subjects, state.sessions, state.classes, state.departments, state.faculty, state.config.activeSemester, deptFilter, semFilter, subjectFilter, filteredStudents, filteredSessions, threshold]);

  const headers = useMemo(() => {
    if (reportType === 'student' || reportType === 'low') {
      return ['Roll No', 'Student Name', 'Class / Div', 'Total Lectures', 'Attended', 'Absent', 'Attendance %', 'Status'];
    }
    if (reportType === 'class') {
      return ['Class / Division', 'Dept & Sem', 'Counselor', 'Strength', 'Avg Present', 'Avg Absent', 'Attendance %', 'Status'];
    }
    if (reportType === 'faculty') {
      return ['Faculty ID', 'Faculty Name', 'Subjects', 'Sessions', 'On Time', 'Delayed', 'Avg Attendance %', 'Status'];
    }
    if (reportType === 'monthly') {
      return ['Month', 'Scope', 'Semester', 'Sessions', 'Total Present', 'Total Absent', 'Attendance %', 'Status'];
    }
    if (reportType === 'daily') {
      return ['Code', 'Session', 'Class', 'Date', 'Present', 'Absent', 'Attendance %', 'Status'];
    }
    return ['Code', 'Subject / Course', 'Faculty', 'Sessions', 'Avg Present', 'Avg Absent', 'Attendance %', 'Status'];
  }, [reportType]);

  const avgPct = rows.length > 0 ? (rows.reduce((sum, r) => sum + r.pct, 0) / rows.length).toFixed(1) : '0.0';
  const aboveCount = rows.filter((r) => r.pct >= threshold).length;
  const belowCount = rows.filter((r) => r.pct < threshold).length;

  const reportTitleMap: Record<ReportType, string> = {
    subject: 'Subject-wise Attendance Report',
    daily: 'Daily Session Attendance Report',
    student: 'Student-wise Attendance Report',
    class: 'Class / Division Attendance Report',
    faculty: 'Faculty-wise Attendance Report',
    lecture: 'Lecture-wise Attendance Report',
    lab: 'Lab-wise Attendance Report',
    monthly: 'Monthly Attendance Summary Report',
    low: 'Low Attendance Defaulter Report',
  };

  const handleExportExcel = () => {
    downloadExcelXlsx(
      `amg-${reportType}-report`,
      reportTitleMap[reportType].slice(0, 31),
      reportTitleMap[reportType],
      headers,
      rows.map((r) => [r.col1, r.col2, r.col3, r.col4, r.col5, r.col6, `${r.pct.toFixed(1)}%`, r.status]),
      [
        `Department: ${deptFilter}`,
        `Semester: ${semFilter}`,
        `Date Range: ${fromDate} to ${toDate}`,
        `Average Attendance: ${avgPct}%`,
      ],
    );
    pushToast(`Exported ${reportTitleMap[reportType]} as Excel (.xlsx).`, 'success');
  };

  const handleExportPdf = () => {
    downloadPdfReport(
      `amg-${reportType}-report`,
      reportTitleMap[reportType],
      headers,
      rows.map((r) => [r.col1, r.col2, r.col3, r.col4, r.col5, r.col6, `${r.pct.toFixed(1)}%`, r.status]),
      [
        `Dept: ${deptFilter}`,
        `Sem: ${semFilter}`,
        `Range: ${fromDate} to ${toDate}`,
      ],
      [
        { label: 'Records', value: String(rows.length) },
        { label: 'Average %', value: `${avgPct}%` },
        { label: `Above ${threshold}%`, value: String(aboveCount) },
        { label: `Below ${threshold}%`, value: String(belowCount) },
      ],
    );
    pushToast(`Exported ${reportTitleMap[reportType]} as PDF.`, 'success');
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[24px] font-bold leading-tight text-on-surface">
            Attendance Reports &amp; Analytics
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-0.5">
            Generate subject, daily, student, class, faculty, monthly, and low-attendance reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold text-on-surface hover:bg-surface-subtle transition-colors"
          >
            <FileSpreadsheet className="w-4 h-4 text-success" aria-hidden="true" />
            <span>Export to Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold text-on-surface hover:bg-surface-subtle transition-colors"
          >
            <FileText className="w-4 h-4 text-danger" aria-hidden="true" />
            <span>Export to PDF</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover transition-colors"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <section className="bg-surface border border-border rounded-md p-4 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 print:hidden">
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-on-surface-muted">Report Type</span>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value as ReportType)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px] text-on-surface focus:border-secondary focus:outline-none"
          >
            <option value="subject">Subject-wise</option>
            <option value="daily">Daily</option>
            <option value="student">Student-wise</option>
            <option value="class">Class-wise</option>
            <option value="faculty">Faculty-wise</option>
            <option value="lecture">Lecture-wise</option>
            <option value="lab">Lab-wise</option>
            <option value="monthly">Monthly</option>
            <option value="low">Low Attendance Students</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-on-surface-muted">Department</span>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px] text-on-surface focus:border-secondary focus:outline-none"
          >
            <option value="All">All Departments</option>
            {state.departments.map((d) => (
              <option key={d.id} value={d.code}>
                {d.code}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-on-surface-muted">Semester</span>
          <select
            value={semFilter}
            onChange={(e) => setSemFilter(e.target.value)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px] text-on-surface focus:border-secondary focus:outline-none"
          >
            <option value="All">All Semesters</option>
            <option value="Sem IV">Sem IV</option>
            <option value="Sem VI">Sem VI</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-on-surface-muted">Subject</span>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px] text-on-surface focus:border-secondary focus:outline-none"
          >
            <option value="All">All Subjects</option>
            {state.subjects.map((sub) => (
              <option key={sub.id} value={sub.code}>
                {sub.code}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-on-surface-muted">From Date</span>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px] font-mono text-on-surface"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-semibold text-on-surface-muted">To Date</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px] font-mono text-on-surface"
          />
        </label>
      </section>

      {/* Summary KPIs */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
          <p className="text-[12px] font-semibold text-on-surface-muted">Records Shown</p>
          <p className="font-headline text-[24px] font-bold text-on-surface mt-1 tabular-nums">{rows.length}</p>
        </div>
        <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
          <p className="text-[12px] font-semibold text-on-surface-muted">Average Attendance</p>
          <p className="font-headline text-[24px] font-bold text-secondary mt-1 tabular-nums">{avgPct}%</p>
        </div>
        <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
          <p className="text-[12px] font-semibold text-on-surface-muted">Above {threshold}%</p>
          <p className="font-headline text-[24px] font-bold text-success mt-1 tabular-nums">{aboveCount}</p>
        </div>
        <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
          <p className="text-[12px] font-semibold text-on-surface-muted">Below {threshold}% (At Risk)</p>
          <p className="font-headline text-[24px] font-bold text-danger mt-1 tabular-nums">{belowCount}</p>
        </div>
      </section>

      {/* Report Data Table */}
      <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-subtle border-b border-border text-[12px] font-semibold text-on-surface-muted">
                {headers.map((h) => (
                  <th key={h} className="px-4 py-3 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-[13px]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={headers.length} className="px-4 py-10 text-center text-on-surface-muted">
                    No records match the selected filters.
                  </td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr
                    key={`${r.col1}-${i}`}
                    className={`hover:bg-background ${r.pct < threshold ? 'bg-danger-container/20' : ''}`}
                  >
                    <td className="px-4 py-3 font-mono text-[12px] font-semibold text-on-surface whitespace-nowrap">
                      {r.col1}
                    </td>
                    <td className="px-4 py-3 font-medium text-on-surface whitespace-nowrap">{r.col2}</td>
                    <td className="px-4 py-3 text-on-surface-muted whitespace-nowrap">{r.col3}</td>
                    <td className="px-4 py-3 font-mono text-[12px] text-on-surface tabular-nums whitespace-nowrap">
                      {r.col4}
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px] text-on-success-container font-semibold tabular-nums whitespace-nowrap">
                      {r.col5}
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px] text-on-danger-container font-semibold tabular-nums whitespace-nowrap">
                      {r.col6}
                    </td>
                    <td
                      className={`px-4 py-3 font-mono text-[12px] font-semibold tabular-nums whitespace-nowrap ${
                        r.pct >= threshold ? 'text-on-success-container' : 'text-on-danger-container'
                      }`}
                    >
                      {r.pct.toFixed(1)}%
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge
                        tone={
                          r.pct >= threshold
                            ? 'success'
                            : r.pct >= 70
                              ? 'warning'
                              : 'danger'
                        }
                      >
                        {r.status}
                      </StatusBadge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
