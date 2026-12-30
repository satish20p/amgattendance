import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Users,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import {
  downloadExcelWorkbook,
  downloadPdfReport,
} from '../../utils/exportCsv';
import { StatusBadge } from '../shared/UiPrimitives';
import type { YearLevel } from '../../types';

function inferYear(classLabel: string, explicit?: YearLevel): YearLevel {
  if (explicit) return explicit;
  const u = classLabel.toUpperCase();
  if (u.includes('BTECH') || u.includes('B.TECH') || u.startsWith('BE')) return 'BTech';
  if (u.includes('TY')) return 'TY';
  if (u.includes('FY')) return 'FY';
  return 'SY';
}

export const HodDynamicReports: React.FC<{
  department?: string;
  initialView?: 'student' | 'faculty';
}> = ({ department = 'CSE', initialView = 'student' }) => {
  const { state, pushToast } = useCampus();
  const threshold = state.config.minAttendancePct;

  const [view, setView] = useState<'student' | 'faculty'>(initialView);

  // Student dynamic report filters
  const [yearFilter, setYearFilter] = useState<'All' | YearLevel>('All');
  const [classFilter, setClassFilter] = useState('All');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [facultyFilter, setFacultyFilter] = useState('All');
  const [studentFilter, setStudentFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Eligible' | 'Defaulter'>('All');

  // Faculty-wise report filters & selected drilldown
  const [facSearch, setFacSearch] = useState('');
  const [facSubjectFilter, setFacSubjectFilter] = useState('All');
  const [facClassFilter, setFacClassFilter] = useState('All');
  const [selectedFacultyName, setSelectedFacultyName] = useState<string | null>(null);

  const deptStudents = useMemo(
    () => state.students.filter((s) => s.department === department),
    [state.students, department],
  );
  const deptSubjects = useMemo(
    () => state.subjects.filter((s) => s.department === department),
    [state.subjects, department],
  );
  const deptClasses = useMemo(
    () => state.classes.filter((c) => c.department === department),
    [state.classes, department],
  );
  const deptFaculty = useMemo(
    () => state.faculty.filter((f) => f.department === department || f.department === 'ASH'),
    [state.faculty, department],
  );
  const deptSessions = useMemo(
    () => state.sessions.filter((s) => s.department === department),
    [state.sessions, department],
  );

  // Sessions matching dynamic Subject / Faculty / Class / Year filters
  const matchingSessions = useMemo(() => {
    return deptSessions.filter((ses) => {
      if (subjectFilter !== 'All' && ses.subjectCode !== subjectFilter) return false;
      if (facultyFilter !== 'All' && ses.facultyName !== facultyFilter) return false;
      if (classFilter !== 'All' && ses.classLabel !== classFilter) return false;
      if (yearFilter !== 'All' && inferYear(ses.classLabel) !== yearFilter) return false;
      return true;
    });
  }, [deptSessions, subjectFilter, facultyFilter, classFilter, yearFilter]);

  const usingSessionSlice = subjectFilter !== 'All' || facultyFilter !== 'All';

  // Dynamic student attendance rows
  const studentRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return deptStudents
      .filter((st) => {
        const stYear = inferYear(st.classLabel, st.yearLevel);
        const stFullClass = `${st.classLabel} • ${st.division}`;
        if (yearFilter !== 'All' && stYear !== yearFilter) return false;
        if (classFilter !== 'All' && stFullClass !== classFilter && !classFilter.startsWith(st.classLabel)) return false;
        if (studentFilter !== 'All' && st.rollNo !== studentFilter) return false;
        if (
          q &&
          !st.rollNo.toLowerCase().includes(q) &&
          !st.name.toLowerCase().includes(q) &&
          !st.classLabel.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .map((st) => {
        let attended = st.attended;
        let total = st.total;
        let presentMarks = 0;
        let absentMarks = 0;
        let lateMarks = 0;

        if (usingSessionSlice) {
          attended = 0;
          total = 0;
          matchingSessions.forEach((ses) => {
            const mark = ses.marks[st.rollNo];
            if (mark) {
              total += 1;
              if (mark === 'Present') {
                attended += 1;
                presentMarks += 1;
              } else if (mark === 'Late') {
                attended += 1;
                lateMarks += 1;
              } else {
                absentMarks += 1;
              }
            }
          });
        }

        const pct = total > 0 ? (attended / total) * 100 : 0;
        const eligible = total === 0 ? true : pct >= threshold;
        return {
          student: st,
          year: inferYear(st.classLabel, st.yearLevel),
          attended,
          total,
          absent: Math.max(0, total - attended),
          presentMarks,
          lateMarks,
          absentMarks,
          pct,
          eligible,
          hasData: total > 0,
        };
      })
      .filter((row) => {
        if (statusFilter === 'Eligible' && !row.eligible) return false;
        if (statusFilter === 'Defaulter' && row.eligible) return false;
        return true;
      });
  }, [
    deptStudents,
    yearFilter,
    classFilter,
    studentFilter,
    searchQuery,
    usingSessionSlice,
    matchingSessions,
    threshold,
    statusFilter,
  ]);

  const studentStats = useMemo(() => {
    const withData = studentRows.filter((r) => r.hasData);
    const avg = withData.length > 0 ? withData.reduce((s, r) => s + r.pct, 0) / withData.length : 0;
    const eligible = withData.filter((r) => r.pct >= threshold).length;
    const defaulters = withData.filter((r) => r.pct < threshold).length;
    return {
      count: studentRows.length,
      avgPct: avg.toFixed(1),
      eligible,
      defaulters,
    };
  }, [studentRows, threshold]);

  // Faculty-wise aggregated reports
  const facultyReports = useMemo(() => {
    const q = facSearch.trim().toLowerCase();
    return deptFaculty
      .filter((f) => {
        if (q && !f.name.toLowerCase().includes(q) && !f.code.toLowerCase().includes(q)) return false;
        if (facSubjectFilter !== 'All' && !f.subjects.includes(facSubjectFilter)) return false;
        return true;
      })
      .map((fac) => {
        const facSessions = deptSessions.filter((s) => {
          if (s.facultyName !== fac.name) return false;
          if (facSubjectFilter !== 'All' && s.subjectCode !== facSubjectFilter) return false;
          if (facClassFilter !== 'All' && s.classLabel !== facClassFilter) return false;
          return true;
        });

        const lectures = facSessions.filter((s) => s.type === 'Lecture').length;
        const labs = facSessions.filter((s) => s.type === 'Lab').length;
        const totalPresent = facSessions.reduce((sum, s) => sum + s.presentCount, 0);
        const totalCapacity = facSessions.reduce((sum, s) => sum + s.totalCount, 0);
        const avgPct = totalCapacity > 0 ? (totalPresent / totalCapacity) * 100 : 0;
        const classesCovered = Array.from(new Set(facSessions.map((s) => s.classLabel)));
        const subjectsTaught = Array.from(
          new Set([...fac.subjects, ...facSessions.map((s) => s.subjectCode)]),
        );

        // Build per-student summary across this faculty's sessions
        const stuMap = new Map<string, { present: number; late: number; absent: number; total: number }>();
        facSessions.forEach((ses) => {
          Object.entries(ses.marks).forEach(([roll, mark]) => {
            const cur = stuMap.get(roll) ?? { present: 0, late: 0, absent: 0, total: 0 };
            cur.total += 1;
            if (mark === 'Present') cur.present += 1;
            else if (mark === 'Late') cur.late += 1;
            else cur.absent += 1;
            stuMap.set(roll, cur);
          });
        });

        return {
          faculty: fac,
          sessions: facSessions,
          lectures,
          labs,
          sessionCount: facSessions.length,
          totalPresent,
          totalAbsent: Math.max(0, totalCapacity - totalPresent),
          totalCapacity,
          avgPct,
          classesCovered,
          subjectsTaught,
          studentBreakdown: Array.from(stuMap.entries()).map(([roll, counts]) => {
            const st = state.students.find((item) => item.rollNo === roll);
            const pct = counts.total > 0 ? ((counts.present + counts.late) / counts.total) * 100 : 0;
            return {
              rollNo: roll,
              name: st?.name ?? roll,
              classLabel: st ? `${st.classLabel} • ${st.division}` : '-',
              ...counts,
              pct,
            };
          }),
        };
      });
  }, [deptFaculty, deptSessions, facSearch, facSubjectFilter, facClassFilter, state.students]);

  const activeFacultyReport = facultyReports.find((r) => r.faculty.name === selectedFacultyName) ?? null;

  // Exports — Student Dynamic Report
  const handleExportStudentReportExcel = () => {
    const scopeLine = `Year: ${yearFilter} | Class: ${classFilter} | Subject: ${subjectFilter} | Faculty: ${facultyFilter} | Student: ${studentFilter}`;
    downloadExcelWorkbook(`amg-${department.toLowerCase()}-dynamic-student-attendance`, [
      {
        sheetName: 'Student Summary',
        title: `${department} Dynamic Student Attendance Report`,
        headers: ['Roll No', 'Student Name', 'Year', 'Class', 'Division', 'Lab Batch', 'Attended', 'Absent', 'Total', 'Attendance %', 'Status'],
        rows: studentRows.map((r) => [
          r.student.rollNo,
          r.student.name,
          r.year,
          r.student.classLabel,
          r.student.division,
          r.student.labBatch ?? '-',
          r.attended,
          r.absent,
          r.total,
          r.hasData ? `${r.pct.toFixed(1)}%` : 'N/A',
          !r.hasData ? 'No Session' : r.eligible ? 'Eligible' : 'Defaulter',
        ]),
        metadataLines: [scopeLine, `Avg Attendance: ${studentStats.avgPct}%`],
      },
      {
        sheetName: 'Matching Sessions',
        title: 'Matching Lecture & Lab Sessions',
        headers: ['Date', 'Time', 'Subject Code', 'Subject', 'Lecture/Lab', 'Class', 'Faculty', 'Method', 'Present', 'Total', 'Status'],
        rows: matchingSessions.map((s) => [
          s.date,
          s.timeSlot,
          s.subjectCode,
          s.subjectName,
          s.lectureLabel,
          s.classLabel,
          s.facultyName,
          s.method,
          s.presentCount,
          s.totalCount,
          s.status,
        ]),
        metadataLines: [scopeLine],
      },
    ]);
    pushToast('Exported dynamic student attendance report as Excel (.xlsx).', 'success');
  };

  const handleExportStudentReportPdf = () => {
    downloadPdfReport(
      `amg-${department.toLowerCase()}-dynamic-student-attendance`,
      `${department} Dynamic Student Attendance Report`,
      ['Roll No', 'Student Name', 'Year / Class', 'Batch', 'Present', 'Total', 'Attendance %', 'Status'],
      studentRows.map((r) => [
        r.student.rollNo,
        r.student.name,
        `${r.year} • ${r.student.classLabel} ${r.student.division}`,
        r.student.labBatch ?? '-',
        r.attended,
        r.total,
        r.hasData ? `${r.pct.toFixed(1)}%` : 'N/A',
        !r.hasData ? 'No Data' : r.eligible ? 'Eligible' : 'Defaulter',
      ]),
      [
        `Year: ${yearFilter}`,
        `Class: ${classFilter}`,
        `Subject: ${subjectFilter}`,
        `Faculty: ${facultyFilter}`,
      ],
      [
        { label: 'Students', value: String(studentStats.count) },
        { label: 'Avg Attendance', value: `${studentStats.avgPct}%` },
        { label: 'Eligible', value: String(studentStats.eligible) },
        { label: 'Defaulters', value: String(studentStats.defaulters) },
      ],
      matchingSessions.length > 0
        ? [
            {
              heading: 'Matching Sessions Breakdown',
              headers: ['Date', 'Subject', 'Class', 'Faculty', 'Present / Total', 'Status'],
              rows: matchingSessions.map((s) => [
                s.date,
                `${s.subjectCode} • ${s.lectureLabel}`,
                s.classLabel,
                s.facultyName,
                `${s.presentCount}/${s.totalCount}`,
                s.status,
              ]),
            },
          ]
        : [],
    );
    pushToast('Exported dynamic student attendance report as PDF.', 'success');
  };

  // Exports — All Faculty Report
  const handleExportAllFacultyExcel = () => {
    downloadExcelWorkbook(`amg-${department.toLowerCase()}-faculty-wise-report`, [
      {
        sheetName: 'Faculty Summary',
        title: `${department} Faculty-Wise Attendance Report`,
        headers: ['Faculty ID', 'Faculty Name', 'Designation', 'Subjects', 'Classes Covered', 'Lectures', 'Labs', 'Total Sessions', 'Total Present', 'Total Absent', 'Avg %'],
        rows: facultyReports.map((r) => [
          r.faculty.code,
          r.faculty.name,
          r.faculty.designation,
          r.subjectsTaught.join(', '),
          r.classesCovered.join(', ') || '-',
          r.lectures,
          r.labs,
          r.sessionCount,
          r.totalPresent,
          r.totalAbsent,
          r.totalCapacity > 0 ? `${r.avgPct.toFixed(1)}%` : 'N/A',
        ]),
        metadataLines: [`Department: ${department}`, `Subject Filter: ${facSubjectFilter}`, `Class Filter: ${facClassFilter}`],
      },
      {
        sheetName: 'All Faculty Sessions',
        title: 'Faculty Session-Level Log',
        headers: ['Faculty', 'Date', 'Time', 'Subject', 'Type', 'Class', 'Present', 'Total', '%', 'Method', 'Status'],
        rows: facultyReports.flatMap((r) =>
          r.sessions.map((s) => [
            r.faculty.name,
            s.date,
            s.timeSlot,
            `${s.subjectCode} • ${s.lectureLabel}`,
            s.type,
            s.classLabel,
            s.presentCount,
            s.totalCount,
            s.totalCount > 0 ? `${((s.presentCount / s.totalCount) * 100).toFixed(1)}%` : '0.0%',
            s.method,
            s.status,
          ]),
        ),
      },
    ]);
    pushToast('Exported faculty-wise attendance report as Excel (.xlsx).', 'success');
  };

  const handleExportAllFacultyPdf = () => {
    const totalSessions = facultyReports.reduce((s, r) => s + r.sessionCount, 0);
    const activeWithData = facultyReports.filter((r) => r.totalCapacity > 0);
    const overallAvg =
      activeWithData.length > 0
        ? (activeWithData.reduce((s, r) => s + r.avgPct, 0) / activeWithData.length).toFixed(1)
        : '0.0';
    downloadPdfReport(
      `amg-${department.toLowerCase()}-faculty-wise-report`,
      `${department} Faculty-Wise Attendance Report`,
      ['Faculty ID', 'Faculty Name', 'Subjects', 'Lec / Lab', 'Sessions', 'Present / Total', 'Avg %'],
      facultyReports.map((r) => [
        r.faculty.code,
        r.faculty.name,
        r.subjectsTaught.join(', '),
        `${r.lectures} / ${r.labs}`,
        r.sessionCount,
        `${r.totalPresent} / ${r.totalCapacity}`,
        r.totalCapacity > 0 ? `${r.avgPct.toFixed(1)}%` : 'N/A',
      ]),
      [`Department: ${department}`, `Subject Filter: ${facSubjectFilter}`, `Class Filter: ${facClassFilter}`],
      [
        { label: 'Faculty Members', value: String(facultyReports.length) },
        { label: 'Sessions Logged', value: String(totalSessions) },
        { label: 'Avg Attendance', value: `${overallAvg}%` },
        { label: 'Active Today', value: String(facultyReports.filter((r) => r.faculty.activeToday).length) },
      ],
    );
    pushToast('Exported faculty-wise attendance report as PDF.', 'success');
  };

  // Exports — Single Selected Faculty Report
  const handleExportSingleFacultyExcel = (rep: NonNullable<typeof activeFacultyReport>) => {
    downloadExcelWorkbook(`amg-faculty-${rep.faculty.code.toLowerCase()}-report`, [
      {
        sheetName: 'Sessions',
        title: `Faculty Report — ${rep.faculty.name} (${rep.faculty.code})`,
        headers: ['Date', 'Time', 'Subject Code', 'Subject', 'Session', 'Type', 'Class', 'Room', 'Method', 'Present', 'Total', '%', 'Status'],
        rows: rep.sessions.map((s) => [
          s.date,
          s.timeSlot,
          s.subjectCode,
          s.subjectName,
          s.lectureLabel,
          s.type,
          s.classLabel,
          s.room,
          s.method,
          s.presentCount,
          s.totalCount,
          s.totalCount > 0 ? `${((s.presentCount / s.totalCount) * 100).toFixed(1)}%` : '0.0%',
          s.status,
        ]),
        metadataLines: [`Faculty: ${rep.faculty.name}`, `Subjects: ${rep.subjectsTaught.join(', ')}`, `Avg: ${rep.avgPct.toFixed(1)}%`],
      },
      {
        sheetName: 'Student Breakdown',
        title: `Student-wise Attendance under ${rep.faculty.name}`,
        headers: ['Roll No', 'Student Name', 'Class / Division', 'Present', 'Late', 'Absent', 'Total Marked', 'Attendance %'],
        rows: rep.studentBreakdown.map((st) => [
          st.rollNo,
          st.name,
          st.classLabel,
          st.present,
          st.late,
          st.absent,
          st.total,
          `${st.pct.toFixed(1)}%`,
        ]),
      },
    ]);
    pushToast(`Exported report for ${rep.faculty.name} as Excel (.xlsx).`, 'success');
  };

  const handleExportSingleFacultyPdf = (rep: NonNullable<typeof activeFacultyReport>) => {
    downloadPdfReport(
      `amg-faculty-${rep.faculty.code.toLowerCase()}-report`,
      `Faculty Attendance Report — ${rep.faculty.name}`,
      ['Date', 'Subject', 'Type', 'Class', 'Method', 'Present / Total', '%', 'Status'],
      rep.sessions.map((s) => [
        s.date,
        `${s.subjectCode} • ${s.lectureLabel}`,
        s.type,
        s.classLabel,
        s.method,
        `${s.presentCount}/${s.totalCount}`,
        s.totalCount > 0 ? `${((s.presentCount / s.totalCount) * 100).toFixed(1)}%` : '0.0%',
        s.status,
      ]),
      [`Faculty ID: ${rep.faculty.code}`, `Subjects: ${rep.subjectsTaught.join(', ')}`],
      [
        { label: 'Sessions', value: String(rep.sessionCount) },
        { label: 'Lectures', value: String(rep.lectures) },
        { label: 'Labs', value: String(rep.labs) },
        { label: 'Avg Attendance', value: rep.totalCapacity > 0 ? `${rep.avgPct.toFixed(1)}%` : 'N/A' },
      ],
      rep.studentBreakdown.length > 0
        ? [
            {
              heading: 'Student Attendance Breakdown',
              headers: ['Roll No', 'Student Name', 'Class', 'Present', 'Late', 'Absent', '%'],
              rows: rep.studentBreakdown.map((st) => [
                st.rollNo,
                st.name,
                st.classLabel,
                st.present,
                st.late,
                st.absent,
                `${st.pct.toFixed(1)}%`,
              ]),
            },
          ]
        : [],
    );
    pushToast(`Exported report for ${rep.faculty.name} as PDF.`, 'success');
  };

  return (
    <div className="flex flex-col gap-5 max-w-7xl mx-auto">
      {/* Header & Mode Switch */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[24px] font-bold text-on-surface">
            {view === 'student' ? 'Dynamic Student Attendance Reports' : 'Faculty-Wise Attendance Reports'}
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-0.5">
            {view === 'student'
              ? 'Check attendance dynamically by Year, Class, Subject, Faculty, and individual Student — export in Excel & PDF.'
              : 'Monitor faculty-wise session totals, lectures/labs, student attendance percentages, and download individual or department reports.'}
          </p>
        </div>

        <div className="inline-flex rounded-md border border-border-strong overflow-hidden bg-surface self-start">
          <button
            type="button"
            onClick={() => setView('student')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-[13px] font-semibold transition-colors ${
              view === 'student' ? 'bg-secondary text-on-secondary' : 'text-on-surface hover:bg-surface-subtle'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Student Report</span>
          </button>
          <button
            type="button"
            onClick={() => setView('faculty')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-[13px] font-semibold transition-colors ${
              view === 'faculty' ? 'bg-secondary text-on-secondary' : 'text-on-surface hover:bg-surface-subtle'
            }`}
          >
            <BadgeCheck className="w-4 h-4" />
            <span>Faculty-Wise Report</span>
          </button>
        </div>
      </div>

      {/* ================== STUDENT DYNAMIC REPORT VIEW ================== */}
      {view === 'student' ? (
        <>
          <section className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-on-surface-muted">Year</span>
                <select
                  value={yearFilter}
                  onChange={(e) => setYearFilter(e.target.value as 'All' | YearLevel)}
                  className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
                >
                  <option value="All">All (FY–BTech)</option>
                  <option value="FY">FY</option>
                  <option value="SY">SY</option>
                  <option value="TY">TY</option>
                  <option value="BTech">BTech</option>
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-on-surface-muted">Class / Division</span>
                <select
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
                >
                  <option value="All">All Classes</option>
                  {deptClasses.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-on-surface-muted">Subject</span>
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
                >
                  <option value="All">All Subjects (Overall)</option>
                  {deptSubjects.map((sub) => (
                    <option key={sub.id} value={sub.code}>
                      {sub.code} — {sub.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-on-surface-muted">Faculty</span>
                <select
                  value={facultyFilter}
                  onChange={(e) => setFacultyFilter(e.target.value)}
                  className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
                >
                  <option value="All">All Faculty</option>
                  {deptFaculty.map((f) => (
                    <option key={f.id} value={f.name}>{f.name}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-on-surface-muted">Student</span>
                <select
                  value={studentFilter}
                  onChange={(e) => setStudentFilter(e.target.value)}
                  className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
                >
                  <option value="All">All Students</option>
                  {deptStudents.map((st) => (
                    <option key={st.id} value={st.rollNo}>
                      {st.rollNo} — {st.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-on-surface-muted">Status</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'All' | 'Eligible' | 'Defaulter')}
                  className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
                >
                  <option value="All">All Status</option>
                  <option value="Eligible">Eligible (&ge;{threshold}%)</option>
                  <option value="Defaulter">Defaulter (&lt;{threshold}%)</option>
                </select>
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Quick search roll no or student name..."
                  className="px-3 py-1.5 rounded border border-border-strong bg-surface text-[13px] w-full max-w-xs"
                />
                {usingSessionSlice && (
                  <span className="text-[12px] font-medium text-secondary">
                    Showing live marks from {matchingSessions.length} matching session{matchingSessions.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportStudentReportExcel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
                >
                  <FileSpreadsheet className="w-4 h-4 text-success" />
                  <span>Download Excel</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportStudentReportPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-secondary text-on-secondary text-[12px] font-semibold hover:bg-secondary-hover"
                >
                  <FileText className="w-4 h-4" />
                  <span>Download PDF</span>
                </button>
              </div>
            </div>
          </section>

          {/* KPI Strip */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
              <span className="text-[12px] font-semibold text-on-surface-muted">Students Matched</span>
              <p className="font-headline text-[24px] font-bold text-on-surface tabular-nums mt-1">{studentStats.count}</p>
            </div>
            <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
              <span className="text-[12px] font-semibold text-on-surface-muted">Average Attendance</span>
              <p className="font-headline text-[24px] font-bold text-secondary tabular-nums mt-1">{studentStats.avgPct}%</p>
            </div>
            <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
              <span className="text-[12px] font-semibold text-on-surface-muted">Eligible (&ge;{threshold}%)</span>
              <p className="font-headline text-[24px] font-bold text-success tabular-nums mt-1">{studentStats.eligible}</p>
            </div>
            <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
              <span className="text-[12px] font-semibold text-on-surface-muted">Defaulters (&lt;{threshold}%)</span>
              <p className="font-headline text-[24px] font-bold text-danger tabular-nums mt-1">{studentStats.defaulters}</p>
            </div>
          </section>

          {/* Student Report Table */}
          <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-surface-subtle border-b border-border text-[12px] font-semibold text-on-surface-muted">
                    <th className="px-4 py-3">Roll No</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Year / Class / Div</th>
                    <th className="px-4 py-3">Lab Batch</th>
                    <th className="px-4 py-3">Present</th>
                    <th className="px-4 py-3">Absent</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Attendance %</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {studentRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-on-surface-muted">
                        No students match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    studentRows.map((row) => (
                      <tr
                        key={row.student.id}
                        className={`hover:bg-background ${row.hasData && !row.eligible ? 'bg-danger-container/20' : ''}`}
                      >
                        <td className="px-4 py-3 font-mono text-[12px] font-semibold whitespace-nowrap">{row.student.rollNo}</td>
                        <td className="px-4 py-3 font-medium text-on-surface">{row.student.name}</td>
                        <td className="px-4 py-3 text-on-surface-muted whitespace-nowrap">
                          {row.year} • {row.student.classLabel} • {row.student.division}
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px] whitespace-nowrap">{row.student.labBatch ?? '—'}</td>
                        <td className="px-4 py-3 font-mono text-[12px] font-semibold text-on-success-container tabular-nums">
                          {row.attended}
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px] font-semibold text-on-danger-container tabular-nums">
                          {row.absent}
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px] tabular-nums">{row.total}</td>
                        <td className="px-4 py-3 font-mono font-semibold tabular-nums">
                          {row.hasData ? `${row.pct.toFixed(1)}%` : '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusBadge
                            tone={!row.hasData ? 'neutral' : row.eligible ? 'success' : 'danger'}
                          >
                            {!row.hasData ? 'No Session' : row.eligible ? 'Eligible' : 'Defaulter'}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Matching Sessions Breakdown */}
          {matchingSessions.length > 0 && (
            <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-border bg-surface-subtle flex items-center justify-between">
                <h2 className="font-title text-[14px] font-semibold text-on-surface">
                  Matching Attendance Sessions ({matchingSessions.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead>
                    <tr className="border-b border-border text-on-surface-muted font-semibold">
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5">Subject</th>
                      <th className="px-4 py-2.5">Class</th>
                      <th className="px-4 py-2.5">Faculty</th>
                      <th className="px-4 py-2.5">Present / Total</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {matchingSessions.map((ses) => (
                      <tr key={ses.id} className="hover:bg-background">
                        <td className="px-4 py-2.5 font-mono whitespace-nowrap">{ses.date} • {ses.timeSlot}</td>
                        <td className="px-4 py-2.5 font-medium">
                          {ses.subjectCode} • {ses.lectureLabel}
                        </td>
                        <td className="px-4 py-2.5 text-on-surface-muted">{ses.classLabel}</td>
                        <td className="px-4 py-2.5">{ses.facultyName}</td>
                        <td className="px-4 py-2.5 font-mono tabular-nums">
                          {ses.presentCount} / {ses.totalCount}
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge tone={ses.status === 'Completed' ? 'success' : 'secondary'}>
                            {ses.status}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      ) : (
        /* ================== FACULTY-WISE REPORT VIEW ================== */
        <>
          <section className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="search"
                value={facSearch}
                onChange={(e) => setFacSearch(e.target.value)}
                placeholder="Search faculty name or ID..."
                className="px-3 py-2 rounded border border-border-strong bg-surface text-[13px] w-full sm:w-56"
              />
              <select
                aria-label="Filter faculty by subject"
                value={facSubjectFilter}
                onChange={(e) => setFacSubjectFilter(e.target.value)}
                className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
              >
                <option value="All">All Subjects</option>
                {deptSubjects.map((sub) => (
                  <option key={sub.id} value={sub.code}>{sub.code} — {sub.name}</option>
                ))}
              </select>
              <select
                aria-label="Filter faculty by class"
                value={facClassFilter}
                onChange={(e) => setFacClassFilter(e.target.value)}
                className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
              >
                <option value="All">All Classes</option>
                {deptClasses.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportAllFacultyExcel}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
              >
                <FileSpreadsheet className="w-4 h-4 text-success" />
                <span>Download All (Excel)</span>
              </button>
              <button
                type="button"
                onClick={handleExportAllFacultyPdf}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-secondary text-on-secondary text-[12px] font-semibold hover:bg-secondary-hover"
              >
                <FileText className="w-4 h-4" />
                <span>Download All (PDF)</span>
              </button>
            </div>
          </section>

          <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-surface-subtle border-b border-border text-[12px] font-semibold text-on-surface-muted">
                    <th className="px-4 py-3">Faculty</th>
                    <th className="px-4 py-3">Subjects</th>
                    <th className="px-4 py-3">Classes</th>
                    <th className="px-4 py-3">Lectures / Labs</th>
                    <th className="px-4 py-3">Present / Total</th>
                    <th className="px-4 py-3">Avg Attendance</th>
                    <th className="px-4 py-3 text-right">Individual Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {facultyReports.map((rep) => {
                    const selected = selectedFacultyName === rep.faculty.name;
                    return (
                      <tr
                        key={rep.faculty.id}
                        className={`hover:bg-background ${selected ? 'bg-secondary/5' : ''}`}
                      >
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedFacultyName((prev) =>
                                prev === rep.faculty.name ? null : rep.faculty.name,
                              )
                            }
                            className="text-left group"
                          >
                            <p className="font-semibold text-on-surface group-hover:text-secondary flex items-center gap-1">
                              {rep.faculty.name}
                              <ChevronRight className="w-3.5 h-3.5 opacity-60" />
                            </p>
                            <p className="text-[11px] font-mono text-on-surface-muted">
                              {rep.faculty.code} • {rep.faculty.designation}
                            </p>
                          </button>
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px]">{rep.subjectsTaught.join(', ')}</td>
                        <td className="px-4 py-3 text-[12px] text-on-surface-muted">
                          {rep.classesCovered.join(', ') || 'No sessions yet'}
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px] tabular-nums whitespace-nowrap">
                          {rep.lectures} Lec / {rep.labs} Lab ({rep.sessionCount})
                        </td>
                        <td className="px-4 py-3 font-mono text-[12px] tabular-nums whitespace-nowrap">
                          {rep.totalPresent} / {rep.totalCapacity}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {rep.totalCapacity > 0 ? (
                            <StatusBadge tone={rep.avgPct >= threshold ? 'success' : 'warning'}>
                              {rep.avgPct.toFixed(1)}%
                            </StatusBadge>
                          ) : (
                            <StatusBadge tone="neutral">No Data</StatusBadge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleExportSingleFacultyExcel(rep)}
                              title={`Download ${rep.faculty.name} Excel report`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[11px] font-semibold hover:bg-surface-subtle"
                            >
                              <FileSpreadsheet className="w-3.5 h-3.5 text-success" /> Excel
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportSingleFacultyPdf(rep)}
                              title={`Download ${rep.faculty.name} PDF report`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[11px] font-semibold hover:bg-surface-subtle"
                            >
                              <FileText className="w-3.5 h-3.5 text-danger" /> PDF
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Drilldown for Selected Faculty */}
          {activeFacultyReport && (
            <section className="bg-surface border border-secondary/40 rounded-md shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 bg-secondary/10 border-b border-secondary/30 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">
                    {activeFacultyReport.faculty.name} — Detailed Attendance Report
                  </h2>
                  <p className="text-[12px] text-on-surface-muted">
                    {activeFacultyReport.sessionCount} sessions logged • Avg Attendance:{' '}
                    {activeFacultyReport.totalCapacity > 0
                      ? `${activeFacultyReport.avgPct.toFixed(1)}%`
                      : 'N/A'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleExportSingleFacultyExcel(activeFacultyReport)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-success" /> Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportSingleFacultyPdf(activeFacultyReport)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-secondary text-on-secondary text-[12px] font-semibold"
                  >
                    <FileText className="w-3.5 h-3.5" /> PDF
                  </button>
                  <button
                    type="button"
                    aria-label="Close faculty detail"
                    onClick={() => setSelectedFacultyName(null)}
                    className="p-1.5 rounded border border-border-strong bg-surface"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div>
                  <h3 className="text-[13px] font-semibold text-on-surface mb-2">
                    Sessions Conducted ({activeFacultyReport.sessions.length})
                  </h3>
                  <div className="border border-border rounded overflow-auto max-h-72">
                    <table className="w-full text-left border-collapse text-[12px]">
                      <thead className="bg-surface-subtle border-b border-border text-on-surface-muted">
                        <tr>
                          <th className="px-3 py-2">Date</th>
                          <th className="px-3 py-2">Subject</th>
                          <th className="px-3 py-2">Class</th>
                          <th className="px-3 py-2">Attendance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {activeFacultyReport.sessions.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-3 py-6 text-center text-on-surface-muted">
                              No sessions recorded yet for this faculty.
                            </td>
                          </tr>
                        ) : (
                          activeFacultyReport.sessions.map((s) => (
                            <tr key={s.id}>
                              <td className="px-3 py-2 font-mono whitespace-nowrap">{s.date}</td>
                              <td className="px-3 py-2">
                                {s.subjectCode} • {s.lectureLabel}
                              </td>
                              <td className="px-3 py-2 text-on-surface-muted">{s.classLabel}</td>
                              <td className="px-3 py-2 font-mono tabular-nums">
                                {s.presentCount}/{s.totalCount}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className="text-[13px] font-semibold text-on-surface mb-2">
                    Student-Wise Breakdown ({activeFacultyReport.studentBreakdown.length})
                  </h3>
                  <div className="border border-border rounded overflow-auto max-h-72">
                    <table className="w-full text-left border-collapse text-[12px]">
                      <thead className="bg-surface-subtle border-b border-border text-on-surface-muted">
                        <tr>
                          <th className="px-3 py-2">Roll No</th>
                          <th className="px-3 py-2">Student</th>
                          <th className="px-3 py-2">P / L / A</th>
                          <th className="px-3 py-2">%</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {activeFacultyReport.studentBreakdown.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="px-3 py-6 text-center text-on-surface-muted">
                              No individual student marks logged in these sessions yet.
                            </td>
                          </tr>
                        ) : (
                          activeFacultyReport.studentBreakdown.map((st) => (
                            <tr key={st.rollNo}>
                              <td className="px-3 py-2 font-mono font-semibold">{st.rollNo}</td>
                              <td className="px-3 py-2">{st.name}</td>
                              <td className="px-3 py-2 font-mono tabular-nums">
                                {st.present}/{st.late}/{st.absent}
                              </td>
                              <td className="px-3 py-2 font-mono font-semibold tabular-nums">
                                {st.pct.toFixed(1)}%
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
