import React, { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Layers,
  Plus,
  Search,
  Shuffle,
  UserPlus,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { downloadExcelXlsx, downloadPdfReport } from '../../utils/exportCsv';
import { Modal, StatusBadge } from './UiPrimitives';
import type { ClassDivision, StudentRecord } from '../../types';

export function studentBelongsToClass(student: StudentRecord, cls: ClassDivision): boolean {
  if (student.department.toLowerCase() !== cls.department.toLowerCase()) return false;
  if (student.division.trim().toLowerCase() !== cls.division.trim().toLowerCase()) return false;
  const classPrefix = cls.name.split('•')[0].trim().toLowerCase();
  if (student.classLabel.trim().toLowerCase() === classPrefix) return true;
  if (cls.yearLevel && student.yearLevel === cls.yearLevel) return true;
  return false;
}

interface LabBatchMapperModalProps {
  open: boolean;
  onClose: () => void;
  division: ClassDivision | null;
  initialBatchFilter?: string;
}

export const LabBatchMapperModal: React.FC<LabBatchMapperModalProps> = ({
  open,
  onClose,
  division,
  initialBatchFilter = 'All',
}) => {
  const { state, applyLabBatchMapping, pushToast } = useCampus();

  const [tab, setTab] = useState<'roster' | 'enroll'>('roster');
  const [batches, setBatches] = useState<string[]>(['B1', 'B2', 'B3']);
  const [newBatchInput, setNewBatchInput] = useState('');

  // Draft map: studentId -> assigned labBatch ('' = Unassigned)
  const [draftMap, setDraftMap] = useState<Record<string, string>>({});
  // Students newly pulled in from other divisions within the department
  const [addedStudentIds, setAddedStudentIds] = useState<string[]>([]);

  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState<string>('All');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBatch, setBulkBatch] = useState<string>('B1');

  // Auto-split controls
  const [splitMode, setSplitMode] = useState<'sequential' | 'round-robin'>('sequential');
  const [splitScope, setSplitScope] = useState<'all' | 'unassigned'>('all');

  // Roll range assign controls
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');
  const [rangeBatch, setRangeBatch] = useState('B1');

  // Enroll tab search
  const [enrollSearch, setEnrollSearch] = useState('');
  const [enrollBatch, setEnrollBatch] = useState('B1');

  const enrolledStudents = useMemo(() => {
    if (!division) return [];
    const addedSet = new Set(addedStudentIds);
    return state.students
      .filter((s) => studentBelongsToClass(s, division) || addedSet.has(s.id))
      .sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
  }, [state.students, division, addedStudentIds]);

  const deptOtherStudents = useMemo(() => {
    if (!division) return [];
    const addedSet = new Set(addedStudentIds);
    return state.students
      .filter(
        (s) =>
          s.department.toLowerCase() === division.department.toLowerCase() &&
          !studentBelongsToClass(s, division) &&
          !addedSet.has(s.id),
      )
      .sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
  }, [state.students, division, addedStudentIds]);

  useEffect(() => {
    if (!open || !division) return;
    const initBatches =
      division.labBatches && division.labBatches.length > 0
        ? division.labBatches.map((b) => b.trim().toUpperCase())
        : ['B1', 'B2', 'B3'];
    setBatches(initBatches);
    setBulkBatch(initBatches[0] ?? 'B1');
    setRangeBatch(initBatches[0] ?? 'B1');
    setEnrollBatch(initBatches[0] ?? 'B1');
    setBatchFilter(initialBatchFilter || 'All');
    setSearch('');
    setEnrollSearch('');
    setSelectedIds([]);
    setAddedStudentIds([]);
    setNewBatchInput('');
    setTab('roster');

    const map: Record<string, string> = {};
    const currentRoster = state.students
      .filter((s) => studentBelongsToClass(s, division))
      .sort((a, b) => a.rollNo.localeCompare(b.rollNo, undefined, { numeric: true }));
    currentRoster.forEach((s) => {
      map[s.id] = (s.labBatch ?? '').trim().toUpperCase();
    });
    setDraftMap(map);
    setRangeFrom(currentRoster[0]?.rollNo ?? '');
    setRangeTo(currentRoster[currentRoster.length - 1]?.rollNo ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, division?.id, initialBatchFilter]);

  const dirtyCount = useMemo(() => {
    if (!division) return 0;
    let count = addedStudentIds.length;
    const originalBatches = (division.labBatches ?? ['B1', 'B2', 'B3']).map((b) =>
      b.trim().toUpperCase(),
    );
    const batchesChanged =
      originalBatches.length !== batches.length ||
      originalBatches.some((b, i) => b !== batches[i]);

    enrolledStudents.forEach((s) => {
      if (addedStudentIds.includes(s.id)) return;
      const orig = (s.labBatch ?? '').trim().toUpperCase();
      const curr = (draftMap[s.id] ?? '').trim().toUpperCase();
      if (orig !== curr) count += 1;
    });
    return count + (batchesChanged ? 1 : 0);
  }, [division, batches, draftMap, enrolledStudents, addedStudentIds]);

  const batchStats = useMemo(() => {
    const groups: Record<string, StudentRecord[]> = {};
    batches.forEach((b) => {
      groups[b] = [];
    });
    const unassigned: StudentRecord[] = [];
    enrolledStudents.forEach((s) => {
      const assigned = (draftMap[s.id] ?? '').trim().toUpperCase();
      if (assigned && batches.includes(assigned)) {
        groups[assigned].push(s);
      } else {
        unassigned.push(s);
      }
    });
    return { groups, unassigned };
  }, [batches, enrolledStudents, draftMap]);

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrolledStudents.filter((s) => {
      const assigned = (draftMap[s.id] ?? '').trim().toUpperCase();
      const validAssigned = assigned && batches.includes(assigned) ? assigned : '';
      if (batchFilter === 'Unassigned' && validAssigned !== '') return false;
      if (batchFilter !== 'All' && batchFilter !== 'Unassigned' && validAssigned !== batchFilter) {
        return false;
      }
      if (!q) return true;
      return (
        s.rollNo.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        (s.enrollmentNo ?? '').toLowerCase().includes(q)
      );
    });
  }, [enrolledStudents, draftMap, batches, batchFilter, search]);

  const filteredDeptOthers = useMemo(() => {
    const q = enrollSearch.trim().toLowerCase();
    return deptOtherStudents.filter((s) => {
      if (!q) return true;
      return (
        s.rollNo.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.classLabel.toLowerCase().includes(q) ||
        s.division.toLowerCase().includes(q)
      );
    });
  }, [deptOtherStudents, enrollSearch]);

  if (!division) return null;

  const allFilteredSelected =
    filteredRoster.length > 0 && filteredRoster.every((s) => selectedIds.includes(s.id));

  const handleToggleSelectAll = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredRoster.map((s) => s.id));
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      const next = new Set(selectedIds);
      filteredRoster.forEach((s) => next.add(s.id));
      setSelectedIds(Array.from(next));
    }
  };

  const handleAddBatch = () => {
    const code = newBatchInput.trim().toUpperCase();
    if (!code) return;
    if (batches.includes(code)) {
      pushToast(`Batch ${code} already exists in this division.`, 'warning');
      return;
    }
    setBatches((prev) => [...prev, code]);
    setNewBatchInput('');
    setBulkBatch(code);
  };

  const handleRemoveBatch = (code: string) => {
    if (batches.length <= 1) {
      pushToast('Keep at least one lab batch for the division.', 'warning');
      return;
    }
    setBatches((prev) => prev.filter((b) => b !== code));
    setDraftMap((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((id) => {
        if (next[id] === code) next[id] = '';
      });
      return next;
    });
    if (batchFilter === code) setBatchFilter('All');
    if (bulkBatch === code) setBulkBatch(batches.find((b) => b !== code) ?? '');
    if (rangeBatch === code) setRangeBatch(batches.find((b) => b !== code) ?? '');
  };

  const handleAutoSplit = () => {
    if (batches.length === 0 || enrolledStudents.length === 0) return;
    const targets = enrolledStudents.filter((s) => {
      if (splitScope === 'all') return true;
      const assigned = (draftMap[s.id] ?? '').trim().toUpperCase();
      return !assigned || !batches.includes(assigned);
    });
    if (targets.length === 0) {
      pushToast('No matching students to auto-assign.', 'info');
      return;
    }
    setDraftMap((prev) => {
      const next = { ...prev };
      if (splitMode === 'sequential') {
        const base = Math.floor(targets.length / batches.length);
        const remainder = targets.length % batches.length;
        let cursor = 0;
        batches.forEach((b, bIdx) => {
          const size = base + (bIdx < remainder ? 1 : 0);
          for (let i = 0; i < size && cursor < targets.length; i += 1, cursor += 1) {
            next[targets[cursor].id] = b;
          }
        });
      } else {
        targets.forEach((s, idx) => {
          next[s.id] = batches[idx % batches.length];
        });
      }
      return next;
    });
    pushToast(
      `Mapped ${targets.length} students across ${batches.join(', ')} (${splitMode === 'sequential' ? 'Sequential by Roll No' : 'Round-Robin'}). Click Save to confirm.`,
      'info',
    );
  };

  const handleRangeAssign = () => {
    const fromIdx = enrolledStudents.findIndex(
      (s) => s.rollNo.toUpperCase() === rangeFrom.trim().toUpperCase(),
    );
    const toIdx = enrolledStudents.findIndex(
      (s) => s.rollNo.toUpperCase() === rangeTo.trim().toUpperCase(),
    );
    if (fromIdx < 0 || toIdx < 0) {
      pushToast('Enter valid From and To Roll Numbers from this division.', 'warning');
      return;
    }
    const start = Math.min(fromIdx, toIdx);
    const end = Math.max(fromIdx, toIdx);
    const slice = enrolledStudents.slice(start, end + 1);
    setDraftMap((prev) => {
      const next = { ...prev };
      slice.forEach((s) => {
        next[s.id] = rangeBatch;
      });
      return next;
    });
    pushToast(
      `Assigned ${slice.length} students (${enrolledStudents[start].rollNo}–${enrolledStudents[end].rollNo}) to ${rangeBatch || 'Unassigned'}.`,
      'info',
    );
  };

  const handleApplyBulk = (targetBatch: string) => {
    if (selectedIds.length === 0) return;
    setDraftMap((prev) => {
      const next = { ...prev };
      selectedIds.forEach((id) => {
        next[id] = targetBatch;
      });
      return next;
    });
    setSelectedIds([]);
  };

  const handlePullStudent = (student: StudentRecord) => {
    setAddedStudentIds((prev) => (prev.includes(student.id) ? prev : [...prev, student.id]));
    setDraftMap((prev) => ({
      ...prev,
      [student.id]: enrollBatch,
    }));
  };

  const handleSave = () => {
    const addedSet = new Set(addedStudentIds);
    const assignments = enrolledStudents.map((s) => {
      const assigned = (draftMap[s.id] ?? '').trim().toUpperCase();
      return {
        studentId: s.id,
        labBatch: assigned && batches.includes(assigned) ? assigned : '',
        enrollIntoClass: addedSet.has(s.id),
      };
    });
    applyLabBatchMapping(division.id, batches, assignments);
    onClose();
  };

  const handleExportExcel = () => {
    const rows = enrolledStudents.map((s) => {
      const batch = (draftMap[s.id] ?? '').trim().toUpperCase();
      return [
        s.rollNo,
        s.enrollmentNo ?? '-',
        s.name,
        s.yearLevel ?? division.yearLevel ?? '-',
        division.semester,
        division.name,
        batch && batches.includes(batch) ? batch : 'Unassigned',
        s.email,
      ];
    });
    downloadExcelXlsx(
      `amg-lab-batches-${division.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      'Lab Batches',
      `${division.name} — Student Lab Batch Mapping`,
      ['Roll No', 'Enrollment No', 'Student Name', 'Year', 'Semester', 'Class / Division', 'Lab Batch', 'Email'],
      rows,
      [
        `Department: ${division.department}`,
        `Total Students: ${enrolledStudents.length}`,
        `Batches: ${batches.map((b) => `${b} (${batchStats.groups[b]?.length ?? 0})`).join(', ')}`,
      ],
    );
    pushToast(`Exported lab batch roster for ${division.name} (.xlsx).`, 'success');
  };

  const handleExportPdf = () => {
    const rows = enrolledStudents.map((s) => {
      const batch = (draftMap[s.id] ?? '').trim().toUpperCase();
      return [
        s.rollNo,
        s.name,
        s.yearLevel ?? division.yearLevel ?? '-',
        division.name,
        batch && batches.includes(batch) ? batch : 'Unassigned',
      ];
    });
    downloadPdfReport(
      `amg-lab-batches-${division.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      `${division.name} — Lab Batch Mapping`,
      ['Roll No', 'Student Name', 'Year', 'Class / Division', 'Lab Batch'],
      rows,
      [`Department: ${division.department}`, `Semester: ${division.semester}`, `Room: ${division.room}`],
      [
        { label: 'Total', value: String(enrolledStudents.length) },
        ...batches.slice(0, 3).map((b) => ({
          label: `Batch ${b}`,
          value: String(batchStats.groups[b]?.length ?? 0),
        })),
      ],
    );
    pushToast(`Exported lab batch roster for ${division.name} (PDF).`, 'success');
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-5xl"
      title={`Lab Batch Mapping — ${division.name}`}
      subtitle={`${division.department} • ${division.yearLevel ?? 'SY'} • ${division.semester} • ${enrolledStudents.length} students enrolled`}
    >
      <div className="flex flex-col gap-4">
        {/* Top Mode Tabs + Export */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
          <div className="inline-flex rounded border border-border-strong overflow-hidden text-[12px] font-semibold">
            <button
              type="button"
              onClick={() => setTab('roster')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 transition-colors ${
                tab === 'roster' ? 'bg-secondary text-on-secondary' : 'bg-surface text-on-surface hover:bg-surface-subtle'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Division Roster ({enrolledStudents.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('enroll')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 border-l border-border-strong transition-colors ${
                tab === 'enroll' ? 'bg-secondary text-on-secondary' : 'bg-surface text-on-surface hover:bg-surface-subtle'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" /> Add from Dept ({deptOtherStudents.length})
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-success" /> Excel
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
            >
              <FileText className="w-3.5 h-3.5 text-danger" /> PDF
            </button>
          </div>
        </div>

        {/* Batch Management & Summary Cards */}
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-on-surface-muted uppercase tracking-wide">
              Active Lab Batches (click card to filter)
            </span>
            <div className="flex items-center gap-1.5">
              <input
                value={newBatchInput}
                onChange={(e) => setNewBatchInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddBatch();
                  }
                }}
                placeholder="Add batch (e.g. B4)"
                className="w-36 px-2.5 py-1 rounded border border-border-strong bg-surface text-[12px] font-mono"
              />
              <button
                type="button"
                onClick={handleAddBatch}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            <button
              type="button"
              onClick={() => setBatchFilter('All')}
              className={`text-left p-2.5 rounded border transition-colors ${
                batchFilter === 'All'
                  ? 'border-secondary bg-secondary/10'
                  : 'border-border bg-surface hover:bg-surface-subtle'
              }`}
            >
              <p className="text-[11px] font-semibold text-on-surface-muted">All Students</p>
              <p className="font-headline text-[18px] font-bold tabular-nums text-on-surface">
                {enrolledStudents.length}
              </p>
              <p className="text-[11px] text-on-surface-muted font-mono">
                {enrolledStudents.length > 0
                  ? `${enrolledStudents[0].rollNo}–${enrolledStudents[enrolledStudents.length - 1].rollNo}`
                  : 'No students'}
              </p>
            </button>

            {batches.map((b) => {
              const members = batchStats.groups[b] ?? [];
              const active = batchFilter === b;
              return (
                <div
                  key={b}
                  className={`relative p-2.5 rounded border transition-colors ${
                    active ? 'border-secondary bg-secondary/10' : 'border-border bg-surface hover:bg-surface-subtle'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setBatchFilter(active ? 'All' : b)}
                    className="w-full text-left"
                  >
                    <p className="text-[11px] font-semibold text-secondary font-mono">Batch {b}</p>
                    <p className="font-headline text-[18px] font-bold tabular-nums text-on-surface">
                      {members.length}
                    </p>
                    <p className="text-[11px] text-on-surface-muted font-mono truncate">
                      {members.length > 0
                        ? `${members[0].rollNo}–${members[members.length - 1].rollNo}`
                        : 'Empty'}
                    </p>
                  </button>
                  {batches.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveBatch(b)}
                      aria-label={`Remove batch ${b}`}
                      title={`Remove batch ${b}`}
                      className="absolute top-1.5 right-1.5 p-0.5 rounded text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => setBatchFilter(batchFilter === 'Unassigned' ? 'All' : 'Unassigned')}
              className={`text-left p-2.5 rounded border transition-colors ${
                batchFilter === 'Unassigned'
                  ? 'border-warning bg-warning-container/40'
                  : 'border-border bg-surface hover:bg-surface-subtle'
              }`}
            >
              <p className="text-[11px] font-semibold text-on-surface-muted">Unassigned</p>
              <p
                className={`font-headline text-[18px] font-bold tabular-nums ${
                  batchStats.unassigned.length > 0 ? 'text-warning' : 'text-on-surface-muted'
                }`}
              >
                {batchStats.unassigned.length}
              </p>
              <p className="text-[11px] text-on-surface-muted">Need batch</p>
            </button>
          </div>
        </div>

        {tab === 'roster' ? (
          <>
            {/* Auto-Split & Roll Range Mapping Controls */}
            {enrolledStudents.length > 0 && (
              <div className="bg-surface-subtle/70 border border-border rounded-md p-3 grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[12px] font-semibold text-on-surface inline-flex items-center gap-1">
                    <Shuffle className="w-3.5 h-3.5 text-secondary" /> Auto-Split:
                  </span>
                  <select
                    value={splitMode}
                    onChange={(e) => setSplitMode(e.target.value as 'sequential' | 'round-robin')}
                    className="px-2 py-1 rounded border border-border-strong bg-surface text-[12px]"
                  >
                    <option value="sequential">Sequential by Roll No</option>
                    <option value="round-robin">Round-Robin</option>
                  </select>
                  <select
                    value={splitScope}
                    onChange={(e) => setSplitScope(e.target.value as 'all' | 'unassigned')}
                    className="px-2 py-1 rounded border border-border-strong bg-surface text-[12px]"
                  >
                    <option value="all">All ({enrolledStudents.length})</option>
                    <option value="unassigned">Unassigned ({batchStats.unassigned.length})</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleAutoSplit}
                    className="px-2.5 py-1 rounded bg-primary text-on-primary text-[12px] font-semibold hover:opacity-90"
                  >
                    Split Evenly
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 lg:justify-end">
                  <span className="text-[12px] font-semibold text-on-surface">Roll Range:</span>
                  <input
                    value={rangeFrom}
                    onChange={(e) => setRangeFrom(e.target.value.toUpperCase())}
                    placeholder="From Roll"
                    className="w-24 px-2 py-1 rounded border border-border-strong bg-surface text-[12px] font-mono"
                  />
                  <span className="text-[12px] text-on-surface-muted">to</span>
                  <input
                    value={rangeTo}
                    onChange={(e) => setRangeTo(e.target.value.toUpperCase())}
                    placeholder="To Roll"
                    className="w-24 px-2 py-1 rounded border border-border-strong bg-surface text-[12px] font-mono"
                  />
                  <select
                    value={rangeBatch}
                    onChange={(e) => setRangeBatch(e.target.value)}
                    className="px-2 py-1 rounded border border-border-strong bg-surface text-[12px] font-mono"
                  >
                    {batches.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                    <option value="">Clear</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleRangeAssign}
                    className="px-2.5 py-1 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
                  >
                    Assign
                  </button>
                </div>
              </div>
            )}

            {/* Search & Bulk Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-on-surface-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search roll no or student name..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px]"
                />
              </div>

              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 px-3 py-1 rounded bg-secondary/10 border border-secondary/30 text-[12px]">
                  <span className="font-semibold text-on-surface">{selectedIds.length} selected:</span>
                  <select
                    value={bulkBatch}
                    onChange={(e) => setBulkBatch(e.target.value)}
                    className="px-2 py-1 rounded border border-border-strong bg-surface font-mono text-[12px]"
                  >
                    {batches.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                    <option value="">Unassigned</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleApplyBulk(bulkBatch)}
                    className="px-2.5 py-1 rounded bg-secondary text-on-secondary font-semibold hover:bg-secondary-hover"
                  >
                    Assign Selected
                  </button>
                </div>
              )}
            </div>

            {/* Student Roster Table */}
            <div className="border border-border rounded-md overflow-hidden max-h-[340px] overflow-y-auto">
              {filteredRoster.length === 0 ? (
                <div className="p-8 text-center text-[13px] text-on-surface-muted flex flex-col items-center gap-2">
                  <p>
                    {enrolledStudents.length === 0
                      ? `No students are enrolled in ${division.name} yet.`
                      : 'No students match your current search/batch filter.'}
                  </p>
                  {enrolledStudents.length === 0 && deptOtherStudents.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTab('enroll')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-secondary text-on-secondary text-[12px] font-semibold hover:bg-secondary-hover"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> Add Students from {division.department}
                    </button>
                  )}
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead className="bg-surface-subtle border-b border-border sticky top-0 z-10 text-on-surface-muted font-semibold">
                    <tr>
                      <th className="px-3 py-2 w-9">
                        <input
                          type="checkbox"
                          checked={allFilteredSelected}
                          onChange={handleToggleSelectAll}
                          aria-label="Select all visible students"
                          className="w-3.5 h-3.5 accent-secondary"
                        />
                      </th>
                      <th className="px-3 py-2">Roll No</th>
                      <th className="px-3 py-2">Student Name</th>
                      <th className="px-3 py-2">Current Batch</th>
                      <th className="px-3 py-2 text-right">Map to Lab Batch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredRoster.map((s) => {
                      const current = (draftMap[s.id] ?? '').trim().toUpperCase();
                      const validCurrent = current && batches.includes(current) ? current : '';
                      const isAdded = addedStudentIds.includes(s.id);
                      const checked = selectedIds.includes(s.id);
                      return (
                        <tr key={s.id} className={checked ? 'bg-secondary/5' : 'hover:bg-background'}>
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedIds((prev) =>
                                  prev.includes(s.id)
                                    ? prev.filter((id) => id !== s.id)
                                    : [...prev, s.id],
                                )
                              }
                              aria-label={`Select ${s.rollNo}`}
                              className="w-3.5 h-3.5 accent-secondary"
                            />
                          </td>
                          <td className="px-3 py-2 font-mono font-semibold text-on-surface whitespace-nowrap">
                            {s.rollNo}
                          </td>
                          <td className="px-3 py-2">
                            <span className="font-medium text-on-surface">{s.name}</span>
                            {isAdded && (
                              <span className="ml-2 text-[10px] font-semibold uppercase text-secondary">
                                Newly added
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {validCurrent ? (
                              <StatusBadge tone="primary">{validCurrent}</StatusBadge>
                            ) : (
                              <StatusBadge tone="warning">Unassigned</StatusBadge>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              {batches.map((b) => (
                                <button
                                  key={b}
                                  type="button"
                                  onClick={() =>
                                    setDraftMap((prev) => ({ ...prev, [s.id]: b }))
                                  }
                                  className={`px-2 py-0.5 rounded font-mono text-[11px] font-semibold border transition-colors ${
                                    validCurrent === b
                                      ? 'bg-secondary text-on-secondary border-secondary'
                                      : 'bg-surface border-border-strong text-on-surface hover:bg-surface-subtle'
                                  }`}
                                >
                                  {b}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  setDraftMap((prev) => ({ ...prev, [s.id]: '' }))
                                }
                                title="Clear batch"
                                className={`px-1.5 py-0.5 rounded text-[11px] border transition-colors ${
                                  !validCurrent
                                    ? 'bg-warning-container border-warning/40 text-on-warning-container font-semibold'
                                    : 'bg-surface border-border text-on-surface-muted hover:text-danger'
                                }`}
                              >
                                —
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        ) : (
          /* Enroll from Department Roster tab */
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-subtle/70 border border-border rounded-md p-3">
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-on-surface-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={enrollSearch}
                  onChange={(e) => setEnrollSearch(e.target.value)}
                  placeholder="Search dept students to add..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px]"
                />
              </div>
              <div className="flex items-center gap-2 text-[12px]">
                <span className="font-semibold text-on-surface-muted">Assign added student to batch:</span>
                <select
                  value={enrollBatch}
                  onChange={(e) => setEnrollBatch(e.target.value)}
                  className="px-2 py-1 rounded border border-border-strong bg-surface font-mono font-semibold"
                >
                  {batches.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                  <option value="">Unassigned</option>
                </select>
              </div>
            </div>

            <div className="border border-border rounded-md overflow-hidden max-h-[340px] overflow-y-auto">
              {filteredDeptOthers.length === 0 ? (
                <div className="p-8 text-center text-[13px] text-on-surface-muted">
                  All {division.department} students are already in {division.name}.
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-[12px]">
                  <thead className="bg-surface-subtle border-b border-border sticky top-0 z-10 text-on-surface-muted font-semibold">
                    <tr>
                      <th className="px-3 py-2">Roll No</th>
                      <th className="px-3 py-2">Student Name</th>
                      <th className="px-3 py-2">Current Class</th>
                      <th className="px-3 py-2">Current Batch</th>
                      <th className="px-3 py-2 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredDeptOthers.map((s) => (
                      <tr key={s.id} className="hover:bg-background">
                        <td className="px-3 py-2 font-mono font-semibold text-on-surface">{s.rollNo}</td>
                        <td className="px-3 py-2 font-medium text-on-surface">{s.name}</td>
                        <td className="px-3 py-2 text-on-surface-muted">
                          {s.classLabel} • {s.division}
                        </td>
                        <td className="px-3 py-2 font-mono text-on-surface-muted">{s.labBatch || '—'}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => handlePullStudent(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-secondary text-on-secondary text-[11px] font-semibold hover:bg-secondary-hover"
                          >
                            <Plus className="w-3 h-3" /> Add to {enrollBatch || 'Division'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
          <span className="text-[12px] text-on-surface-muted">
            {dirtyCount > 0 ? (
              <strong className="text-secondary">
                {dirtyCount} unsaved change{dirtyCount === 1 ? '' : 's'}
              </strong>
            ) : (
              'All changes saved'
            )}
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
              Save Batch Mapping
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
