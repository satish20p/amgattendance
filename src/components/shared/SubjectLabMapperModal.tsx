import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Search,
  Sparkles,
  Square,
  Users,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { downloadExcelXlsx, downloadPdfReport } from '../../utils/exportCsv';
import { Modal, StatusBadge } from './UiPrimitives';
import type { StudentRecord, Subject, YearLevel } from '../../types';

const YEAR_OPTIONS: YearLevel[] = ['FY', 'SY', 'TY', 'BTech'];

function inferYearFromSemester(sem: string): YearLevel {
  const s = sem.toUpperCase();
  if (s.includes('VII') || s.includes('VIII')) return 'BTech';
  if (s.includes('V') && !s.includes('IV')) return 'TY';
  if (s.includes('III') || s.includes('IV')) return 'SY';
  if (s.includes('II') || s.includes('I')) return 'FY';
  return 'SY';
}

export function matchStudentsByLabScope(
  students: StudentRecord[],
  scope: {
    department?: string;
    yearLevel?: YearLevel | 'All';
    classLabel?: string;
    division?: string;
    labBatches?: string[];
  },
): StudentRecord[] {
  const batchSet = new Set(
    (scope.labBatches ?? []).map((b) => b.trim().toUpperCase()).filter(Boolean),
  );
  return students
    .filter((s) => {
      if (
        scope.department &&
        scope.department !== 'All' &&
        s.department.toLowerCase() !== scope.department.toLowerCase()
      ) {
        return false;
      }
      if (scope.yearLevel && scope.yearLevel !== 'All' && s.yearLevel && s.yearLevel !== scope.yearLevel) {
        return false;
      }
      if (
        scope.classLabel &&
        scope.classLabel !== 'All' &&
        s.classLabel.trim().toLowerCase() !== scope.classLabel.trim().toLowerCase()
      ) {
        return false;
      }
      if (
        scope.division &&
        scope.division !== 'All' &&
        s.division.trim().toLowerCase() !== scope.division.trim().toLowerCase()
      ) {
        return false;
      }
      if (batchSet.size > 0) {
        const stuBatch = (s.labBatch ?? '').trim().toUpperCase();
        if (!stuBatch || !batchSet.has(stuBatch)) return false;
      }
      return true;
    })
    .sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
}

export function resolveSubjectLabStudents(
  subject: Subject,
  allStudents: StudentRecord[],
): { students: StudentRecord[]; isExplicit: boolean } {
  if (Array.isArray(subject.mappedStudentIds)) {
    const idSet = new Set(subject.mappedStudentIds);
    const explicit = allStudents
      .filter((s) => idSet.has(s.id))
      .sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
    return { students: explicit, isExplicit: true };
  }
  const matched = matchStudentsByLabScope(allStudents, {
    department: subject.department,
    yearLevel: subject.yearLevel ?? inferYearFromSemester(subject.semester),
    classLabel: subject.classLabel,
    division: subject.division,
    labBatches: subject.type === 'Lab' ? subject.labBatches : undefined,
  });
  return { students: matched, isExplicit: false };
}

interface SubjectLabMapperModalProps {
  open: boolean;
  onClose: () => void;
  subject: Subject | null;
}

export const SubjectLabMapperModal: React.FC<SubjectLabMapperModalProps> = ({
  open,
  onClose,
  subject,
}) => {
  const { state, updateSubject, pushToast } = useCampus();

  const isLab = subject?.type === 'Lab';

  const [dept, setDept] = useState('CSE');
  const [yearLevel, setYearLevel] = useState<YearLevel | 'All'>('SY');
  const [selectedClassId, setSelectedClassId] = useState('All');
  const [selectedBatches, setSelectedBatches] = useState<string[]>([]);
  const [facultyName, setFacultyName] = useState('');
  const [mappedIds, setMappedIds] = useState<string[]>([]);

  const [search, setSearch] = useState('');
  const [showMappedOnly, setShowMappedOnly] = useState(false);

  const availableClasses = useMemo(() => {
    return state.classes.filter((c) => {
      if (dept !== 'All' && c.department.toLowerCase() !== dept.toLowerCase()) return false;
      if (yearLevel !== 'All' && c.yearLevel && c.yearLevel !== yearLevel) return false;
      return true;
    });
  }, [state.classes, dept, yearLevel]);

  const activeClass = useMemo(
    () => state.classes.find((c) => c.id === selectedClassId) ?? null,
    [state.classes, selectedClassId],
  );

  const activeScope = useMemo(() => {
    const classPrefix = activeClass ? activeClass.name.split('•')[0].trim() : undefined;
    return {
      department: dept,
      yearLevel,
      classLabel: classPrefix,
      division: activeClass?.division,
    };
  }, [dept, yearLevel, activeClass]);

  const cohortStudents = useMemo(
    () =>
      matchStudentsByLabScope(state.students, {
        department: activeScope.department,
        yearLevel: activeScope.yearLevel,
        classLabel: activeScope.classLabel,
        division: activeScope.division,
      }),
    [state.students, activeScope],
  );

  const availableBatches = useMemo(() => {
    const set = new Set<string>();
    if (activeClass?.labBatches?.length) {
      activeClass.labBatches.forEach((b) => set.add(b.trim().toUpperCase()));
    } else {
      availableClasses.forEach((c) =>
        (c.labBatches ?? []).forEach((b) => set.add(b.trim().toUpperCase())),
      );
    }
    cohortStudents.forEach((s) => {
      if (s.labBatch?.trim()) set.add(s.labBatch.trim().toUpperCase());
    });
    return Array.from(set).sort();
  }, [activeClass, availableClasses, cohortStudents]);

  const scopedStudents = useMemo(
    () =>
      matchStudentsByLabScope(state.students, {
        ...activeScope,
        labBatches: isLab ? selectedBatches : undefined,
      }),
    [state.students, activeScope, selectedBatches, isLab],
  );

  useEffect(() => {
    if (!open || !subject) return;
    const initDept = subject.department || 'CSE';
    const initYear = subject.yearLevel ?? inferYearFromSemester(subject.semester);
    setDept(initDept);
    setYearLevel(initYear);
    setFacultyName(subject.facultyName);
    setSearch('');
    setShowMappedOnly(false);

    const matchedCls = state.classes.find(
      (c) =>
        c.department.toLowerCase() === initDept.toLowerCase() &&
        (!subject.yearLevel || c.yearLevel === subject.yearLevel) &&
        (!subject.classLabel ||
          c.name.split('•')[0].trim().toLowerCase() === subject.classLabel.trim().toLowerCase()) &&
        (!subject.division ||
          c.division.trim().toLowerCase() === subject.division.trim().toLowerCase()),
    );
    setSelectedClassId(matchedCls?.id ?? 'All');
    setSelectedBatches(
      subject.type === 'Lab'
        ? (subject.labBatches ?? []).map((b) => b.trim().toUpperCase()).filter(Boolean)
        : [],
    );

    const resolved = resolveSubjectLabStudents(subject, state.students);
    setMappedIds(resolved.students.map((s) => s.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, subject?.id]);

  useEffect(() => {
    if (!open || selectedClassId === 'All') return;
    const stillValid = availableClasses.some((c) => c.id === selectedClassId);
    if (!stillValid) setSelectedClassId('All');
  }, [open, availableClasses, selectedClassId]);

  const mappedSet = useMemo(() => new Set(mappedIds), [mappedIds]);

  const mappedStudents = useMemo(
    () =>
      state.students
        .filter((s) => mappedSet.has(s.id))
        .sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true })),
    [state.students, mappedSet],
  );

  const mappedBatchBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    mappedStudents.forEach((s) => {
      const key = (s.labBatch ?? 'Unassigned').trim().toUpperCase() || 'Unassigned';
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [mappedStudents]);

  const tableRows = useMemo(() => {
    const base = showMappedOnly ? mappedStudents : scopedStudents;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (s) =>
        s.rollNo.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.enrollmentNo ?? '').toLowerCase().includes(q) ||
        (s.labBatch ?? '').toLowerCase().includes(q) ||
        s.division.toLowerCase().includes(q),
    );
  }, [showMappedOnly, mappedStudents, scopedStudents, search]);

  if (!subject) return null;

  const toggleBatch = (code: string) => {
    setSelectedBatches((prev) =>
      prev.includes(code) ? prev.filter((b) => b !== code) : [...prev, code],
    );
  };

  const toggleStudent = (id: string) => {
    setMappedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleAutoLoadScoped = (mode: 'replace' | 'merge') => {
    const targetIds = scopedStudents.map((s) => s.id);
    if (targetIds.length === 0) {
      pushToast('No students match the selected filter.', 'warning');
      return;
    }
    if (mode === 'replace') {
      setMappedIds(targetIds);
      pushToast(`Mapped ${targetIds.length} students matching selected scope.`, 'info');
    } else {
      setMappedIds((prev) => Array.from(new Set([...prev, ...targetIds])));
      pushToast(`Added ${targetIds.length} matching students to roster.`, 'info');
    }
  };

  const handleSelectVisible = () => {
    setMappedIds((prev) => Array.from(new Set([...prev, ...tableRows.map((s) => s.id)])));
  };

  const handleClearVisible = () => {
    const visSet = new Set(tableRows.map((s) => s.id));
    setMappedIds((prev) => prev.filter((id) => !visSet.has(id)));
  };

  const handleSave = () => {
    const classPrefix = activeClass ? activeClass.name.split('•')[0].trim() : undefined;
    updateSubject(subject.id, {
      facultyName: facultyName.trim() || subject.facultyName,
      yearLevel: yearLevel === 'All' ? undefined : yearLevel,
      classLabel: classPrefix,
      division: activeClass?.division,
      labBatches: isLab && selectedBatches.length > 0 ? selectedBatches : undefined,
      mappedStudentIds: mappedIds,
    });
    onClose();
  };

  const scopeSummaryLabel = [
    yearLevel !== 'All' ? yearLevel : 'All Years',
    activeClass ? activeClass.name : `${dept} (All Divisions)`,
    isLab
      ? selectedBatches.length > 0
        ? `Batch: ${selectedBatches.join(', ')}`
        : 'All Batches'
      : 'Class Wise',
  ].join(' • ');

  const handleExportExcel = () => {
    downloadExcelXlsx(
      `amg-${subject.code.toLowerCase()}-mapped-students`,
      subject.code,
      `${subject.code} — ${subject.name} (${subject.type} Roster)`,
      [
        'Roll No',
        'Enrollment No',
        'Student Name',
        'Email',
        'Phone',
        'Year',
        'Class',
        'Division',
        'Lab Batch',
        'Attended',
        'Total',
        'Attendance %',
        'Status',
      ],
      mappedStudents.map((s) => {
        const pct = s.total > 0 ? (s.attended / s.total) * 100 : 100;
        return [
          s.rollNo,
          s.enrollmentNo ?? '-',
          s.name,
          s.email,
          s.phone ?? '-',
          s.yearLevel ?? '-',
          s.classLabel,
          s.division,
          s.labBatch ?? 'Unassigned',
          s.attended,
          s.total,
          `${pct.toFixed(1)}%`,
          s.status,
        ];
      }),
      [
        `Subject: ${subject.code} — ${subject.name} (${subject.type})`,
        `Assigned Faculty: ${facultyName}`,
        `Scope: ${scopeSummaryLabel}`,
        `Mapped Students: ${mappedStudents.length}`,
      ],
    );
    pushToast(`Exported mapped student details for ${subject.code} (.xlsx).`, 'success');
  };

  const handleExportPdf = () => {
    downloadPdfReport(
      `amg-${subject.code.toLowerCase()}-mapped-students`,
      `${subject.code} — ${subject.name} (${subject.type} Roster)`,
      ['Roll No', 'Student Name', 'Year', 'Class / Div', 'Batch', 'Email', 'Att %'],
      mappedStudents.map((s) => [
        s.rollNo,
        s.name,
        s.yearLevel ?? '-',
        `${s.classLabel} • ${s.division}`,
        s.labBatch ?? '-',
        s.email,
        `${s.total > 0 ? ((s.attended / s.total) * 100).toFixed(1) : '0.0'}%`,
      ]),
      [`Assigned Faculty: ${facultyName}`, `Scope: ${scopeSummaryLabel}`],
      [
        { label: 'Mapped', value: String(mappedStudents.length) },
        { label: 'Type', value: subject.type },
        { label: 'Semester', value: subject.semester },
        { label: 'Batches', value: isLab && selectedBatches.length > 0 ? selectedBatches.join(', ') : 'All' },
      ],
    );
    pushToast(`Exported mapped student details for ${subject.code} (PDF).`, 'success');
  };

  const visibleMappedCount = tableRows.filter((s) => mappedSet.has(s.id)).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-6xl"
      title={`Assign Faculty & Map Students — ${subject.code} (${subject.name})`}
      subtitle={`${subject.type === 'Lab' ? 'Practical Lab (Batch Wise)' : 'Theory Subject (Class Wise)'} • ${subject.semester} • ${subject.credits} Credits`}
    >
      <div className="flex flex-col gap-4">
        {/* Scope + Faculty Assignment Bar */}
        <div className="bg-surface-subtle/70 border border-border rounded-md p-3.5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-on-surface uppercase tracking-wide">
              {isLab ? (
                <FlaskConical className="w-3.5 h-3.5 text-secondary" />
              ) : (
                <Users className="w-3.5 h-3.5 text-secondary" />
              )}
              {isLab
                ? 'Faculty & Practical Lab Cohort (Year / Class / Division / Batch)'
                : 'Faculty & Class Cohort (Year / Class / Division)'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={mappedStudents.length === 0}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle disabled:opacity-50"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-success" /> Excel
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={mappedStudents.length === 0}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5 text-danger" /> PDF
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-on-surface-muted">Assigned Faculty</span>
              <select
                value={facultyName}
                onChange={(e) => setFacultyName(e.target.value)}
                className="px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold"
              >
                {state.faculty.map((f) => (
                  <option key={f.id} value={f.name}>
                    {f.name} ({f.department})
                  </option>
                ))}
                {!state.faculty.some((f) => f.name === facultyName) && (
                  <option value={facultyName}>{facultyName}</option>
                )}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-on-surface-muted">Department</span>
              <select
                value={dept}
                onChange={(e) => {
                  setDept(e.target.value);
                  setSelectedClassId('All');
                  setSelectedBatches([]);
                }}
                className="px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px]"
              >
                <option value="All">All Departments</option>
                {state.departments.map((d) => (
                  <option key={d.id} value={d.code}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-on-surface-muted">Year Level</span>
              <select
                value={yearLevel}
                onChange={(e) => {
                  setYearLevel(e.target.value as YearLevel | 'All');
                  setSelectedClassId('All');
                  setSelectedBatches([]);
                }}
                className="px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px]"
              >
                <option value="All">All Years</option>
                {YEAR_OPTIONS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-on-surface-muted">Class / Division</span>
              <select
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  setSelectedBatches([]);
                }}
                className="px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px]"
              >
                <option value="All">All Matching Classes / Divisions</option>
                {availableClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.semester})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isLab && (
              <>
                <span className="text-[11px] font-semibold text-on-surface-muted">Lab Batch:</span>
                <button
                  type="button"
                  onClick={() => setSelectedBatches([])}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors ${
                    selectedBatches.length === 0
                      ? 'bg-secondary text-on-secondary border-secondary'
                      : 'bg-surface border-border-strong text-on-surface hover:bg-surface-subtle'
                  }`}
                >
                  All Batches ({cohortStudents.length})
                </button>
                {availableBatches.map((b) => {
                  const cnt = cohortStudents.filter(
                    (s) => (s.labBatch ?? '').trim().toUpperCase() === b,
                  ).length;
                  const active = selectedBatches.includes(b);
                  return (
                    <button
                      key={b}
                      type="button"
                      onClick={() => toggleBatch(b)}
                      className={`px-2.5 py-1 rounded font-mono text-[11px] font-semibold border transition-colors ${
                        active
                          ? 'bg-secondary text-on-secondary border-secondary'
                          : 'bg-surface border-border-strong text-on-surface hover:bg-surface-subtle'
                      }`}
                    >
                      {b} ({cnt})
                    </button>
                  );
                })}
              </>
            )}

            <div className="ml-auto flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleAutoLoadScoped('replace')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-on-primary text-[11px] font-semibold hover:opacity-90"
              >
                <Sparkles className="w-3 h-3" /> Auto-Map Matching ({scopedStudents.length})
              </button>
              {mappedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleAutoLoadScoped('merge')}
                  className="px-2.5 py-1 rounded border border-border-strong bg-surface text-[11px] font-semibold hover:bg-surface-subtle"
                >
                  + Add Matching
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Live Mapped Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded border border-border bg-surface text-[12px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-on-surface">
              Mapped Students: <span className="font-mono text-secondary">{mappedStudents.length}</span>
            </span>
            {mappedBatchBreakdown.map(([batchCode, cnt]) => (
              <span
                key={batchCode}
                className="px-2 py-0.5 rounded bg-surface-subtle border border-border font-mono text-[11px] font-semibold text-on-surface"
              >
                {batchCode}: {cnt}
              </span>
            ))}
          </div>
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[12px] font-semibold text-on-surface">
            <input
              type="checkbox"
              checked={showMappedOnly}
              onChange={(e) => setShowMappedOnly(e.target.checked)}
              className="w-3.5 h-3.5 accent-secondary"
            />
            Show Mapped Only ({mappedStudents.length})
          </label>
        </div>

        {/* Search & Bulk Toggle Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-on-surface-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search roll no, enrollment, name, email..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px]"
            />
          </div>
          <div className="flex items-center gap-1.5 text-[12px]">
            <span className="text-on-surface-muted">
              {visibleMappedCount} / {tableRows.length} shown mapped
            </span>
            <button
              type="button"
              onClick={handleSelectVisible}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-strong bg-surface font-semibold hover:bg-surface-subtle"
            >
              <CheckSquare className="w-3.5 h-3.5 text-secondary" /> Select Shown
            </button>
            <button
              type="button"
              onClick={handleClearVisible}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-strong bg-surface font-semibold hover:bg-surface-subtle"
            >
              <Square className="w-3.5 h-3.5 text-on-surface-muted" /> Clear Shown
            </button>
          </div>
        </div>

        {/* Student Selection Table with Full Student Details */}
        <div className="border border-border rounded-md overflow-hidden max-h-[340px] overflow-y-auto overflow-x-auto">
          {tableRows.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-on-surface-muted">
              {showMappedOnly
                ? 'No students mapped yet. Turn off "Show Mapped Only" or click Auto-Map Matching.'
                : 'No students found for the selected Department, Year, Class, Division, and Batch.'}
            </div>
          ) : (
            <table className="w-full min-w-[780px] text-left border-collapse text-[12px]">
              <thead className="bg-surface-subtle border-b border-border sticky top-0 z-10 text-on-surface-muted font-semibold">
                <tr>
                  <th className="px-3 py-2 w-10">Map</th>
                  <th className="px-3 py-2">Roll / Enrollment</th>
                  <th className="px-3 py-2">Student Name &amp; Contact</th>
                  <th className="px-3 py-2">Year / Class / Div</th>
                  <th className="px-3 py-2">Batch</th>
                  <th className="px-3 py-2">Attendance</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {tableRows.map((s) => {
                  const isMapped = mappedSet.has(s.id);
                  const pct = s.total > 0 ? (s.attended / s.total) * 100 : 100;
                  const eligible = pct >= state.config.minAttendancePct;
                  return (
                    <tr
                      key={s.id}
                      onClick={() => toggleStudent(s.id)}
                      className={`cursor-pointer transition-colors ${
                        isMapped ? 'bg-secondary/5 hover:bg-secondary/10' : 'hover:bg-background'
                      }`}
                    >
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={isMapped}
                          onChange={() => toggleStudent(s.id)}
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Map ${s.rollNo} ${s.name}`}
                          className="w-3.5 h-3.5 accent-secondary"
                        />
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <p className="font-mono font-semibold text-on-surface">{s.rollNo}</p>
                        {s.enrollmentNo && (
                          <p className="text-[10px] font-mono text-on-surface-muted">{s.enrollmentNo}</p>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <p className="font-semibold text-on-surface">{s.name}</p>
                        <p className="text-[11px] font-mono text-on-surface-muted">
                          {s.email}
                          {s.phone ? ` • ${s.phone}` : ''}
                        </p>
                      </td>
                      <td className="px-3 py-2 text-on-surface-muted whitespace-nowrap">
                        {s.yearLevel ?? '—'} • {s.classLabel} • {s.division}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        {s.labBatch ? (
                          <StatusBadge tone="primary">{s.labBatch}</StatusBadge>
                        ) : (
                          <StatusBadge tone="warning">—</StatusBadge>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono tabular-nums whitespace-nowrap">
                        {s.attended}/{s.total} ({pct.toFixed(1)}%)
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <StatusBadge tone={eligible ? 'success' : 'danger'}>
                          {eligible ? 'Eligible' : 'Defaulter'}
                        </StatusBadge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
          <span className="text-[12px] text-on-surface-muted">
            Faculty: <strong className="text-on-surface">{facultyName}</strong> • Scope:{' '}
            <strong className="text-on-surface">{scopeSummaryLabel}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold hover:bg-surface-subtle"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
            >
              Save Assignment ({mappedStudents.length})
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
