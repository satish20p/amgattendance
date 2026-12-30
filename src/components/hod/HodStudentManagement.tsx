import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import {
  downloadExcelXlsx,
  downloadPdfReport,
  downloadStudentUploadTemplateXlsx,
  normalizeHeaderKey,
  parseSpreadsheetFile,
} from '../../utils/exportCsv';
import { Modal, StatusBadge } from '../shared/UiPrimitives';
import { StudentFormModal } from '../shared/CrudModals';
import type { StudentRecord, YearLevel } from '../../types';

const YEAR_OPTIONS: YearLevel[] = ['FY', 'SY', 'TY', 'BTech'];
const SEMESTER_OPTIONS = ['Sem I', 'Sem II', 'Sem III', 'Sem IV', 'Sem V', 'Sem VI', 'Sem VII', 'Sem VIII'];

function inferYearLevel(val: string | undefined, classLabel = ''): YearLevel {
  const combined = `${val ?? ''} ${classLabel}`.toUpperCase();
  if (combined.includes('BTECH') || combined.includes('B.TECH') || combined.includes('BE ') || combined === 'BE' || combined.includes('FINAL')) {
    return 'BTech';
  }
  if (combined.includes('TY') || combined.includes('THIRD') || combined.includes('3RD')) return 'TY';
  if (combined.includes('FY') || combined.includes('FIRST') || combined.includes('1ST')) return 'FY';
  return 'SY';
}

interface PreviewRow {
  rollNo: string;
  enrollmentNo: string;
  name: string;
  email: string;
  phone: string;
  department: string;
  yearLevel: YearLevel;
  semester: string;
  classLabel: string;
  division: string;
  labBatch: string;
  attended: number;
  total: number;
  isExisting: boolean;
  valid: boolean;
}

export const HodStudentManagement: React.FC<{
  department?: string;
  mode?: 'manage' | 'records';
}> = ({ department = 'CSE', mode = 'manage' }) => {
  const {
    state,
    addStudent,
    bulkImportStudents,
    bulkAssignStudents,
    updateStudent,
    deleteStudent,
    pushToast,
  } = useCampus();

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [query, setQuery] = useState('');
  const [yearFilter, setYearFilter] = useState<'All' | YearLevel>('All');
  const [divisionFilter, setDivisionFilter] = useState('All');
  const [batchFilter, setBatchFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Eligible' | 'Defaulter'>('All');

  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);

  // Selection for bulk assignment
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [assignYear, setAssignYear] = useState<YearLevel>('SY');
  const [assignSemester, setAssignSemester] = useState('Sem IV');
  const [assignDivisionObjId, setAssignDivisionObjId] = useState('');
  const [assignLabBatch, setAssignLabBatch] = useState('B1');
  const [assignSplitBatches, setAssignSplitBatches] = useState(false);

  // Upload modal & preview state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [previewRows, setPreviewRows] = useState<PreviewRow[]>([]);
  const [defaultYear, setDefaultYear] = useState<YearLevel>('FY');
  const [defaultSemester, setDefaultSemester] = useState('Sem I');
  const [defaultClassId, setDefaultClassId] = useState('');
  const [defaultBatch, setDefaultBatch] = useState('B1');
  const [overrideWithDefaults, setOverrideWithDefaults] = useState(false);
  const [updateExisting, setUpdateExisting] = useState(true);
  const [autoSplitOnImport, setAutoSplitOnImport] = useState(false);

  const deptClasses = useMemo(
    () => state.classes.filter((c) => c.department === department),
    [state.classes, department],
  );
  const deptStudents = useMemo(
    () => state.students.filter((s) => s.department === department),
    [state.students, department],
  );

  const activeDefaultClass = deptClasses.find((c) => c.id === defaultClassId) ?? deptClasses[0];
  const activeAssignClass = deptClasses.find((c) => c.id === assignDivisionObjId) ?? null;

  const uniqueDivisions = useMemo(() => {
    const set = new Set<string>();
    deptClasses.forEach((c) => set.add(c.division));
    deptStudents.forEach((s) => set.add(s.division));
    return Array.from(set).sort();
  }, [deptClasses, deptStudents]);

  const uniqueBatches = useMemo(() => {
    const set = new Set<string>();
    deptClasses.forEach((c) => (c.labBatches ?? []).forEach((b) => set.add(b)));
    deptStudents.forEach((s) => {
      if (s.labBatch) set.add(s.labBatch);
    });
    return Array.from(set).sort();
  }, [deptClasses, deptStudents]);

  const filteredStudents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return deptStudents.filter((st) => {
      const stYear = st.yearLevel ?? inferYearLevel(undefined, st.classLabel);
      const pct = st.total > 0 ? (st.attended / st.total) * 100 : 100;
      const isEligible = pct >= state.config.minAttendancePct;
      if (yearFilter !== 'All' && stYear !== yearFilter) return false;
      if (divisionFilter !== 'All' && st.division !== divisionFilter) return false;
      if (batchFilter !== 'All' && (st.labBatch ?? '') !== batchFilter) return false;
      if (statusFilter === 'Eligible' && !isEligible) return false;
      if (statusFilter === 'Defaulter' && isEligible) return false;
      if (
        q &&
        !st.rollNo.toLowerCase().includes(q) &&
        !st.name.toLowerCase().includes(q) &&
        !st.email.toLowerCase().includes(q) &&
        !st.classLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [deptStudents, query, yearFilter, divisionFilter, batchFilter, statusFilter, state.config.minAttendancePct]);

  const yearSummary = useMemo(
    () =>
      YEAR_OPTIONS.map((yr) => {
        const list = deptStudents.filter((s) => (s.yearLevel ?? inferYearLevel(undefined, s.classLabel)) === yr);
        return { year: yr, count: list.length };
      }),
    [deptStudents],
  );

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds(checked ? filteredStudents.map((s) => s.id) : []);
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleApplyBulkAssign = () => {
    if (selectedIds.length === 0) return;
    const targetCls = activeAssignClass;
    const batchesPool = targetCls?.labBatches?.length ? targetCls.labBatches : ['B1', 'B2', 'B3'];
    bulkAssignStudents(selectedIds, {
      yearLevel: targetCls?.yearLevel ?? assignYear,
      semester: targetCls?.semester ?? assignSemester,
      classLabel: targetCls ? targetCls.name.split('•')[0].trim() : `${assignYear} ${department}`,
      division: targetCls ? targetCls.division : undefined,
      labBatch: assignSplitBatches ? undefined : assignLabBatch,
      autoSplitBatches: assignSplitBatches ? batchesPool : undefined,
    });
    setSelectedIds([]);
  };

  const handleDownloadTemplate = () => {
    downloadStudentUploadTemplateXlsx(department, deptClasses);
    pushToast('Downloaded FY / SY / TY / BTech student upload Excel template.', 'success');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const matrix = await parseSpreadsheetFile(file);
      if (matrix.length < 2) {
        pushToast('File appears empty or missing student rows.', 'warning');
        return;
      }
      const headerIdx = matrix.findIndex((row) =>
        row.some((cell) => ['rollno', 'roll', 'fullname', 'name', 'studentname'].includes(normalizeHeaderKey(cell))),
      );
      const startRow = headerIdx >= 0 ? headerIdx : 0;
      const headers = matrix[startRow].map(normalizeHeaderKey);
      const col = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));

      const iRoll = col(['rollno', 'roll', 'rollnumber', 'prn']);
      const iEnroll = col(['enrollmentno', 'enrollment', 'enrollno', 'regno']);
      const iName = col(['fullname', 'name', 'studentname', 'student']);
      const iEmail = col(['email', 'emailid', 'mail']);
      const iPhone = col(['phone', 'mobile', 'contact', 'phoneno']);
      const iDept = col(['department', 'dept', 'branch']);
      const iYear = col(['year', 'yearlevel', 'classyear']);
      const iSem = col(['semester', 'sem']);
      const iClass = col(['class', 'classname', 'classlabel']);
      const iDiv = col(['division', 'div', 'section']);
      const iBatch = col(['labbatch', 'batch', 'lab']);
      const iAtt = col(['attended', 'present', 'attendedlectures']);
      const iTot = col(['total', 'totallectures', 'conducted']);

      const existingRolls = new Set(state.students.map((s) => s.rollNo.trim().toUpperCase()));
      const fallbackClass = activeDefaultClass;
      const fallbackClassLabel = fallbackClass ? fallbackClass.name.split('•')[0].trim() : `${defaultYear} ${department}`;
      const fallbackDivision = fallbackClass?.division ?? 'Div A';

      const parsed: PreviewRow[] = matrix
        .slice(startRow + 1)
        .map((row) => {
          const rollNo = (iRoll >= 0 ? row[iRoll] : row[0] ?? '').trim().toUpperCase();
          const name = (iName >= 0 ? row[iName] : row[1] ?? '').trim();
          const rawClass = iClass >= 0 ? (row[iClass] ?? '').trim() : '';
          const rawYear = iYear >= 0 ? (row[iYear] ?? '').trim() : '';
          const yearLevel = overrideWithDefaults
            ? defaultYear
            : rawYear || rawClass
              ? inferYearLevel(rawYear, rawClass)
              : fallbackClass?.yearLevel ?? defaultYear;
          const semester = overrideWithDefaults
            ? defaultSemester
            : (iSem >= 0 ? row[iSem] : '')?.trim() || fallbackClass?.semester || defaultSemester;
          const classLabel = overrideWithDefaults
            ? fallbackClassLabel
            : rawClass || `${yearLevel} ${department}`;
          const division = overrideWithDefaults
            ? fallbackDivision
            : (iDiv >= 0 ? row[iDiv] : '')?.trim() || fallbackDivision;
          const labBatch = overrideWithDefaults
            ? defaultBatch
            : (iBatch >= 0 ? row[iBatch] : '')?.trim().toUpperCase() || defaultBatch;
          const email =
            (iEmail >= 0 ? row[iEmail] : '')?.trim() ||
            (rollNo ? `${rollNo.toLowerCase()}@amg.edu.in` : '');

          return {
            rollNo,
            enrollmentNo: (iEnroll >= 0 ? row[iEnroll] : '')?.trim().toUpperCase() ?? '',
            name,
            email,
            phone: (iPhone >= 0 ? row[iPhone] : '')?.trim() ?? '',
            department: (iDept >= 0 ? row[iDept] : '')?.trim().toUpperCase() || department,
            yearLevel,
            semester,
            classLabel,
            division,
            labBatch,
            attended: Math.max(0, Number(iAtt >= 0 ? row[iAtt] : 0) || 0),
            total: Math.max(0, Number(iTot >= 0 ? row[iTot] : 0) || 0),
            isExisting: existingRolls.has(rollNo),
            valid: Boolean(rollNo && name),
          };
        })
        .filter((r) => r.rollNo || r.name);

      setUploadedFileName(file.name);
      setPreviewRows(parsed);
      pushToast(`Parsed ${parsed.length} rows from ${file.name}. Review and assign before importing.`, 'info');
    } catch {
      pushToast('Unable to read spreadsheet. Please use the provided .xlsx template.', 'danger');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const applyDefaultsToPreview = () => {
    const fallbackClass = activeDefaultClass;
    const targetClassLabel = fallbackClass ? fallbackClass.name.split('•')[0].trim() : `${defaultYear} ${department}`;
    const targetDivision = fallbackClass?.division ?? 'Div A';
    const targetSem = fallbackClass?.semester ?? defaultSemester;
    const targetYear = fallbackClass?.yearLevel ?? defaultYear;
    const batchPool = fallbackClass?.labBatches?.length ? fallbackClass.labBatches : ['B1', 'B2', 'B3'];

    setPreviewRows((prev) =>
      prev.map((row, idx) => ({
        ...row,
        yearLevel: targetYear,
        semester: targetSem,
        classLabel: targetClassLabel,
        division: targetDivision,
        labBatch: autoSplitOnImport ? batchPool[idx % batchPool.length] : defaultBatch,
      })),
    );
    pushToast(`Applied ${targetClassLabel} • ${targetDivision} to all ${previewRows.length} preview rows.`, 'info');
  };

  const handleConfirmImport = () => {
    const validRows = previewRows.filter((r) => r.valid);
    if (validRows.length === 0) {
      pushToast('No valid student rows found to import.', 'warning');
      return;
    }
    const fallbackClass = activeDefaultClass;
    const batchPool = fallbackClass?.labBatches?.length ? fallbackClass.labBatches : ['B1', 'B2', 'B3'];

    bulkImportStudents(
      validRows.map((r, idx) => ({
        rollNo: r.rollNo,
        enrollmentNo: r.enrollmentNo || undefined,
        name: r.name,
        email: r.email || `${r.rollNo.toLowerCase()}@amg.edu.in`,
        phone: r.phone || undefined,
        department: r.department || department,
        yearLevel: r.yearLevel,
        semester: r.semester,
        classLabel: r.classLabel,
        division: r.division,
        labBatch: autoSplitOnImport ? batchPool[idx % batchPool.length] : r.labBatch || undefined,
        attended: r.attended,
        total: r.total,
      })),
      { updateExisting },
    );
    setPreviewRows([]);
    setUploadedFileName('');
    setUploadOpen(false);
  };

  const handleExportExcel = () => {
    downloadExcelXlsx(
      `amg-${department.toLowerCase()}-students-roster`,
      `${department} Students`,
      `${department} Student Roster (${yearFilter === 'All' ? 'FY / SY / TY / BTech' : yearFilter})`,
      ['Roll No', 'Enrollment No', 'Student Name', 'Year', 'Semester', 'Class', 'Division', 'Lab Batch', 'Email', 'Attended', 'Total', 'Attendance %', 'Status'],
      filteredStudents.map((s) => {
        const pct = s.total > 0 ? ((s.attended / s.total) * 100).toFixed(1) : '0.0';
        return [
          s.rollNo,
          s.enrollmentNo ?? '',
          s.name,
          s.yearLevel ?? inferYearLevel(undefined, s.classLabel),
          s.semester,
          s.classLabel,
          s.division,
          s.labBatch ?? '-',
          s.email,
          s.attended,
          s.total,
          `${pct}%`,
          s.status,
        ];
      }),
      [`Department: ${department}`, `Year Filter: ${yearFilter}`, `Division Filter: ${divisionFilter}`, `Total Records: ${filteredStudents.length}`],
    );
    pushToast('Exported student roster as Excel (.xlsx).', 'success');
  };

  const handleExportPdf = () => {
    const avg =
      filteredStudents.length > 0
        ? (
            filteredStudents.reduce((sum, s) => sum + (s.total > 0 ? (s.attended / s.total) * 100 : 100), 0) /
            filteredStudents.length
          ).toFixed(1)
        : '0.0';
    downloadPdfReport(
      `amg-${department.toLowerCase()}-students-roster`,
      `${department} Student Roster & Attendance`,
      ['Roll No', 'Name', 'Year', 'Class / Div', 'Batch', 'Attended / Total', 'Attendance %', 'Status'],
      filteredStudents.map((s) => {
        const pct = s.total > 0 ? ((s.attended / s.total) * 100).toFixed(1) : '0.0';
        return [
          s.rollNo,
          s.name,
          s.yearLevel ?? inferYearLevel(undefined, s.classLabel),
          `${s.classLabel} • ${s.division}`,
          s.labBatch ?? '-',
          `${s.attended}/${s.total}`,
          `${pct}%`,
          s.status,
        ];
      }),
      [`Department: ${department}`, `Year: ${yearFilter}`, `Division: ${divisionFilter}`],
      [
        { label: 'Students', value: String(filteredStudents.length) },
        { label: 'Avg Attendance', value: `${avg}%` },
        { label: 'Divisions', value: String(uniqueDivisions.length) },
        { label: 'Lab Batches', value: String(uniqueBatches.length) },
      ],
    );
    pushToast('Exported student roster as PDF.', 'success');
  };

  const allSelected = filteredStudents.length > 0 && filteredStudents.every((s) => selectedIds.includes(s.id));

  return (
    <div className="flex flex-col gap-5 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[24px] font-bold text-on-surface">
            {mode === 'manage' ? `${department} Student Management` : `${department} Student Attendance Records`}
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-0.5">
            Upload FY, SY, TY, and BTech student lists via Excel, download templates, and assign classes, divisions, and lab batches.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-on-surface text-[13px] font-semibold hover:bg-surface-subtle"
          >
            <Download className="w-4 h-4 text-secondary" />
            <span>Student Template (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary text-on-primary text-[13px] font-semibold hover:bg-primary-hover"
          >
            <Upload className="w-4 h-4" />
            <span>Upload Student List</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingStudent(null);
              setStudentModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
          >
            <Plus className="w-4 h-4" />
            <span>Add Student</span>
          </button>
        </div>
      </div>

      {/* Year Summary Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setYearFilter('All')}
          className={`text-left rounded-md border p-3.5 transition-colors ${
            yearFilter === 'All'
              ? 'bg-secondary/10 border-secondary'
              : 'bg-surface border-border hover:bg-surface-subtle'
          }`}
        >
          <span className="text-[11px] font-semibold text-on-surface-muted uppercase tracking-wide">All Years</span>
          <p className="font-headline text-[22px] font-bold text-on-surface tabular-nums mt-0.5">{deptStudents.length}</p>
        </button>
        {yearSummary.map((item) => (
          <button
            key={item.year}
            type="button"
            onClick={() => setYearFilter(item.year)}
            className={`text-left rounded-md border p-3.5 transition-colors ${
              yearFilter === item.year
                ? 'bg-secondary/10 border-secondary'
                : 'bg-surface border-border hover:bg-surface-subtle'
            }`}
          >
            <span className="text-[11px] font-semibold text-on-surface-muted uppercase tracking-wide">
              {item.year === 'BTech' ? 'BTech (Final)' : `${item.year} BTech`}
            </span>
            <p className="font-headline text-[22px] font-bold text-on-surface tabular-nums mt-0.5">{item.count}</p>
          </button>
        ))}
      </section>

      {/* Filters & Exports */}
      <section className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search roll no, name, class..."
            className="px-3 py-2 rounded border border-border-strong bg-surface text-[13px] text-on-surface focus:border-secondary focus:outline-none w-full sm:w-56"
          />
          <select
            aria-label="Filter by year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value as 'All' | YearLevel)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px] text-on-surface"
          >
            <option value="All">All Years</option>
            {YEAR_OPTIONS.map((yr) => (
              <option key={yr} value={yr}>{yr}</option>
            ))}
          </select>
          <select
            aria-label="Filter by division"
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px] text-on-surface"
          >
            <option value="All">All Divisions</option>
            {uniqueDivisions.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            aria-label="Filter by lab batch"
            value={batchFilter}
            onChange={(e) => setBatchFilter(e.target.value)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px] text-on-surface"
          >
            <option value="All">All Lab Batches</option>
            {uniqueBatches.map((b) => (
              <option key={b} value={b}>Batch {b}</option>
            ))}
          </select>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | 'Eligible' | 'Defaulter')}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px] text-on-surface"
          >
            <option value="All">All Status</option>
            <option value="Eligible">Eligible</option>
            <option value="Defaulter">Defaulter</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-success" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
          >
            <FileText className="w-3.5 h-3.5 text-danger" />
            <span>PDF</span>
          </button>
        </div>
      </section>

      {/* Bulk Assign Selected Students Bar */}
      {selectedIds.length > 0 && (
        <section className="bg-secondary/10 border border-secondary/40 rounded-md p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-on-surface">
            <Layers className="w-4 h-4 text-secondary shrink-0" />
            <span>{selectedIds.length} student{selectedIds.length > 1 ? 's' : ''} selected — Assign Class, Division &amp; Lab Batch:</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Target class division"
              value={assignDivisionObjId}
              onChange={(e) => {
                setAssignDivisionObjId(e.target.value);
                const found = deptClasses.find((c) => c.id === e.target.value);
                if (found) {
                  setAssignYear(found.yearLevel ?? 'SY');
                  setAssignSemester(found.semester);
                }
              }}
              className="px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px]"
            >
              <option value="">Keep/Manual Class</option>
              {deptClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.yearLevel ?? 'SY'} • {c.semester})
                </option>
              ))}
            </select>
            {!assignDivisionObjId && (
              <>
                <select
                  aria-label="Target year"
                  value={assignYear}
                  onChange={(e) => setAssignYear(e.target.value as YearLevel)}
                  className="px-2 py-1.5 rounded border border-border-strong bg-surface text-[12px]"
                >
                  {YEAR_OPTIONS.map((yr) => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
                <select
                  aria-label="Target semester"
                  value={assignSemester}
                  onChange={(e) => setAssignSemester(e.target.value)}
                  className="px-2 py-1.5 rounded border border-border-strong bg-surface text-[12px]"
                >
                  {SEMESTER_OPTIONS.map((sem) => (
                    <option key={sem} value={sem}>{sem}</option>
                  ))}
                </select>
              </>
            )}
            <label className="inline-flex items-center gap-1.5 text-[12px] font-medium bg-surface px-2.5 py-1.5 rounded border border-border-strong cursor-pointer">
              <input
                type="checkbox"
                checked={assignSplitBatches}
                onChange={(e) => setAssignSplitBatches(e.target.checked)}
                className="accent-secondary"
              />
              <span>Auto-split lab batches</span>
            </label>
            {!assignSplitBatches && (
              <input
                placeholder="Batch (B1)"
                value={assignLabBatch}
                onChange={(e) => setAssignLabBatch(e.target.value.toUpperCase())}
                className="w-20 px-2 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-mono"
              />
            )}
            <button
              type="button"
              onClick={handleApplyBulkAssign}
              className="px-3.5 py-1.5 rounded bg-secondary text-on-secondary text-[12px] font-semibold hover:bg-secondary-hover"
            >
              Apply Assignment
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              aria-label="Clear selection"
              className="p-1.5 rounded border border-border-strong bg-surface text-on-surface-muted hover:text-on-surface"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* Main Students Table */}
      <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-[13px]">
            <thead>
              <tr className="bg-surface-subtle border-b border-border text-[12px] font-semibold text-on-surface-muted">
                <th className="px-3 py-3 w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all visible students"
                    checked={allSelected}
                    onChange={(e) => toggleSelectAll(e.target.checked)}
                    className="w-4 h-4 accent-secondary rounded"
                  />
                </th>
                <th className="px-3 py-3">Roll No</th>
                <th className="px-3 py-3">Student Name</th>
                <th className="px-3 py-3">Year / Sem</th>
                <th className="px-3 py-3">Class / Division</th>
                <th className="px-3 py-3">Lab Batch</th>
                <th className="px-3 py-3">Attended / Total</th>
                <th className="px-3 py-3">%</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-on-surface-muted">
                    <div className="flex flex-col items-center gap-2">
                      <Users className="w-6 h-6 opacity-50" />
                      <span>No students match the selected filters. Upload an Excel sheet or add a student.</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredStudents.map((st) => {
                  const pct = st.total > 0 ? (st.attended / st.total) * 100 : 100;
                  const yr = st.yearLevel ?? inferYearLevel(undefined, st.classLabel);
                  const checked = selectedIds.includes(st.id);
                  return (
                    <tr
                      key={st.id}
                      className={`hover:bg-background ${
                        checked
                          ? 'bg-secondary/5'
                          : pct < state.config.minAttendancePct
                            ? 'bg-danger-container/20'
                            : ''
                      }`}
                    >
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${st.name}`}
                          checked={checked}
                          onChange={() => toggleSelectOne(st.id)}
                          className="w-4 h-4 accent-secondary rounded"
                        />
                      </td>
                      <td className="px-3 py-3 font-mono text-[12px] font-semibold whitespace-nowrap">{st.rollNo}</td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-on-surface">{st.name}</p>
                        <p className="text-[11px] text-on-surface-muted">{st.email}</p>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <span className="font-semibold text-primary text-[12px]">{yr}</span>
                        <span className="text-on-surface-muted text-[12px]"> • {st.semester}</span>
                      </td>
                      <td className="px-3 py-3 text-on-surface-muted whitespace-nowrap">
                        {st.classLabel} • {st.division}
                      </td>
                      <td className="px-3 py-3 font-mono text-[12px] whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded bg-surface-subtle border border-border font-semibold text-on-surface">
                          {st.labBatch || '—'}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-mono text-[12px] tabular-nums whitespace-nowrap">
                        {st.attended} / {st.total}
                      </td>
                      <td className="px-3 py-3 font-mono font-semibold tabular-nums whitespace-nowrap">
                        {pct.toFixed(1)}%
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <StatusBadge tone={pct >= state.config.minAttendancePct ? 'success' : 'danger'}>
                          {pct >= state.config.minAttendancePct ? 'Eligible' : 'Defaulter'}
                        </StatusBadge>
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStudent(st);
                              setStudentModalOpen(true);
                            }}
                            aria-label={`Edit ${st.name}`}
                            className="p-1.5 rounded border border-border text-on-surface-muted hover:text-secondary hover:bg-surface-subtle"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteStudent(st.id)}
                            aria-label={`Delete ${st.name}`}
                            className="p-1.5 rounded border border-border text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bulk Upload & Assign Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Student List (FY / SY / TY / BTech)"
        subtitle="Upload an .xlsx, .xls, or .csv roster and assign students to classes, divisions, and lab batches."
        maxWidth="max-w-5xl"
      >
        <div className="flex flex-col gap-4">
          {/* Assignment defaults */}
          <div className="bg-surface-subtle border border-border rounded-md p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[13px] font-semibold text-on-surface">
                1. Default Class, Division &amp; Lab Batch Assignment
              </p>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-secondary hover:underline"
              >
                <Download className="w-3.5 h-3.5" /> Download Sample Excel Template (.xlsx)
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-on-surface-muted">Assign to Class / Division</span>
                <select
                  value={defaultClassId}
                  onChange={(e) => {
                    setDefaultClassId(e.target.value);
                    const cls = deptClasses.find((c) => c.id === e.target.value);
                    if (cls) {
                      setDefaultYear(cls.yearLevel ?? 'SY');
                      setDefaultSemester(cls.semester);
                      if (cls.labBatches?.length) setDefaultBatch(cls.labBatches[0]);
                    }
                  }}
                  className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
                >
                  {deptClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.yearLevel ?? 'SY'} • {c.semester})
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-on-surface-muted">Year Level</span>
                <select
                  value={defaultYear}
                  onChange={(e) => setDefaultYear(e.target.value as YearLevel)}
                  className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
                >
                  {YEAR_OPTIONS.map((yr) => (
                    <option key={yr} value={yr}>{yr}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-on-surface-muted">Semester</span>
                <select
                  value={defaultSemester}
                  onChange={(e) => setDefaultSemester(e.target.value)}
                  className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
                >
                  {SEMESTER_OPTIONS.map((sem) => (
                    <option key={sem} value={sem}>{sem}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-on-surface-muted">Default Lab Batch</span>
                <input
                  value={defaultBatch}
                  disabled={autoSplitOnImport}
                  onChange={(e) => setDefaultBatch(e.target.value.toUpperCase())}
                  placeholder="B1"
                  className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px] font-mono disabled:opacity-50"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[12px]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={overrideWithDefaults}
                  onChange={(e) => setOverrideWithDefaults(e.target.checked)}
                  className="accent-secondary"
                />
                <span>Override file Year/Class/Division with selection above</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSplitOnImport}
                  onChange={(e) => setAutoSplitOnImport(e.target.checked)}
                  className="accent-secondary"
                />
                <span>Auto-split evenly into division lab batches ({(activeDefaultClass?.labBatches ?? ['B1', 'B2', 'B3']).join(', ')})</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={updateExisting}
                  onChange={(e) => setUpdateExisting(e.target.checked)}
                  className="accent-secondary"
                />
                <span>Update existing students with matching Roll No</span>
              </label>
            </div>
          </div>

          {/* File picker */}
          <div className="border-2 border-dashed border-border-strong rounded-md p-5 flex flex-col sm:flex-row items-center justify-between gap-4 bg-background">
            <div>
              <p className="text-[13px] font-semibold text-on-surface">
                2. Select Excel (.xlsx / .xls) or CSV Student File
              </p>
              <p className="text-[12px] text-on-surface-muted mt-0.5">
                {uploadedFileName
                  ? `Loaded: ${uploadedFileName} (${previewRows.length} rows parsed)`
                  : 'Required columns: RollNo, FullName. Optional: EnrollmentNo, Email, Phone, Year (FY/SY/TY/BTech), Semester, Class, Division, LabBatch.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.txt"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
              >
                <Upload className="w-4 h-4" /> Choose File
              </button>
              {previewRows.length > 0 && (
                <button
                  type="button"
                  onClick={applyDefaultsToPreview}
                  className="px-3 py-2 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
                >
                  Apply Class to All
                </button>
              )}
            </div>
          </div>

          {/* Preview table */}
          {previewRows.length > 0 && (
            <div className="border border-border rounded-md overflow-hidden">
              <div className="bg-surface-subtle px-4 py-2.5 border-b border-border flex items-center justify-between text-[12px]">
                <span className="font-semibold text-on-surface">
                  3. Review &amp; Fine-Tune Assignments ({previewRows.filter((r) => r.valid).length} valid rows)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewRows([]);
                    setUploadedFileName('');
                  }}
                  className="text-danger font-semibold hover:underline"
                >
                  Clear Preview
                </button>
              </div>
              <div className="max-h-72 overflow-auto">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead className="bg-surface sticky top-0 border-b border-border text-on-surface-muted">
                    <tr>
                      <th className="px-3 py-2">Roll No</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Year</th>
                      <th className="px-3 py-2">Class</th>
                      <th className="px-3 py-2">Division</th>
                      <th className="px-3 py-2">Lab Batch</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {previewRows.map((row, idx) => (
                      <tr key={`${row.rollNo}-${idx}`} className={row.valid ? '' : 'bg-danger-container/20'}>
                        <td className="px-3 py-2 font-mono font-semibold">{row.rollNo || '—'}</td>
                        <td className="px-3 py-2">{row.name || 'Missing Name'}</td>
                        <td className="px-3 py-2">
                          <select
                            value={row.yearLevel}
                            onChange={(e) => {
                              const yr = e.target.value as YearLevel;
                              setPreviewRows((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, yearLevel: yr } : item)),
                              );
                            }}
                            className="px-1.5 py-1 rounded border border-border-strong bg-surface text-[12px]"
                          >
                            {YEAR_OPTIONS.map((yr) => (
                              <option key={yr} value={yr}>{yr}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <input
                            value={row.classLabel}
                            onChange={(e) =>
                              setPreviewRows((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, classLabel: e.target.value } : item)),
                              )
                            }
                            className="w-24 px-1.5 py-1 rounded border border-border-strong bg-surface text-[12px]"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            value={row.division}
                            onChange={(e) =>
                              setPreviewRows((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, division: e.target.value } : item)),
                              )
                            }
                            className="w-20 px-1.5 py-1 rounded border border-border-strong bg-surface text-[12px]"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <input
                            value={row.labBatch}
                            onChange={(e) =>
                              setPreviewRows((prev) =>
                                prev.map((item, i) =>
                                  i === idx ? { ...item, labBatch: e.target.value.toUpperCase() } : item,
                                ),
                              )
                            }
                            className="w-16 px-1.5 py-1 rounded border border-border-strong bg-surface text-[12px] font-mono"
                          />
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {!row.valid ? (
                            <StatusBadge tone="danger">Invalid</StatusBadge>
                          ) : row.isExisting ? (
                            <StatusBadge tone="warning">{updateExisting ? 'Update' : 'Skip'}</StatusBadge>
                          ) : (
                            <StatusBadge tone="success">New</StatusBadge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={previewRows.filter((r) => r.valid).length === 0}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover disabled:opacity-50"
            >
              <Upload className="w-4 h-4" />
              Import {previewRows.filter((r) => r.valid).length} Students
            </button>
          </div>
        </div>
      </Modal>

      {/* Individual Student Add/Edit Modal */}
      <StudentFormModal
        open={studentModalOpen}
        onClose={() => {
          setStudentModalOpen(false);
          setEditingStudent(null);
        }}
        initial={editingStudent}
        departments={state.departments}
        defaultDepartment={department}
        defaultClassLabel={yearFilter !== 'All' ? `${yearFilter} ${department}` : `SY ${department}`}
        onSave={(payload) => {
          if (editingStudent) updateStudent(editingStudent.id, payload);
          else addStudent(payload);
        }}
        onDelete={editingStudent ? () => deleteStudent(editingStudent.id) : undefined}
      />
    </div>
  );
};
