import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarDays,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  GripVertical,
  Layers,
  Lock,
  Pencil,
  Plus,
  RotateCcw,
  Table2,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import {
  downloadExcelXlsx,
  downloadPdfReport,
  downloadTimetableUploadTemplateXlsx,
  normalizeHeaderKey,
  parseSpreadsheetFile,
} from '../../utils/exportCsv';
import { Modal, StatusBadge } from '../shared/UiPrimitives';
import { TimetableSlotFormModal } from '../shared/CrudModals';
import type { TimetableSlot, YearLevel } from '../../types';

const DAYS: TimetableSlot['day'][] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIME_ORDER = [
  '09:15 AM',
  '10:15 AM',
  '11:30 AM',
  '12:30 PM',
  '02:15 PM',
  '03:15 PM',
];

const INSTITUTE_GRID_ROWS: { start: string; end?: string; label: string; breakLabel?: string }[] = [
  { start: '09:15 AM', end: '10:15 AM', label: '09:15 – 10:15 AM' },
  { start: '10:15 AM', end: '11:15 AM', label: '10:15 – 11:15 AM' },
  { start: 'SHORT', label: '11:15 – 11:30 AM', breakLabel: 'Short Break (15 mins)' },
  { start: '11:30 AM', end: '12:30 PM', label: '11:30 – 12:30 PM' },
  { start: '12:30 PM', end: '01:30 PM', label: '12:30 – 01:30 PM' },
  { start: 'LUNCH', label: '01:30 – 02:15 PM', breakLabel: 'Lunch Break (45 mins)' },
  { start: '02:15 PM', end: '04:15 PM', label: '02:15 – 03:15 PM' },
  { start: '03:15 PM', end: '04:15 PM', label: '03:15 – 04:15 PM' },
];

interface ClashItem {
  kind: 'Faculty' | 'Room';
  day: TimetableSlot['day'];
  time: string;
  resource: string;
  a: TimetableSlot;
  b: TimetableSlot;
}

function occupiedTimes(slot: TimetableSlot): string[] {
  if (slot.time === '02:15 PM' && slot.endTime === '04:15 PM') {
    return ['02:15 PM', '03:15 PM'];
  }
  return [slot.time];
}

function findClashes(slots: TimetableSlot[]): ClashItem[] {
  const clashes: ClashItem[] = [];
  const seen = new Set<string>();
  const facMap = new Map<string, TimetableSlot>();
  const roomMap = new Map<string, TimetableSlot>();
  for (const s of slots) {
    for (const t of occupiedTimes(s)) {
      const base = `${s.day}|${t}`;
      const fk = `${base}|${s.facultyName}`;
      const prevF = facMap.get(fk);
      if (prevF && prevF.id !== s.id) {
        const pairKey = `F|${[prevF.id, s.id].sort().join('|')}`;
        if (!seen.has(pairKey)) {
          seen.add(pairKey);
          clashes.push({ kind: 'Faculty', day: s.day, time: t, resource: s.facultyName, a: prevF, b: s });
        }
      } else {
        facMap.set(fk, s);
      }
      const rk = `${base}|${s.room}`;
      const prevR = roomMap.get(rk);
      if (prevR && prevR.id !== s.id) {
        const pairKey = `R|${[prevR.id, s.id].sort().join('|')}`;
        if (!seen.has(pairKey)) {
          seen.add(pairKey);
          clashes.push({ kind: 'Room', day: s.day, time: t, resource: s.room, a: prevR, b: s });
        }
      } else {
        roomMap.set(rk, s);
      }
    }
  }
  return clashes;
}

interface PendingCmsAction {
  mode: 'swap' | 'move';
  sourceSlot: TimetableSlot;
  targetSlot?: TimetableSlot;
  targetDay?: TimetableSlot['day'];
  targetTime?: string;
  targetEndTime?: string;
  conflicts: ClashItem[];
}

function normalizeDay(raw: string): TimetableSlot['day'] {
  const lower = raw.trim().toLowerCase();
  if (lower.startsWith('mon')) return 'Mon';
  if (lower.startsWith('tue')) return 'Tue';
  if (lower.startsWith('wed')) return 'Wed';
  if (lower.startsWith('thu')) return 'Thu';
  if (lower.startsWith('fri')) return 'Fri';
  if (lower.startsWith('sat')) return 'Sat';
  return 'Mon';
}

function normalizeYear(raw: string): YearLevel {
  const upper = raw.trim().toUpperCase();
  if (upper.includes('BTECH') || upper.includes('B.TECH') || upper === 'BE') return 'BTech';
  if (upper.includes('TY')) return 'TY';
  if (upper.includes('FY')) return 'FY';
  return 'SY';
}

interface TimetablePreviewRow extends Omit<TimetableSlot, 'id'> {
  valid: boolean;
}

type TimetablePerspective = 'all' | 'faculty' | 'class' | 'subject' | 'division' | 'lab';

export const HodTimetableManagement: React.FC<{
  department?: string;
  defaultFacultyFilter?: string;
  readOnly?: boolean;
}> = ({ department = 'CSE', defaultFacultyFilter = 'All', readOnly = false }) => {
  const {
    state,
    addTimetableSlot,
    bulkImportTimetable,
    updateTimetableSlot,
    swapTimetableSlots,
    moveTimetableSlot,
    restoreTimetable,
    deleteTimetableSlot,
    pushToast,
  } = useCampus();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isAllDepts = department === 'ALL';

  const [perspective, setPerspective] = useState<TimetablePerspective>(
    defaultFacultyFilter !== 'All' ? 'faculty' : 'all',
  );
  const [viewMode, setViewMode] = useState<'table' | 'grid' | 'grouped'>('grid');
  const [yearFilter, setYearFilter] = useState<'All' | YearLevel>('All');
  const [semesterFilter, setSemesterFilter] = useState('All');
  const [divisionFilter, setDivisionFilter] = useState('All');
  const [subjectFilter, setSubjectFilter] = useState('All');
  const [dayFilter, setDayFilter] = useState<'All' | TimetableSlot['day']>('All');
  const [facultyFilter, setFacultyFilter] = useState(defaultFacultyFilter);
  const [typeFilter, setTypeFilter] = useState<'All' | 'Lecture' | 'Lab'>('All');
  const [labBatchFilter, setLabBatchFilter] = useState('All');

  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<TimetableSlot | null>(null);
  const [slotDefaults, setSlotDefaults] = useState<
    Partial<Pick<TimetableSlot, 'day' | 'time' | 'endTime' | 'division'>> | null
  >(null);

  // Drag-and-drop & click-to-swap CMS state
  const [cmsEnabled, setCmsEnabled] = useState(!readOnly);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [hoverCellKey, setHoverCellKey] = useState<string | null>(null);
  const [hoverCardId, setHoverCardId] = useState<string | null>(null);
  const [selectedSwapId, setSelectedSwapId] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<TimetableSlot[][]>([]);
  const [pendingAction, setPendingAction] = useState<PendingCmsAction | null>(null);
  const [clashesModalOpen, setClashesModalOpen] = useState(false);

  const canEditCms = !readOnly && cmsEnabled;

  // Excel upload modal state
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [previewRows, setPreviewRows] = useState<TimetablePreviewRow[]>([]);
  const [targetDivisionOverride, setTargetDivisionOverride] = useState('');
  const [replaceMode, setReplaceMode] = useState<'append' | 'replace-division' | 'replace-all'>('append');

  const deptClasses = useMemo(
    () => (isAllDepts ? state.classes : state.classes.filter((c) => c.department === department)),
    [state.classes, department, isAllDepts],
  );
  const deptSubjects = useMemo(
    () => (isAllDepts ? state.subjects : state.subjects.filter((s) => s.department === department)),
    [state.subjects, department, isAllDepts],
  );
  const deptFaculty = useMemo(
    () =>
      isAllDepts
        ? state.faculty
        : state.faculty.filter((f) => f.department === department || f.department === 'ASH'),
    [state.faculty, department, isAllDepts],
  );

  const allDivisions = useMemo(() => {
    const set = new Set<string>();
    deptClasses.forEach((c) => set.add(c.name));
    state.timetable.forEach((t) => set.add(t.division));
    return Array.from(set).sort();
  }, [deptClasses, state.timetable]);

  const allSemesters = useMemo(() => {
    const set = new Set<string>();
    deptClasses.forEach((c) => set.add(c.semester));
    state.timetable.forEach((t) => {
      if (t.semester) set.add(t.semester);
    });
    return Array.from(set).sort();
  }, [deptClasses, state.timetable]);

  const allSubjects = useMemo(() => {
    const map = new Map<string, string>();
    deptSubjects.forEach((s) => map.set(s.code, s.name));
    state.timetable.forEach((t) => map.set(t.subjectCode, t.subjectName));
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [deptSubjects, state.timetable]);

  const allBatches = useMemo(() => {
    const set = new Set<string>();
    deptClasses.forEach((c) => (c.labBatches ?? []).forEach((b) => set.add(b.toUpperCase())));
    state.timetable.forEach((t) => {
      if (t.labBatch) set.add(t.labBatch.toUpperCase());
    });
    return Array.from(set).sort();
  }, [deptClasses, state.timetable]);

  const allFacultyNames = useMemo(() => {
    const set = new Set<string>();
    state.faculty.forEach((f) => set.add(f.name));
    state.timetable.forEach((t) => set.add(t.facultyName));
    return Array.from(set).sort();
  }, [state.faculty, state.timetable]);

  const filteredSlots = useMemo(() => {
    return state.timetable
      .filter((slot) => {
        const cls = state.classes.find((c) => c.name === slot.division);
        const slotYear = slot.yearLevel ?? cls?.yearLevel ?? 'SY';
        const slotSem = slot.semester ?? cls?.semester ?? '';
        if (yearFilter !== 'All' && slotYear !== yearFilter) return false;
        if (semesterFilter !== 'All' && slotSem !== semesterFilter) return false;
        if (divisionFilter !== 'All' && slot.division !== divisionFilter) return false;
        if (subjectFilter !== 'All' && slot.subjectCode !== subjectFilter) return false;
        if (dayFilter !== 'All' && slot.day !== dayFilter) return false;
        if (facultyFilter !== 'All' && slot.facultyName !== facultyFilter) return false;
        if (perspective === 'lab' && slot.type !== 'Lab') return false;
        if (typeFilter !== 'All' && slot.type !== typeFilter) return false;
        if (labBatchFilter !== 'All') {
          if (!slot.labBatch || slot.labBatch.toUpperCase() !== labBatchFilter.toUpperCase()) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const dayDiff = DAYS.indexOf(a.day) - DAYS.indexOf(b.day);
        if (dayDiff !== 0) return dayDiff;
        const tA = TIME_ORDER.indexOf(a.time);
        const tB = TIME_ORDER.indexOf(b.time);
        return (tA >= 0 ? tA : 99) - (tB >= 0 ? tB : 99);
      });
  }, [
    state.timetable,
    state.classes,
    yearFilter,
    semesterFilter,
    divisionFilter,
    subjectFilter,
    dayFilter,
    facultyFilter,
    perspective,
    typeFilter,
    labBatchFilter,
  ]);

  const groupedEntries = useMemo(() => {
    if (perspective === 'all') return [];
    const map = new Map<string, { label: string; subtitle: string; slots: TimetableSlot[] }>();
    filteredSlots.forEach((slot) => {
      const cls = state.classes.find((c) => c.name === slot.division);
      const classPrefix = slot.division.split('•')[0].trim();
      let key = '';
      let label = '';
      let subtitle = '';
      if (perspective === 'faculty') {
        key = slot.facultyName;
        label = slot.facultyName;
        const facObj = state.faculty.find((f) => f.name === slot.facultyName);
        subtitle = facObj ? `${facObj.code} • ${facObj.designation}` : 'Faculty Schedule';
      } else if (perspective === 'class') {
        key = classPrefix;
        label = classPrefix;
        subtitle = [slot.yearLevel ?? cls?.yearLevel, slot.semester ?? cls?.semester].filter(Boolean).join(' • ') || 'Class Schedule';
      } else if (perspective === 'division') {
        key = slot.division;
        label = slot.division;
        subtitle = cls ? `Room ${cls.room} • ${cls.semester} • ${cls.counselor}` : 'Division Schedule';
      } else if (perspective === 'subject') {
        key = slot.subjectCode;
        label = `${slot.subjectCode} — ${slot.subjectName}`;
        const subObj = state.subjects.find((s) => s.code === slot.subjectCode);
        subtitle = subObj ? `${subObj.type} • ${subObj.credits} Credits • ${subObj.facultyName}` : slot.type;
      } else {
        key = `${slot.room}|${slot.labBatch ?? 'ALL'}`;
        label = `${slot.room} ${slot.labBatch ? `• Batch ${slot.labBatch}` : '• All Batches'}`;
        subtitle = `${slot.subjectCode} (${slot.subjectName}) • ${slot.division}`;
      }
      const existing = map.get(key);
      if (existing) existing.slots.push(slot);
      else map.set(key, { label, subtitle, slots: [slot] });
    });
    return Array.from(map.entries()).sort((a, b) => a[1].label.localeCompare(b[1].label));
  }, [perspective, filteredSlots, state.classes, state.faculty, state.subjects]);

  const activeFiltersCount = [
    yearFilter !== 'All',
    semesterFilter !== 'All',
    divisionFilter !== 'All',
    subjectFilter !== 'All',
    dayFilter !== 'All',
    facultyFilter !== 'All',
    typeFilter !== 'All',
    labBatchFilter !== 'All',
  ].filter(Boolean).length;

  const resetAllFilters = () => {
    setYearFilter('All');
    setSemesterFilter('All');
    setDivisionFilter('All');
    setSubjectFilter('All');
    setDayFilter('All');
    setFacultyFilter(defaultFacultyFilter);
    setTypeFilter('All');
    setLabBatchFilter('All');
  };

  const gridTimes = useMemo<{ start: string; end?: string; label: string; breakLabel?: string }[]>(() => {
    const extraTimes = Array.from(new Set(filteredSlots.map((s) => s.time))).filter(
      (t) => !TIME_ORDER.includes(t),
    );
    return [
      ...INSTITUTE_GRID_ROWS,
      ...extraTimes.map((t) => ({ start: t, label: t })),
    ];
  }, [filteredSlots]);

  const allClashes = useMemo(() => findClashes(state.timetable), [state.timetable]);

  const selectedSwapSlot = useMemo(
    () => (selectedSwapId ? state.timetable.find((t) => t.id === selectedSwapId) ?? null : null),
    [selectedSwapId, state.timetable],
  );

  const computeSwapConflicts = (sourceId: string, targetId: string): ClashItem[] => {
    const a = state.timetable.find((t) => t.id === sourceId);
    const b = state.timetable.find((t) => t.id === targetId);
    if (!a || !b || a.id === b.id) return [];
    const simulated = state.timetable.map((t) => {
      if (t.id === sourceId) return { ...t, day: b.day, time: b.time, endTime: b.endTime };
      if (t.id === targetId) return { ...t, day: a.day, time: a.time, endTime: a.endTime };
      return t;
    });
    return findClashes(simulated).filter(
      (c) => c.a.id === sourceId || c.b.id === sourceId || c.a.id === targetId || c.b.id === targetId,
    );
  };

  const computeMoveConflicts = (slotId: string, day: TimetableSlot['day'], time: string): ClashItem[] => {
    const s = state.timetable.find((t) => t.id === slotId);
    if (!s || (s.day === day && s.time === time)) return [];
    const simulated = state.timetable.map((t) => (t.id === slotId ? { ...t, day, time } : t));
    return findClashes(simulated).filter((c) => c.a.id === slotId || c.b.id === slotId);
  };

  const pushUndoSnapshot = () => {
    setUndoStack((prev) => [...prev.slice(-19), state.timetable.map((t) => ({ ...t }))]);
  };

  const commitPendingAction = (action: PendingCmsAction) => {
    pushUndoSnapshot();
    if (action.mode === 'swap' && action.targetSlot) {
      swapTimetableSlots(action.sourceSlot.id, action.targetSlot.id);
    } else if (action.mode === 'move' && action.targetDay && action.targetTime) {
      moveTimetableSlot(action.sourceSlot.id, action.targetDay, action.targetTime, action.targetEndTime);
    }
    setPendingAction(null);
    setSelectedSwapId(null);
    setDraggingId(null);
    setHoverCellKey(null);
    setHoverCardId(null);
  };

  const attemptSwap = (sourceId: string, targetId: string) => {
    if (!canEditCms || sourceId === targetId) return;
    const sourceSlot = state.timetable.find((t) => t.id === sourceId);
    const targetSlot = state.timetable.find((t) => t.id === targetId);
    if (!sourceSlot || !targetSlot) return;
    const conflicts = computeSwapConflicts(sourceId, targetId);
    const action: PendingCmsAction = { mode: 'swap', sourceSlot, targetSlot, conflicts };
    if (conflicts.length > 0) {
      setPendingAction(action);
      setDraggingId(null);
      setHoverCellKey(null);
      setHoverCardId(null);
    } else {
      commitPendingAction(action);
    }
  };

  const attemptMove = (
    slotId: string,
    targetDay: TimetableSlot['day'],
    targetTime: string,
    targetEndTime?: string,
  ) => {
    if (!canEditCms) return;
    const sourceSlot = state.timetable.find((t) => t.id === slotId);
    if (!sourceSlot || (sourceSlot.day === targetDay && sourceSlot.time === targetTime)) {
      setDraggingId(null);
      setHoverCellKey(null);
      setHoverCardId(null);
      return;
    }
    const conflicts = computeMoveConflicts(slotId, targetDay, targetTime);
    const action: PendingCmsAction = {
      mode: 'move',
      sourceSlot,
      targetDay,
      targetTime,
      targetEndTime,
      conflicts,
    };
    if (conflicts.length > 0) {
      setPendingAction(action);
      setDraggingId(null);
      setHoverCellKey(null);
      setHoverCardId(null);
    } else {
      commitPendingAction(action);
    }
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    restoreTimetable(previous);
    setSelectedSwapId(null);
  };

  const openQuickAdd = (day: TimetableSlot['day'], time: string, endTime?: string) => {
    setEditingSlot(null);
    setSlotDefaults({
      day,
      time,
      endTime,
      division: divisionFilter !== 'All' ? divisionFilter : undefined,
    });
    setSlotModalOpen(true);
  };

  const handleDownloadTemplate = (specificDivision?: string) => {
    const slots = specificDivision
      ? state.timetable.filter((t) => t.division === specificDivision)
      : divisionFilter !== 'All'
        ? filteredSlots
        : state.timetable;
    downloadTimetableUploadTemplateXlsx(department, deptClasses, deptSubjects, deptFaculty, slots);
    pushToast(
      specificDivision
        ? `Downloaded 1-week timetable template for ${specificDivision} (.xlsx).`
        : 'Downloaded complete 1-week Odd & Even semester timetable template (.xlsx).',
      'success',
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const matrix = await parseSpreadsheetFile(file);
      if (matrix.length < 2) {
        pushToast('Spreadsheet appears empty or missing timetable rows.', 'warning');
        return;
      }
      const headerIdx = matrix.findIndex((row) =>
        row.some((cell) => ['day', 'subjectcode', 'starttime', 'time'].includes(normalizeHeaderKey(cell))),
      );
      const startRow = headerIdx >= 0 ? headerIdx : 0;
      const headers = matrix[startRow].map(normalizeHeaderKey);
      const col = (aliases: string[]) => headers.findIndex((h) => aliases.includes(h));

      const iDay = col(['day', 'weekday']);
      const iStart = col(['starttime', 'time', 'timeslot', 'start']);
      const iEnd = col(['endtime', 'end']);
      const iYear = col(['year', 'yearlevel']);
      const iSem = col(['semester', 'sem']);
      const iDiv = col(['classdivision', 'division', 'class', 'div']);
      const iCode = col(['subjectcode', 'code', 'subcode']);
      const iName = col(['subjectname', 'subject', 'subname']);
      const iType = col(['type', 'sessiontype']);
      const iBatch = col(['labbatch', 'batch']);
      const iRoom = col(['room', 'lab', 'classroom', 'venue']);
      const iFac = col(['facultyname', 'faculty', 'teacher', 'professor']);

      const overrideCls = deptClasses.find((c) => c.name === targetDivisionOverride);
      const defaultDiv = overrideCls?.name || targetDivisionOverride || deptClasses[0]?.name || `SY ${department} • Div A`;

      const parsed: TimetablePreviewRow[] = matrix
        .slice(startRow + 1)
        .map((row) => {
          const subjectCode = (iCode >= 0 ? row[iCode] : '')?.trim().toUpperCase() ?? '';
          const matchedSub = state.subjects.find((s) => s.code.toUpperCase() === subjectCode);
          const division = overrideCls
            ? overrideCls.name
            : (iDiv >= 0 ? row[iDiv] : '')?.trim() || defaultDiv;
          const matchedCls = state.classes.find((c) => c.name === division);
          const rawType = (iType >= 0 ? row[iType] : '')?.trim().toLowerCase() ?? '';
          const type: 'Lecture' | 'Lab' =
            rawType.includes('lab') || rawType.includes('pract') || matchedSub?.type === 'Lab' ? 'Lab' : 'Lecture';
          const time = (iStart >= 0 ? row[iStart] : '')?.trim() || '09:15 AM';
          const day = normalizeDay(iDay >= 0 ? row[iDay] : 'Mon');

          return {
            day,
            time,
            endTime: (iEnd >= 0 ? row[iEnd] : '')?.trim() || undefined,
            yearLevel: overrideCls?.yearLevel ?? ((iYear >= 0 && row[iYear]) ? normalizeYear(row[iYear]) : matchedCls?.yearLevel ?? 'SY'),
            semester: overrideCls?.semester ?? ((iSem >= 0 && row[iSem]) ? row[iSem].trim() : matchedCls?.semester ?? 'Sem IV'),
            division,
            subjectCode,
            subjectName: (iName >= 0 ? row[iName] : '')?.trim() || matchedSub?.name || subjectCode,
            type,
            labBatch: type === 'Lab' ? (iBatch >= 0 ? row[iBatch] : '')?.trim().toUpperCase() || undefined : undefined,
            room: (iRoom >= 0 ? row[iRoom] : '')?.trim() || matchedCls?.room || 'LH-204',
            facultyName: (iFac >= 0 ? row[iFac] : '')?.trim() || matchedSub?.facultyName || 'Ms. Shwetali Tanaji Lohar',
            valid: Boolean(subjectCode && division),
          };
        })
        .filter((r) => r.subjectCode || r.subjectName);

      setUploadedFileName(file.name);
      setPreviewRows(parsed);
      pushToast(`Parsed ${parsed.length} timetable slots from ${file.name}.`, 'info');
    } catch {
      pushToast('Could not read timetable file. Please use the provided .xlsx template.', 'danger');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = () => {
    const valid = previewRows.filter((r) => r.valid);
    if (valid.length === 0) {
      pushToast('No valid timetable slots to import.', 'warning');
      return;
    }
    const replaceDiv =
      replaceMode === 'replace-all'
        ? 'ALL'
        : replaceMode === 'replace-division'
          ? targetDivisionOverride || valid[0].division
          : null;

    bulkImportTimetable(
      valid.map(({ valid: _v, ...rest }) => rest),
      { replaceDivision: replaceDiv },
    );
    setPreviewRows([]);
    setUploadedFileName('');
    setUploadOpen(false);
  };

  const filterMeta = [
    `View: ${perspective === 'all' ? 'All Slots' : `${perspective.toUpperCase()} Wise`}`,
    `Scope: ${isAllDepts ? 'All Departments' : department}`,
    `Year: ${yearFilter}`,
    `Sem: ${semesterFilter}`,
    `Division: ${divisionFilter}`,
    subjectFilter !== 'All' ? `Subject: ${subjectFilter}` : '',
    facultyFilter !== 'All' ? `Faculty: ${facultyFilter}` : '',
    typeFilter !== 'All' ? `Type: ${typeFilter}` : '',
    labBatchFilter !== 'All' ? `Batch: ${labBatchFilter}` : '',
    dayFilter !== 'All' ? `Day: ${dayFilter}` : '',
  ].filter(Boolean);

  const exportSlotsExcel = (titleLabel: string, slotsToExport: TimetableSlot[], fileSlug: string) => {
    downloadExcelXlsx(
      fileSlug,
      'Timetable',
      titleLabel,
      ['Day', 'Start Time', 'End Time', 'Year', 'Semester', 'Class / Division', 'Subject Code', 'Subject Name', 'Type', 'Lab Batch', 'Room', 'Faculty'],
      slotsToExport.map((s) => [
        s.day,
        s.time,
        s.endTime ?? '',
        s.yearLevel ?? '',
        s.semester ?? '',
        s.division,
        s.subjectCode,
        s.subjectName,
        s.type,
        s.labBatch ?? '-',
        s.room,
        s.facultyName,
      ]),
      filterMeta,
    );
    pushToast(`Exported "${titleLabel}" as Excel (.xlsx).`, 'success');
  };

  const exportSlotsPdf = (titleLabel: string, slotsToExport: TimetableSlot[], fileSlug: string) => {
    downloadPdfReport(
      fileSlug,
      titleLabel,
      ['Day', 'Time', 'Class / Division', 'Subject', 'Type / Batch', 'Room', 'Faculty'],
      slotsToExport.map((s) => [
        s.day,
        s.endTime ? `${s.time} - ${s.endTime}` : s.time,
        s.division,
        `${s.subjectCode} • ${s.subjectName}`,
        s.labBatch ? `${s.type} (${s.labBatch})` : s.type,
        s.room,
        s.facultyName,
      ]),
      filterMeta,
      [
        { label: 'Total Slots', value: String(slotsToExport.length) },
        { label: 'Lectures', value: String(slotsToExport.filter((s) => s.type === 'Lecture').length) },
        { label: 'Labs', value: String(slotsToExport.filter((s) => s.type === 'Lab').length) },
        { label: 'Divisions', value: String(new Set(slotsToExport.map((s) => s.division)).size) },
      ],
    );
    pushToast(`Exported "${titleLabel}" as PDF.`, 'success');
  };

  const handleExportExcel = () => {
    const scopeTitle = `${isAllDepts ? 'Institute' : department} Timetable (${perspective === 'all' ? 'All' : `${perspective[0].toUpperCase()}${perspective.slice(1)} Wise`})`;
    exportSlotsExcel(
      scopeTitle,
      filteredSlots,
      `amg-${isAllDepts ? 'institute' : department.toLowerCase()}-timetable-${perspective}`,
    );
  };

  const handleExportPdf = () => {
    const scopeTitle = `${isAllDepts ? 'Institute' : department} Weekly Timetable (${perspective === 'all' ? 'All' : `${perspective[0].toUpperCase()}${perspective.slice(1)} Wise`})`;
    exportSlotsPdf(
      scopeTitle,
      filteredSlots,
      `amg-${isAllDepts ? 'institute' : department.toLowerCase()}-timetable-${perspective}`,
    );
  };

  return (
    <div className="flex flex-col gap-5 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[24px] font-bold text-on-surface">
            {isAllDepts ? 'Institute Timetable Management' : `${department} Timetable Management`}
          </h1>
          <p className="text-[14px] text-on-surface-muted mt-0.5">
            View faculty-wise, class-wise, subject-wise, division-wise, or lab-wise schedules with multi-filters and Excel/PDF export.
          </p>
        </div>
        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownloadTemplate()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-on-surface text-[13px] font-semibold hover:bg-surface-subtle"
            >
              <Download className="w-4 h-4 text-secondary" />
              <span>1-Week Template (.xlsx)</span>
            </button>
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-primary text-on-primary text-[13px] font-semibold hover:bg-primary-hover"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Timetable Excel</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingSlot(null);
                setSlotModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
            >
              <Plus className="w-4 h-4" />
              <span>Add Timetable Slot</span>
            </button>
          </div>
        )}
      </div>

      {/* Odd & Even Semester Complete 1-Week Testing Cohorts */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            semLabel: 'Even Semester • Sem IV',
            division: 'SY CSE • Div A',
            year: 'SY' as YearLevel,
            subject: 'CS301 • Data Structures (12 Completed Lectures)',
            students: state.students.filter((s) => s.classLabel === 'SY CSE' && s.division === 'Div A').length,
            slots: state.timetable.filter((t) => t.division === 'SY CSE • Div A').length,
          },
          {
            semLabel: 'Odd Semester • Sem V',
            division: 'TY CSE • Div A',
            year: 'TY' as YearLevel,
            subject: 'CS501 • Design & Analysis of Algorithms (12 Completed Lectures)',
            students: state.students.filter((s) => s.classLabel === 'TY CSE' && s.division === 'Div A').length,
            slots: state.timetable.filter((t) => t.division === 'TY CSE • Div A').length,
          },
        ].map((cohort) => {
          const active = divisionFilter === cohort.division;
          return (
            <div
              key={cohort.division}
              className={`rounded-md border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                active ? 'bg-secondary/10 border-secondary' : 'bg-surface border-border'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setYearFilter(active ? 'All' : cohort.year);
                  setDivisionFilter(active ? 'All' : cohort.division);
                  setViewMode('grid');
                }}
                className="text-left min-w-0"
              >
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <StatusBadge tone={cohort.semLabel.startsWith('Even') ? 'secondary' : 'primary'}>
                    {cohort.semLabel}
                  </StatusBadge>
                  <span className="text-[12px] font-mono text-on-surface-muted">
                    {cohort.students} Students • {cohort.slots} Weekly Slots
                  </span>
                </div>
                <p className="font-title text-[15px] font-semibold text-on-surface">
                  {cohort.division}
                </p>
                <p className="text-[12px] text-on-surface-muted truncate">{cohort.subject}</p>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadTemplate(cohort.division)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold text-on-surface hover:bg-surface-subtle shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-secondary" />
                <span>{cohort.division.split('•')[0].trim()} .xlsx</span>
              </button>
            </div>
          );
        })}
      </section>

      {/* Perspective Tabs: Faculty / Class / Subject / Division / Lab Wise */}
      <section className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-border rounded-md p-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'All Timetable' },
              { id: 'faculty', label: 'Faculty Wise' },
              { id: 'class', label: 'Class Wise' },
              { id: 'division', label: 'Division Wise' },
              { id: 'subject', label: 'Subject Wise' },
              { id: 'lab', label: 'Lab Wise' },
            ] as { id: TimetablePerspective; label: string }[]
          ).map((item) => {
            const active = perspective === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPerspective(item.id);
                  if (item.id !== 'all') setViewMode('grouped');
                  else setViewMode('grid');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-[12px] font-semibold border transition-colors ${
                  active
                    ? 'bg-secondary text-on-secondary border-secondary'
                    : 'bg-surface border-border-strong text-on-surface hover:bg-surface-subtle'
                }`}
              >
                {item.id === 'lab' && <FlaskConical className="w-3.5 h-3.5" />}
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded border border-border-strong overflow-hidden">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-semibold ${
                viewMode === 'grid' ? 'bg-primary text-on-primary' : 'bg-surface text-on-surface hover:bg-surface-subtle'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" /> Grid
            </button>
            {perspective !== 'all' && (
              <button
                type="button"
                onClick={() => setViewMode('grouped')}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-semibold border-l border-border-strong ${
                  viewMode === 'grouped' ? 'bg-primary text-on-primary' : 'bg-surface text-on-surface hover:bg-surface-subtle'
                }`}
              >
                <Layers className="w-3.5 h-3.5" /> Grouped
              </button>
            )}
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[12px] font-semibold border-l border-border-strong ${
                viewMode === 'table' ? 'bg-primary text-on-primary' : 'bg-surface text-on-surface hover:bg-surface-subtle'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" /> List
            </button>
          </div>
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-success" /> Excel
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
          >
            <FileText className="w-3.5 h-3.5 text-danger" /> PDF
          </button>
        </div>
      </section>

      {/* Multiple Filter Options */}
      <section className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col gap-3">
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-8 gap-2.5">
          <select
            aria-label="Filter timetable by year"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value as 'All' | YearLevel)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[12px]"
          >
            <option value="All">All Years</option>
            <option value="FY">FY</option>
            <option value="SY">SY</option>
            <option value="TY">TY</option>
            <option value="BTech">BTech</option>
          </select>
          <select
            aria-label="Filter timetable by semester"
            value={semesterFilter}
            onChange={(e) => setSemesterFilter(e.target.value)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[12px]"
          >
            <option value="All">All Semesters</option>
            {allSemesters.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Filter timetable by class division"
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[12px]"
          >
            <option value="All">All Classes / Divs</option>
            {allDivisions.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            aria-label="Filter timetable by subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[12px]"
          >
            <option value="All">All Subjects</option>
            {allSubjects.map(([code, name]) => (
              <option key={code} value={code}>{code} — {name}</option>
            ))}
          </select>
          <select
            aria-label="Filter timetable by faculty"
            value={facultyFilter}
            onChange={(e) => setFacultyFilter(e.target.value)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[12px]"
          >
            <option value="All">All Faculty</option>
            {allFacultyNames.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
          <select
            aria-label="Filter timetable by session type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'All' | 'Lecture' | 'Lab')}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[12px]"
          >
            <option value="All">Lecture &amp; Lab</option>
            <option value="Lecture">Lecture Only</option>
            <option value="Lab">Lab Only</option>
          </select>
          <select
            aria-label="Filter timetable by lab batch"
            value={labBatchFilter}
            onChange={(e) => setLabBatchFilter(e.target.value)}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[12px]"
          >
            <option value="All">All Batches</option>
            {allBatches.map((b) => (
              <option key={b} value={b}>Batch {b}</option>
            ))}
          </select>
          <select
            aria-label="Filter timetable by day"
            value={dayFilter}
            onChange={(e) => setDayFilter(e.target.value as 'All' | TimetableSlot['day'])}
            className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[12px]"
          >
            <option value="All">All Days</option>
            {DAYS.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-on-surface-muted pt-1 border-t border-border">
          <span>
            Showing <strong className="text-on-surface">{filteredSlots.length}</strong> scheduled slots ({filteredSlots.filter((s) => s.type === 'Lecture').length} Lectures • {filteredSlots.filter((s) => s.type === 'Lab').length} Labs)
          </span>
          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-strong bg-surface text-on-surface font-semibold hover:bg-surface-subtle"
            >
              <RotateCcw className="w-3 h-3" /> Reset Filters ({activeFiltersCount})
            </button>
          )}
        </div>
      </section>

      {/* Drag-and-Drop Timetable CMS Bar */}
      {!readOnly && (
        <section className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-md border border-border bg-surface shadow-sm">
          <div className="flex flex-wrap items-center gap-2.5 text-[12px]">
            <button
              type="button"
              onClick={() => {
                setCmsEnabled((prev) => !prev);
                setSelectedSwapId(null);
                setDraggingId(null);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded font-semibold border transition-colors ${
                cmsEnabled
                  ? 'bg-secondary/10 border-secondary text-secondary'
                  : 'bg-surface-subtle border-border-strong text-on-surface-muted'
              }`}
            >
              {cmsEnabled ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{cmsEnabled ? 'Swap CMS Enabled' : 'Swap CMS Locked'}</span>
            </button>
            <span className="text-on-surface-muted">
              {cmsEnabled
                ? 'Drag any lecture or practical card onto another to swap, drop onto an empty slot to move, or use the swap icon.'
                : 'Editing is locked. Unlock to drag, drop, or swap lectures and practicals.'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setClashesModalOpen(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[12px] font-semibold border transition-colors ${
                allClashes.length === 0
                  ? 'bg-success-container/50 border-success/40 text-success'
                  : 'bg-danger-container/50 border-danger/40 text-danger hover:bg-danger-container'
              }`}
            >
              {allClashes.length === 0 ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              <span>
                {allClashes.length} {allClashes.length === 1 ? 'Clash' : 'Clashes'}
              </span>
            </button>
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold text-on-surface hover:bg-surface-subtle disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo{undoStack.length > 0 ? ` (${undoStack.length})` : ''}</span>
            </button>
          </div>
        </section>
      )}

      {/* Active Click-to-Swap Banner */}
      {canEditCms && selectedSwapSlot && (
        <section className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-md border border-secondary bg-secondary/10 text-[12px]">
          <div className="flex items-center gap-2 text-on-surface min-w-0">
            <ArrowLeftRight className="w-4 h-4 text-secondary shrink-0" />
            <span className="truncate">
              Swapping{' '}
              <strong className="font-mono text-secondary">{selectedSwapSlot.subjectCode}</strong>{' '}
              ({selectedSwapSlot.subjectName} • {selectedSwapSlot.day} {selectedSwapSlot.time} •{' '}
              {selectedSwapSlot.division}) — click any other lecture/practical to <strong>swap</strong> or an empty slot to <strong>move</strong>.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedSwapId(null)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-secondary/40 bg-surface text-on-surface font-semibold hover:bg-surface-subtle shrink-0"
          >
            <X className="w-3.5 h-3.5" /> Cancel
          </button>
        </section>
      )}

      {/* Grouped View (Faculty / Class / Division / Subject / Lab Wise) */}
      {viewMode === 'grouped' && perspective !== 'all' ? (
        <section className="flex flex-col gap-4">
          {groupedEntries.length === 0 ? (
            <div className="bg-surface border border-border rounded-md p-10 text-center text-[13px] text-on-surface-muted">
              No timetable slots match the selected filters.
            </div>
          ) : (
            groupedEntries.map(([groupKey, group]) => {
              const lectureCount = group.slots.filter((s) => s.type === 'Lecture').length;
              const labCount = group.slots.filter((s) => s.type === 'Lab').length;
              const slug = `amg-tt-${perspective}-${groupKey.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
              return (
                <article key={groupKey} className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
                  <div className="px-4 py-3 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-headline text-[16px] font-semibold text-on-surface truncate">
                        {group.label}
                      </h2>
                      <p className="text-[12px] text-on-surface-muted truncate">
                        {group.subtitle} • {group.slots.length} slots ({lectureCount} Lectures, {labCount} Labs)
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => exportSlotsExcel(`${group.label} — Timetable`, group.slots, slug)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-strong bg-surface text-[11px] font-semibold hover:bg-surface-subtle"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5 text-success" /> Excel
                      </button>
                      <button
                        type="button"
                        onClick={() => exportSlotsPdf(`${group.label} — Timetable`, group.slots, slug)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-strong bg-surface text-[11px] font-semibold hover:bg-surface-subtle"
                      >
                        <FileText className="w-3.5 h-3.5 text-danger" /> PDF
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-[12px]">
                      <thead className="border-b border-border text-on-surface-muted font-semibold bg-background/60">
                        <tr>
                          <th className="px-4 py-2">Day</th>
                          <th className="px-4 py-2">Time</th>
                          <th className="px-4 py-2">Class / Division</th>
                          <th className="px-4 py-2">Subject</th>
                          <th className="px-4 py-2">Type / Batch</th>
                          <th className="px-4 py-2">Room</th>
                          <th className="px-4 py-2">Faculty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {group.slots.map((slot) => {
                          const isSwapSource = selectedSwapId === slot.id;
                          const isDragging = draggingId === slot.id;
                          const isDropHover = hoverCardId === slot.id && draggingId && draggingId !== slot.id;
                          const previewHasConflict =
                            isDropHover && draggingId ? computeSwapConflicts(draggingId, slot.id).length > 0 : false;
                          return (
                            <tr
                              key={slot.id}
                              draggable={canEditCms}
                              onDragStart={(e) => {
                                if (!canEditCms) return;
                                e.dataTransfer.setData('text/plain', slot.id);
                                e.dataTransfer.effectAllowed = 'move';
                                setDraggingId(slot.id);
                                setSelectedSwapId(null);
                              }}
                              onDragEnd={() => {
                                setDraggingId(null);
                                setHoverCardId(null);
                              }}
                              onDragOver={(e) => {
                                if (!canEditCms || !draggingId || draggingId === slot.id) return;
                                e.preventDefault();
                                e.dataTransfer.dropEffect = 'move';
                                setHoverCardId(slot.id);
                              }}
                              onDragLeave={() => {
                                if (hoverCardId === slot.id) setHoverCardId(null);
                              }}
                              onDrop={(e) => {
                                if (!canEditCms) return;
                                e.preventDefault();
                                const srcId = e.dataTransfer.getData('text/plain') || draggingId;
                                if (srcId && srcId !== slot.id) attemptSwap(srcId, slot.id);
                              }}
                              onClick={() => {
                                if (readOnly) return;
                                if (canEditCms && selectedSwapId) {
                                  if (selectedSwapId === slot.id) setSelectedSwapId(null);
                                  else attemptSwap(selectedSwapId, slot.id);
                                  return;
                                }
                                setEditingSlot(slot);
                                setSlotDefaults(null);
                                setSlotModalOpen(true);
                              }}
                              className={`transition-colors ${readOnly ? '' : 'cursor-pointer'} ${
                                isDragging
                                  ? 'opacity-40'
                                  : isDropHover
                                    ? previewHasConflict
                                      ? 'bg-danger-container/40 ring-2 ring-inset ring-danger'
                                      : 'bg-secondary/15 ring-2 ring-inset ring-secondary'
                                    : isSwapSource
                                      ? 'bg-secondary/10 ring-2 ring-inset ring-secondary'
                                      : readOnly
                                        ? ''
                                        : 'hover:bg-background'
                              }`}
                            >
                              <td className="px-4 py-2 font-semibold whitespace-nowrap">
                                <span className="inline-flex items-center gap-1.5">
                                  {canEditCms && (
                                    <GripVertical className="w-3.5 h-3.5 text-on-surface-muted/70 cursor-grab shrink-0" />
                                  )}
                                  {slot.day}
                                </span>
                              </td>
                              <td className="px-4 py-2 font-mono whitespace-nowrap">
                                {slot.endTime ? `${slot.time} – ${slot.endTime}` : slot.time}
                              </td>
                              <td className="px-4 py-2 whitespace-nowrap">{slot.division}</td>
                              <td className="px-4 py-2">
                                <span className="font-mono font-semibold text-secondary mr-1.5">{slot.subjectCode}</span>
                                {slot.subjectName}
                              </td>
                              <td className="px-4 py-2 whitespace-nowrap">
                                <StatusBadge tone={slot.type === 'Lab' ? 'secondary' : 'primary'}>
                                  {slot.labBatch ? `${slot.type} • ${slot.labBatch}` : slot.type}
                                </StatusBadge>
                              </td>
                              <td className="px-4 py-2 font-mono whitespace-nowrap">{slot.room}</td>
                              <td className="px-4 py-2 whitespace-nowrap">
                                <div className="flex items-center justify-between gap-2">
                                  <span>{slot.facultyName}</span>
                                  {canEditCms && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (selectedSwapId && selectedSwapId !== slot.id) {
                                          attemptSwap(selectedSwapId, slot.id);
                                        } else {
                                          setSelectedSwapId(selectedSwapId === slot.id ? null : slot.id);
                                        }
                                      }}
                                      title={isSwapSource ? 'Cancel swap selection' : 'Pick to swap'}
                                      aria-label={isSwapSource ? 'Cancel swap selection' : `Swap ${slot.subjectCode}`}
                                      className={`p-1 rounded border transition-colors ${
                                        isSwapSource
                                          ? 'bg-secondary text-on-secondary border-secondary'
                                          : 'border-border text-on-surface-muted hover:text-secondary hover:bg-surface-subtle'
                                      }`}
                                    >
                                      <ArrowLeftRight className="w-3 h-3" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </article>
              );
            })
          )}
        </section>
      ) : viewMode === 'grid' ? (
        <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-[12px]">
              <thead>
                <tr className="bg-surface-subtle border-b border-border text-on-surface-muted font-semibold">
                  <th className="px-3 py-2.5 text-left w-24 border-r border-border">Time</th>
                  {DAYS.map((day) => (
                    <th key={day} className="px-3 py-2.5 text-left border-r border-border last:border-r-0">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {gridTimes.map((row) => {
                  if (row.breakLabel) {
                    return (
                      <tr key={row.start} className="bg-surface-subtle">
                        <td className="px-3 py-2 font-mono font-semibold text-on-surface-muted border-r border-border whitespace-nowrap">
                          {row.label}
                        </td>
                        <td
                          colSpan={DAYS.length}
                          className="px-3 py-2 text-center font-semibold tracking-wide text-[11px] uppercase text-on-surface-muted"
                        >
                          {row.breakLabel}
                        </td>
                      </tr>
                    );
                  }
                  return (
                    <tr key={row.start} className="align-top">
                      <td className="px-3 py-3 font-mono font-semibold text-on-surface-muted bg-surface-subtle/50 border-r border-border whitespace-nowrap">
                        {row.label}
                      </td>
                      {DAYS.map((day) => {
                        const direct = filteredSlots.filter((s) => s.day === day && s.time === row.start);
                        const continuingLabs =
                          row.start === '03:15 PM'
                            ? filteredSlots.filter(
                                (s) => s.day === day && s.time === '02:15 PM' && s.endTime === '04:15 PM',
                              )
                            : [];
                        const matches = [
                          ...direct.map((slot) => ({ slot, isCont: false })),
                          ...continuingLabs.map((slot) => ({ slot, isCont: true })),
                        ];
                        const cellKey = `${day}|${row.start}`;
                        const activeDragSource = draggingId || selectedSwapId;
                        const isCellHovered = hoverCellKey === cellKey && Boolean(draggingId);
                        const cellMoveConflicts =
                          isCellHovered && draggingId
                            ? computeMoveConflicts(draggingId, day, row.start)
                            : [];
                        const isEmptyDropZone = matches.length === 0;
                        const rowEndTime = row.end;

                        return (
                          <td
                            key={day}
                            onDragOver={(e) => {
                              if (!canEditCms || !draggingId) return;
                              e.preventDefault();
                              e.dataTransfer.dropEffect = 'move';
                              if (hoverCellKey !== cellKey) setHoverCellKey(cellKey);
                            }}
                            onDragLeave={(e) => {
                              if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                if (hoverCellKey === cellKey) setHoverCellKey(null);
                              }
                            }}
                            onDrop={(e) => {
                              if (!canEditCms) return;
                              e.preventDefault();
                              const srcId = e.dataTransfer.getData('text/plain') || draggingId;
                              if (!srcId) return;
                              // If dropped on an empty cell, move directly; if dropped on a cell with 1 card, swap with it
                              const singleTarget = direct.length === 1 ? direct[0] : null;
                              if (isEmptyDropZone) {
                                attemptMove(srcId, day, row.start, rowEndTime);
                              } else if (singleTarget && singleTarget.id !== srcId) {
                                attemptSwap(srcId, singleTarget.id);
                              } else {
                                attemptMove(srcId, day, row.start, rowEndTime);
                              }
                            }}
                            className={`group p-2 border-r border-border last:border-r-0 min-w-[148px] transition-colors ${
                              isCellHovered
                                ? cellMoveConflicts.length > 0 && isEmptyDropZone
                                  ? 'bg-danger-container/35 ring-2 ring-inset ring-danger'
                                  : 'bg-secondary/10 ring-2 ring-inset ring-secondary/70'
                                : ''
                            }`}
                          >
                            <div className="flex flex-col gap-1.5 min-h-[68px]">
                              {matches.map(({ slot, isCont }) => {
                                const isDragging = draggingId === slot.id && !isCont;
                                const isSwapSource = selectedSwapId === slot.id && !isCont;
                                const isCardHover =
                                  !isCont && hoverCardId === slot.id && Boolean(draggingId) && draggingId !== slot.id;
                                const cardSwapConflicts =
                                  isCardHover && draggingId ? computeSwapConflicts(draggingId, slot.id) : [];

                                return (
                                  <div
                                    key={`${slot.id}-${isCont ? 'cont' : 'start'}`}
                                    draggable={canEditCms && !isCont}
                                    onDragStart={(e) => {
                                      if (!canEditCms || isCont) return;
                                      e.stopPropagation();
                                      e.dataTransfer.setData('text/plain', slot.id);
                                      e.dataTransfer.effectAllowed = 'move';
                                      setDraggingId(slot.id);
                                      setSelectedSwapId(null);
                                    }}
                                    onDragEnd={() => {
                                      setDraggingId(null);
                                      setHoverCellKey(null);
                                      setHoverCardId(null);
                                    }}
                                    onDragOver={(e) => {
                                      if (!canEditCms || isCont || !draggingId || draggingId === slot.id) return;
                                      e.preventDefault();
                                      e.stopPropagation();
                                      e.dataTransfer.dropEffect = 'move';
                                      if (hoverCardId !== slot.id) setHoverCardId(slot.id);
                                    }}
                                    onDragLeave={() => {
                                      if (hoverCardId === slot.id) setHoverCardId(null);
                                    }}
                                    onDrop={(e) => {
                                      if (!canEditCms || isCont) return;
                                      e.preventDefault();
                                      e.stopPropagation();
                                      const srcId = e.dataTransfer.getData('text/plain') || draggingId;
                                      if (srcId && srcId !== slot.id) attemptSwap(srcId, slot.id);
                                    }}
                                    onClick={() => {
                                      if (readOnly || isCont) return;
                                      if (canEditCms && selectedSwapId) {
                                        if (selectedSwapId === slot.id) setSelectedSwapId(null);
                                        else attemptSwap(selectedSwapId, slot.id);
                                        return;
                                      }
                                      setEditingSlot(slot);
                                      setSlotDefaults(null);
                                      setSlotModalOpen(true);
                                    }}
                                    className={`relative w-full text-left p-2 rounded border transition-all ${
                                      isDragging
                                        ? 'opacity-40 scale-[0.97] ring-2 ring-secondary border-secondary'
                                        : isCardHover
                                          ? cardSwapConflicts.length > 0
                                            ? 'bg-danger-container/40 border-danger ring-2 ring-danger'
                                            : 'bg-secondary/20 border-secondary ring-2 ring-secondary'
                                          : isSwapSource
                                            ? 'bg-secondary/20 border-secondary ring-2 ring-secondary shadow-sm'
                                            : slot.type === 'Lab'
                                              ? isCont
                                                ? 'bg-secondary/5 border-dashed border-secondary/40 opacity-85'
                                                : 'bg-secondary/10 border-secondary/30 hover:bg-secondary/20'
                                              : 'bg-primary/5 border-border hover:bg-surface-subtle'
                                    } ${canEditCms && !isCont ? 'cursor-grab active:cursor-grabbing' : !readOnly && !isCont ? 'cursor-pointer' : ''}`}
                                  >
                                    {isCardHover && (
                                      <div
                                        className={`mb-1 px-1.5 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 ${
                                          cardSwapConflicts.length > 0
                                            ? 'bg-danger text-white'
                                            : 'bg-secondary text-on-secondary'
                                        }`}
                                      >
                                        {cardSwapConflicts.length > 0 ? (
                                          <>
                                            <AlertTriangle className="w-2.5 h-2.5" />
                                            <span>{cardSwapConflicts.length} clash{cardSwapConflicts.length > 1 ? 'es' : ''} on swap</span>
                                          </>
                                        ) : (
                                          <>
                                            <ArrowLeftRight className="w-2.5 h-2.5" />
                                            <span>Drop to swap</span>
                                          </>
                                        )}
                                      </div>
                                    )}
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="inline-flex items-center gap-0.5 font-mono font-bold text-secondary min-w-0">
                                        {canEditCms && !isCont && (
                                          <GripVertical className="w-3 h-3 text-on-surface-muted/70 shrink-0 -ml-0.5" />
                                        )}
                                        <span className="truncate">{slot.subjectCode}</span>
                                      </span>
                                      <span className="text-[10px] font-semibold text-on-surface-muted shrink-0">
                                        {isCont
                                          ? 'Cont. Lab'
                                          : slot.labBatch
                                            ? `${slot.type} ${slot.labBatch}`
                                            : slot.type}
                                      </span>
                                    </div>
                                    <p className="font-semibold text-on-surface leading-snug mt-0.5 truncate">
                                      {slot.subjectName}
                                    </p>
                                    <p className="text-[11px] text-on-surface-muted truncate">{slot.division}</p>
                                    <p className="text-[10px] font-mono text-on-surface-muted mt-0.5 truncate">
                                      {slot.room} • {slot.facultyName}
                                    </p>
                                    {canEditCms && !isCont && (
                                      <div className="mt-1.5 pt-1 border-t border-border/60 flex items-center justify-end gap-1">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            if (selectedSwapId && selectedSwapId !== slot.id) {
                                              attemptSwap(selectedSwapId, slot.id);
                                            } else {
                                              setSelectedSwapId(selectedSwapId === slot.id ? null : slot.id);
                                            }
                                          }}
                                          title={
                                            isSwapSource
                                              ? 'Cancel swap'
                                              : selectedSwapId
                                                ? 'Swap with selected slot'
                                                : 'Pick to swap'
                                          }
                                          aria-label={`Swap ${slot.subjectCode}`}
                                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                                            isSwapSource
                                              ? 'bg-secondary text-on-secondary border-secondary'
                                              : selectedSwapId
                                                ? 'bg-secondary/15 text-secondary border-secondary/50 hover:bg-secondary/25'
                                                : 'bg-surface border-border text-on-surface-muted hover:text-secondary hover:border-secondary/40'
                                          }`}
                                        >
                                          <ArrowLeftRight className="w-2.5 h-2.5" />
                                          <span>{isSwapSource ? 'Selected' : 'Swap'}</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setEditingSlot(slot);
                                            setSlotDefaults(null);
                                            setSlotModalOpen(true);
                                          }}
                                          aria-label={`Edit ${slot.subjectCode}`}
                                          className="p-0.5 rounded bg-surface border border-border text-on-surface-muted hover:text-primary hover:border-primary/40"
                                        >
                                          <Pencil className="w-2.5 h-2.5" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}

                              {/* Empty Slot Drop Target & Quick Add */}
                              {canEditCms && isEmptyDropZone && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (selectedSwapId) {
                                      attemptMove(selectedSwapId, day, row.start, rowEndTime);
                                    } else {
                                      openQuickAdd(day, row.start, rowEndTime);
                                    }
                                  }}
                                  className={`flex-1 min-h-[60px] rounded border border-dashed flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                                    isCellHovered
                                      ? cellMoveConflicts.length > 0
                                        ? 'border-danger text-danger bg-danger-container/20'
                                        : 'border-secondary text-secondary bg-secondary/10'
                                      : activeDragSource
                                        ? 'border-secondary/50 text-secondary bg-secondary/5 hover:bg-secondary/15'
                                        : 'border-transparent text-on-surface-muted/0 group-hover:border-border-strong group-hover:text-on-surface-muted hover:!border-secondary hover:!text-secondary hover:!bg-secondary/5'
                                  }`}
                                >
                                  {isCellHovered && cellMoveConflicts.length > 0 ? (
                                    <>
                                      <AlertTriangle className="w-3.5 h-3.5" />
                                      <span>{cellMoveConflicts.length} clash</span>
                                    </>
                                  ) : activeDragSource ? (
                                    <>
                                      <ArrowLeftRight className="w-3.5 h-3.5" />
                                      <span>Move here</span>
                                    </>
                                  ) : (
                                    <>
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>Add Slot</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="bg-surface-subtle border-b border-border text-[12px] font-semibold text-on-surface-muted">
                  <th className="px-4 py-3">Day</th>
                  <th className="px-4 py-3">Time</th>
                  <th className="px-4 py-3">Class / Division</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Type / Batch</th>
                  <th className="px-4 py-3">Room</th>
                  <th className="px-4 py-3">Faculty</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredSlots.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-on-surface-muted">
                      No timetable slots match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredSlots.map((slot) => (
                    <tr key={slot.id} className="hover:bg-background">
                      <td className="px-4 py-3 font-semibold">{slot.day}</td>
                      <td className="px-4 py-3 font-mono text-[12px] whitespace-nowrap">
                        {slot.endTime ? `${slot.time} – ${slot.endTime}` : slot.time}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-medium text-on-surface">{slot.division}</span>
                        {(slot.yearLevel || slot.semester) && (
                          <span className="block text-[11px] text-on-surface-muted">
                            {[slot.yearLevel, slot.semester].filter(Boolean).join(' • ')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-secondary font-semibold mr-1.5">{slot.subjectCode}</span>
                        {slot.subjectName}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge tone={slot.type === 'Lab' ? 'secondary' : 'primary'}>
                          {slot.labBatch ? `${slot.type} • ${slot.labBatch}` : slot.type}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 font-mono text-[12px] whitespace-nowrap">{slot.room}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{slot.facultyName}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSlot(slot);
                              setSlotModalOpen(true);
                            }}
                            aria-label={`Edit ${slot.subjectCode}`}
                            className="p-1.5 rounded border border-border text-on-surface-muted hover:text-secondary hover:bg-surface-subtle"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTimetableSlot(slot.id)}
                            aria-label={`Delete ${slot.subjectCode}`}
                            className="p-1.5 rounded border border-border text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Upload Timetable Excel Modal */}
      <Modal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Upload Timetable (Excel / CSV)"
        subtitle="Upload schedules for one or multiple divisions using the Excel template."
        maxWidth="max-w-5xl"
      >
        <div className="flex flex-col gap-4">
          <div className="bg-surface-subtle border border-border rounded-md p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-on-surface-muted">
                Default / Override Class Division (optional)
              </span>
              <select
                value={targetDivisionOverride}
                onChange={(e) => setTargetDivisionOverride(e.target.value)}
                className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
              >
                <option value="">Use Division column from Excel</option>
                {deptClasses.map((c) => (
                  <option key={c.id} value={c.name}>
                    Assign all rows to: {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-semibold text-on-surface-muted">Import Mode</span>
              <select
                value={replaceMode}
                onChange={(e) =>
                  setReplaceMode(e.target.value as 'append' | 'replace-division' | 'replace-all')
                }
                className="px-2.5 py-2 rounded border border-border-strong bg-surface text-[13px]"
              >
                <option value="append">Append to existing timetable</option>
                <option value="replace-division">Replace timetable for selected division</option>
                <option value="replace-all">Replace entire timetable</option>
              </select>
            </label>
          </div>

          <div className="border-2 border-dashed border-border-strong rounded-md p-5 flex flex-col sm:flex-row items-center justify-between gap-4 bg-background">
            <div>
              <p className="text-[13px] font-semibold text-on-surface">
                Select Timetable Excel File (.xlsx / .xls / .csv)
              </p>
              <p className="text-[12px] text-on-surface-muted mt-0.5">
                {uploadedFileName
                  ? `Loaded: ${uploadedFileName} (${previewRows.length} rows)`
                  : 'Columns: Day, StartTime, EndTime, Year, Semester, ClassDivision, SubjectCode, SubjectName, Type, LabBatch, Room, FacultyName.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleDownloadTemplate()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
              >
                <Download className="w-3.5 h-3.5" /> 1-Week Template
              </button>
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
            </div>
          </div>

          {previewRows.length > 0 && (
            <div className="border border-border rounded-md overflow-hidden">
              <div className="bg-surface-subtle px-4 py-2 border-b border-border flex items-center justify-between text-[12px]">
                <span className="font-semibold text-on-surface">
                  Preview ({previewRows.filter((r) => r.valid).length} valid slots)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewRows([]);
                    setUploadedFileName('');
                  }}
                  className="text-danger font-semibold hover:underline"
                >
                  Clear
                </button>
              </div>
              <div className="max-h-64 overflow-auto">
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead className="bg-surface sticky top-0 border-b border-border text-on-surface-muted">
                    <tr>
                      <th className="px-3 py-2">Day</th>
                      <th className="px-3 py-2">Time</th>
                      <th className="px-3 py-2">Division</th>
                      <th className="px-3 py-2">Subject</th>
                      <th className="px-3 py-2">Type / Batch</th>
                      <th className="px-3 py-2">Room</th>
                      <th className="px-3 py-2">Faculty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {previewRows.map((row, idx) => (
                      <tr key={`${row.day}-${row.subjectCode}-${idx}`} className={row.valid ? '' : 'bg-danger-container/20'}>
                        <td className="px-3 py-2 font-semibold">{row.day}</td>
                        <td className="px-3 py-2 font-mono">{row.endTime ? `${row.time}-${row.endTime}` : row.time}</td>
                        <td className="px-3 py-2">{row.division}</td>
                        <td className="px-3 py-2">
                          <span className="font-mono text-secondary font-semibold mr-1">{row.subjectCode}</span>
                          {row.subjectName}
                        </td>
                        <td className="px-3 py-2">{row.labBatch ? `${row.type} (${row.labBatch})` : row.type}</td>
                        <td className="px-3 py-2 font-mono">{row.room}</td>
                        <td className="px-3 py-2">{row.facultyName}</td>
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
              <Upload className="w-4 h-4" /> Import {previewRows.filter((r) => r.valid).length} Slots
            </button>
          </div>
        </div>
      </Modal>

      {/* Swap / Move Conflict Warning Modal */}
      <Modal
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        title="Schedule Conflict Detected"
        subtitle={
          pendingAction?.mode === 'swap' && pendingAction.targetSlot
            ? `Swapping ${pendingAction.sourceSlot.subjectCode} (${pendingAction.sourceSlot.day} ${pendingAction.sourceSlot.time}) with ${pendingAction.targetSlot.subjectCode} (${pendingAction.targetSlot.day} ${pendingAction.targetSlot.time}) introduces clashes.`
            : pendingAction
              ? `Moving ${pendingAction.sourceSlot.subjectCode} to ${pendingAction.targetDay} ${pendingAction.targetTime} introduces clashes.`
              : ''
        }
        maxWidth="max-w-xl"
      >
        {pendingAction && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 max-h-60 overflow-auto">
              {pendingAction.conflicts.map((clash, idx) => (
                <div
                  key={`${clash.kind}-${clash.day}-${clash.time}-${idx}`}
                  className="p-3 rounded border border-danger/30 bg-danger-container/30 text-[12px]"
                >
                  <div className="flex items-center justify-between gap-2 font-semibold text-danger mb-1">
                    <span className="inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {clash.kind} Clash: {clash.resource}
                    </span>
                    <span className="font-mono">
                      {clash.day} • {clash.time}
                    </span>
                  </div>
                  <p className="text-on-surface">
                    <strong>{clash.a.division}</strong> ({clash.a.subjectCode} — {clash.a.room}) overlaps with{' '}
                    <strong>{clash.b.division}</strong> ({clash.b.subjectCode} — {clash.b.room})
                  </p>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="px-4 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => commitPendingAction(pendingAction)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-danger text-white text-[13px] font-semibold hover:opacity-90"
              >
                <ArrowLeftRight className="w-4 h-4" />
                {pendingAction.mode === 'swap' ? 'Swap Anyway' : 'Move Anyway'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Live Clash Inspector Modal */}
      <Modal
        open={clashesModalOpen}
        onClose={() => setClashesModalOpen(false)}
        title={`Timetable Clashes (${allClashes.length})`}
        subtitle="Real-time faculty and room conflict check across the full institute timetable."
        maxWidth="max-w-2xl"
      >
        {allClashes.length === 0 ? (
          <div className="py-8 text-center flex flex-col items-center gap-2 text-success">
            <CheckCircle2 className="w-8 h-8" />
            <p className="text-[14px] font-semibold text-on-surface">No clashes found</p>
            <p className="text-[12px] text-on-surface-muted">
              Every scheduled lecture and practical across all divisions has a conflict-free faculty member and room.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5 max-h-96 overflow-auto">
            {allClashes.map((clash, idx) => (
              <div
                key={`${clash.kind}-${clash.a.id}-${clash.b.id}-${idx}`}
                className="p-3 rounded border border-danger/30 bg-danger-container/25 text-[12px] flex flex-col gap-1"
              >
                <div className="flex items-center justify-between font-semibold text-danger">
                  <span>{clash.kind} Clash — {clash.resource}</span>
                  <span className="font-mono">{clash.day} • {clash.time}</span>
                </div>
                <p className="text-on-surface">
                  <strong>{clash.a.division}</strong> ({clash.a.subjectCode} • {clash.a.room} • {clash.a.facultyName})
                  {' '}vs{' '}
                  <strong>{clash.b.division}</strong> ({clash.b.subjectCode} • {clash.b.room} • {clash.b.facultyName})
                </p>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <TimetableSlotFormModal
        open={slotModalOpen}
        onClose={() => {
          setSlotModalOpen(false);
          setEditingSlot(null);
          setSlotDefaults(null);
        }}
        initial={editingSlot}
        defaults={slotDefaults}
        subjects={state.subjects}
        classes={state.classes}
        facultyList={state.faculty}
        onSave={(payload) => {
          pushUndoSnapshot();
          if (editingSlot) updateTimetableSlot(editingSlot.id, payload);
          else addTimetableSlot(payload);
        }}
        onDelete={
          editingSlot
            ? () => {
                pushUndoSnapshot();
                deleteTimetableSlot(editingSlot.id);
              }
            : undefined
        }
      />
    </div>
  );
};
