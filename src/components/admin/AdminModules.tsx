import React, { useState } from 'react';
import {
  Plus,
  Download,
  Upload,
  Lock,
  Unlock,
  Search,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Sliders,
  Calendar,
  Pencil,
  Trash2,
  Eye,
  FileText,
  Layers,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import {
  downloadBlankAttendanceTemplateXlsx,
  downloadExcelXlsx,
  downloadPdfReport,
  parseSpreadsheetFile,
} from '../../utils/exportCsv';
import { Modal, StatusBadge } from '../shared/UiPrimitives';
import { ReportsAnalyticsView } from '../shared/ReportsAnalyticsView';
import { ProfileSecurityPanel } from '../shared/ProfileSecurityPanel';
import {
  AcademicTermFormModal,
  ClassFormModal,
  FacultyFormModal,
  SessionFormModal,
  StudentFormModal,
  SubjectFormModal,
  TimetableSlotFormModal,
} from '../shared/CrudModals';
import { LabBatchMapperModal, studentBelongsToClass } from '../shared/LabBatchMapperModal';
import { SubjectLabMapperModal, resolveSubjectLabStudents } from '../shared/SubjectLabMapperModal';
import { HodTimetableManagement } from '../hod/HodTimetableManagement';
import type {
  AcademicTerm,
  AttendanceSession,
  ClassDivision,
  Department,
  FacultyMember,
  StudentMarkStatus,
  StudentRecord,
  Subject,
  SystemUserRecord,
  TimetableSlot,
} from '../../types';

interface AdminModuleProps {
  tab: string;
}

export const AdminModules: React.FC<AdminModuleProps> = ({ tab }) => {
  const {
    state,
    addStudent,
    updateStudent,
    deleteStudent,
    addDepartment,
    updateDepartment,
    deleteDepartment,
    toggleDepartmentLock,
    addFaculty,
    updateFaculty,
    deleteFaculty,
    addSubject,
    updateSubject,
    deleteSubject,
    addClass,
    updateClass,
    deleteClass,
    addAcademicTerm,
    updateAcademicTerm,
    deleteAcademicTerm,
    addTimetableSlot,
    updateTimetableSlot,
    deleteTimetableSlot,
    addSystemUser,
    updateSystemUser,
    toggleSystemUserStatus,
    deleteSystemUser,
    updateConfig,
    updateSession,
    deleteSession,
    finalizeSession,
    updateSessionMark,
    importAttendanceRows,
    pushToast,
    resetDemoData,
  } = useCampus();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [programFilter, setProgramFilter] = useState('All');
  const [onlyDefaulters, setOnlyDefaulters] = useState(false);

  // Timetable filters
  const [ttYear, setTtYear] = useState('AY 2026–27');
  const [ttDept, setTtDept] = useState('CSE');
  const [ttSem, setTtSem] = useState('Sem IV');
  const [ttDiv, setTtDiv] = useState('All');

  // Modals
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [addDeptOpen, setAddDeptOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [viewingDept, setViewingDept] = useState<Department | null>(null);
  const [facultyModalOpen, setFacultyModalOpen] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<FacultyMember | null>(null);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [mappingSubject, setMappingSubject] = useState<Subject | null>(null);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassDivision | null>(null);
  const [mappingClass, setMappingClass] = useState<ClassDivision | null>(null);
  const [mappingBatchFilter, setMappingBatchFilter] = useState<string>('All');
  const [termModalOpen, setTermModalOpen] = useState(false);
  const [editingTerm, setEditingTerm] = useState<AcademicTerm | null>(null);
  const [addUserOpen, setAddUserOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<SystemUserRecord | null>(null);
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<TimetableSlot | null>(null);
  const [editingSession, setEditingSession] = useState<AttendanceSession | null>(null);
  const [inspectSessionId, setInspectSessionId] = useState<string | null>(null);

  // Inline form states for department/HOD & user
  const [newDept, setNewDept] = useState({ code: '', name: '', hodName: '', hodEmail: '', hodMobile: '', facultyCount: 20, studentCount: 360, attendancePct: 85.0, program: 'B.Tech', status: 'Active' as 'Active' | 'Inactive' });
  const [newUser, setNewUser] = useState({ userCode: '', name: '', email: '', role: 'Faculty' as 'Admin' | 'HOD' | 'Faculty' | 'Student', department: 'CSE' });

  // Config draft
  const [cfg, setCfg] = useState(state.config);

  // Excel import
  const [importTargetSession, setImportTargetSession] = useState(state.sessions[0]?.id ?? '');
  const [parsedRows, setParsedRows] = useState<{ rollNo: string; status: StudentMarkStatus }[]>([]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      const rows: { rollNo: string; status: StudentMarkStatus }[] = [];
      lines.forEach((line, idx) => {
        if (idx === 0 && line.toLowerCase().includes('roll')) return;
        const parts = line.split(',').map((p) => p.trim().replace(/^"|"$/g, ''));
        if (parts[0]) {
          const stRaw = (parts[1] || 'Present').toLowerCase();
          const status: StudentMarkStatus = stRaw.startsWith('a') ? 'Absent' : stRaw.startsWith('l') ? 'Late' : 'Present';
          rows.push({ rollNo: parts[0], status });
        }
      });
      setParsedRows(rows);
      pushToast(`Parsed ${rows.length} rows from ${file.name}.`, 'info');
    };
    reader.readAsText(file);
  };

  if (tab === 'users') {
    const list = state.systemUsers.filter((u) => {
      const mRole = roleFilter === 'All' || u.role === roleFilter;
      const mStatus = statusFilter === 'All' || u.status === statusFilter;
      const mQ =
        !search.trim() ||
        u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase()) ||
        (u.userCode ?? '').toLowerCase().includes(search.toLowerCase());
      return mRole && mStatus && mQ;
    });

    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">User Management</h1>
            <p className="text-[14px] text-on-surface-muted">
              Create accounts, assign roles, reset passwords, and manage active status
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddUserOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
          >
            <Plus className="w-4 h-4" /> Add User
          </button>
        </div>

        <div className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
          <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email, or User ID..."
                className="w-full pl-9 pr-3 py-1.5 rounded border border-border bg-background text-[13px]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3 py-1.5 rounded border border-border bg-background text-[13px]"
              >
                <option value="All">All Roles</option>
                <option value="Admin">Admin</option>
                <option value="HOD">HOD</option>
                <option value="Faculty">Faculty</option>
                <option value="Student">Student</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded border border-border bg-background text-[13px]"
              >
                <option value="All">All Status</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">User ID</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Name &amp; Email</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Role</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Department</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Last Login</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Status</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {list.map((u) => (
                  <tr key={u.id} className="hover:bg-background">
                    <td className="px-4 py-3 font-mono text-[12px] font-semibold text-on-surface whitespace-nowrap">
                      {u.userCode ?? u.id.toUpperCase()}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-[14px] font-semibold text-on-surface">{u.name}</p>
                      <p className="text-[12px] font-mono text-on-surface-muted">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={u.role === 'Admin' ? 'primary' : u.role === 'HOD' ? 'secondary' : 'neutral'}>
                        {u.role}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-on-surface">{u.department}</td>
                    <td className="px-4 py-3 text-[12px] font-mono text-on-surface-muted tabular-nums whitespace-nowrap">{u.lastLogin}</td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={u.status === 'Active' ? 'success' : 'danger'}>{u.status}</StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingUser(u)}
                          className="p-1.5 rounded border border-border-strong text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle"
                          aria-label={`Edit ${u.name}`}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSystemUserStatus(u.id)}
                          className="px-2.5 py-1 rounded border border-border-strong text-[12px] font-semibold text-on-surface hover:bg-surface-subtle"
                        >
                          {u.status === 'Active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSystemUser(u.id)}
                          className="p-1.5 rounded border border-border text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                          aria-label={`Delete ${u.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Modal open={addUserOpen} onClose={() => setAddUserOpen(false)} title="Add Institutional User">
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              addSystemUser(newUser);
              setNewUser({ userCode: '', name: '', email: '', role: 'Faculty', department: 'CSE' });
              setAddUserOpen(false);
            }}
          >
            <input placeholder="User ID (optional, e.g. FAC-1099)" value={newUser.userCode} onChange={(e) => setNewUser({ ...newUser, userCode: e.target.value.toUpperCase() })} className="px-3 py-2 rounded border border-border-strong text-[14px] font-mono" />
            <input required placeholder="Full Name" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} className="px-3 py-2 rounded border border-border-strong text-[14px]" />
            <input required type="email" placeholder="Email (name@amg.edu.in)" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="px-3 py-2 rounded border border-border-strong text-[14px]" />
            <div className="grid grid-cols-2 gap-3">
              <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value as 'Admin' | 'HOD' | 'Faculty' | 'Student' })} className="px-3 py-2 rounded border border-border-strong text-[14px]">
                <option value="Admin">Admin</option>
                <option value="HOD">HOD</option>
                <option value="Faculty">Faculty</option>
                <option value="Student">Student</option>
              </select>
              <select value={newUser.department} onChange={(e) => setNewUser({ ...newUser, department: e.target.value })} className="px-3 py-2 rounded border border-border-strong text-[14px]">
                {state.departments.map((d) => (
                  <option key={d.id} value={d.code}>{d.code}</option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddUserOpen(false)} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold">Create User</button>
            </div>
          </form>
        </Modal>

        <Modal open={Boolean(editingUser)} onClose={() => setEditingUser(null)} title="Edit User Account">
          {editingUser && (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                updateSystemUser(editingUser.id, editingUser);
                setEditingUser(null);
              }}
            >
              <input value={editingUser.userCode ?? ''} onChange={(e) => setEditingUser({ ...editingUser, userCode: e.target.value.toUpperCase() })} placeholder="User ID" className="px-3 py-2 rounded border border-border-strong text-[14px] font-mono" />
              <input required value={editingUser.name} onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })} className="px-3 py-2 rounded border border-border-strong text-[14px]" />
              <input required type="email" value={editingUser.email} onChange={(e) => setEditingUser({ ...editingUser, email: e.target.value })} className="px-3 py-2 rounded border border-border-strong text-[14px]" />
              <div className="grid grid-cols-2 gap-3">
                <select value={editingUser.role} onChange={(e) => setEditingUser({ ...editingUser, role: e.target.value as SystemUserRecord['role'] })} className="px-3 py-2 rounded border border-border-strong text-[14px]">
                  <option value="Admin">Admin</option>
                  <option value="HOD">HOD</option>
                  <option value="Faculty">Faculty</option>
                  <option value="Student">Student</option>
                </select>
                <select value={editingUser.department} onChange={(e) => setEditingUser({ ...editingUser, department: e.target.value })} className="px-3 py-2 rounded border border-border-strong text-[14px]">
                  <option value="Administration">Administration</option>
                  {state.departments.map((d) => (
                    <option key={d.id} value={d.code}>{d.code}</option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingUser(null)} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold">Save Changes</button>
              </div>
            </form>
          )}
        </Modal>
      </div>
    );
  }

  if (tab === 'departments' || tab === 'hods') {
    const isHod = tab === 'hods';
    const filteredDepts = state.departments.filter((d) => {
      const q = search.trim().toLowerCase();
      const mQ =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.hodName.toLowerCase().includes(q) ||
        d.hodEmail.toLowerCase().includes(q) ||
        (d.hodMobile ?? '').toLowerCase().includes(q);
      if (!isHod) return mQ;
      const st = d.status ?? 'Active';
      const mStatus = statusFilter === 'All' || st === statusFilter;
      const prog = d.program ?? 'B.Tech';
      const mProg = programFilter === 'All' || prog === programFilter;
      return mQ && mStatus && mProg;
    });

    if (!isHod) {
      const deriveDeptCode = (name: string) => {
        const cleaned = name
          .replace(/[^a-zA-Z0-9\s]/g, ' ')
          .trim()
          .split(/\s+/)
          .filter(Boolean);
        if (cleaned.length === 0) return `DEP${state.departments.length + 1}`;
        if (cleaned.length === 1) return cleaned[0].slice(0, 5).toUpperCase();
        return cleaned.map((w) => w[0]).join('').slice(0, 5).toUpperCase();
      };

      return (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-headline text-[24px] font-bold text-on-surface">Department Management</h1>
              <p className="text-[14px] text-on-surface-muted">
                Manage Department Name, HOD Name, HOD Email, and HOD Mobile No.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  downloadExcelXlsx(
                    'amg-departments-directory',
                    'Departments',
                    'Departments Directory',
                    ['Dept Name', 'HOD Name', 'HOD Email', 'HOD Mobile No.'],
                    filteredDepts.map((d) => [d.name, d.hodName, d.hodEmail, d.hodMobile || 'Not Provided']),
                  );
                  pushToast('Exported departments Excel (.xlsx).', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold text-on-surface hover:bg-surface-subtle"
              >
                <FileSpreadsheet className="w-4 h-4 text-success" /> Excel
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadPdfReport(
                    'amg-departments-directory',
                    'Departments Directory',
                    ['Dept Name', 'HOD Name', 'HOD Email', 'HOD Mobile No.'],
                    filteredDepts.map((d) => [d.name, d.hodName, d.hodEmail, d.hodMobile || 'Not Provided']),
                  );
                  pushToast('Exported departments PDF.', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold text-on-surface hover:bg-surface-subtle"
              >
                <FileText className="w-4 h-4 text-danger" /> PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewDept({ code: '', name: '', hodName: '', hodEmail: '', hodMobile: '', facultyCount: 20, studentCount: 360, attendancePct: 85, program: 'B.Tech', status: 'Active' });
                  setAddDeptOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
              >
                <Plus className="w-4 h-4" /> Add Department
              </button>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
            <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search dept name, HOD, email, or mobile..."
                  className="w-full pl-9 pr-3 py-1.5 rounded border border-border bg-background text-[13px]"
                />
              </div>
              <span className="text-[12px] text-on-surface-muted font-medium">
                {filteredDepts.length} of {state.departments.length} departments
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface-subtle border-b border-border text-[12px] font-semibold text-on-surface-muted">
                  <tr>
                    <th className="px-4 py-3">Dept Name</th>
                    <th className="px-4 py-3">HOD Name</th>
                    <th className="px-4 py-3">HOD Email</th>
                    <th className="px-4 py-3">HOD Mobile No.</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-[13px]">
                  {filteredDepts.map((d) => (
                    <tr key={d.id} className="hover:bg-background">
                      <td className="px-4 py-3 font-semibold text-on-surface">{d.name}</td>
                      <td className="px-4 py-3 text-on-surface font-medium">{d.hodName}</td>
                      <td className="px-4 py-3 font-mono text-[12px] text-on-surface-muted">{d.hodEmail}</td>
                      <td className="px-4 py-3 font-mono text-[12px] text-on-surface whitespace-nowrap">
                        {d.hodMobile || 'Not Provided'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingDept(d)}
                            aria-label={`View ${d.name}`}
                            className="p-1.5 rounded border border-border text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingDept(d)}
                            aria-label={`Edit ${d.name}`}
                            className="p-1.5 rounded border border-border text-on-surface-muted hover:text-secondary hover:bg-surface-subtle"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteDepartment(d.id)}
                            aria-label={`Delete ${d.name}`}
                            className="p-1.5 rounded border border-border text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredDepts.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-on-surface-muted">
                        No departments match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <Modal open={addDeptOpen} onClose={() => setAddDeptOpen(false)} title="Add Department">
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                addDepartment({
                  ...newDept,
                  code: newDept.code.trim() || deriveDeptCode(newDept.name),
                  hodMobile: newDept.hodMobile.trim() || 'Not Provided',
                });
                setNewDept({ code: '', name: '', hodName: '', hodEmail: '', hodMobile: '', facultyCount: 20, studentCount: 360, attendancePct: 85, program: 'B.Tech', status: 'Active' });
                setAddDeptOpen(false);
              }}
            >
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-on-surface-muted">Dept Name</span>
                <input
                  required
                  placeholder="e.g. Computer Science & Engineering"
                  value={newDept.name}
                  onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
                  className="px-3 py-2 rounded border border-border-strong text-[14px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-on-surface-muted">HOD Name</span>
                <input
                  required
                  placeholder="e.g. Mr. Suraj Shivaji Redekar"
                  value={newDept.hodName}
                  onChange={(e) => setNewDept({ ...newDept, hodName: e.target.value })}
                  className="px-3 py-2 rounded border border-border-strong text-[14px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-on-surface-muted">HOD Email</span>
                <input
                  required
                  type="email"
                  placeholder="e.g. hodcse@amgoi.edu.in"
                  value={newDept.hodEmail}
                  onChange={(e) => setNewDept({ ...newDept, hodEmail: e.target.value })}
                  className="px-3 py-2 rounded border border-border-strong text-[14px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-on-surface-muted">HOD Mobile No.</span>
                <input
                  type="tel"
                  placeholder="e.g. +91 98200 00000"
                  value={newDept.hodMobile}
                  onChange={(e) => setNewDept({ ...newDept, hodMobile: e.target.value })}
                  className="px-3 py-2 rounded border border-border-strong text-[14px] font-mono"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setAddDeptOpen(false)} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold">Add Department</button>
              </div>
            </form>
          </Modal>

          <Modal open={Boolean(editingDept)} onClose={() => setEditingDept(null)} title="Edit Department">
            {editingDept && (
              <form
                className="flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  updateDepartment(editingDept.id, {
                    name: editingDept.name.trim(),
                    hodName: editingDept.hodName.trim(),
                    hodEmail: editingDept.hodEmail.trim(),
                    hodMobile: (editingDept.hodMobile ?? '').trim() || 'Not Provided',
                  });
                  setEditingDept(null);
                }}
              >
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-on-surface-muted">Dept Name</span>
                  <input
                    required
                    value={editingDept.name}
                    onChange={(e) => setEditingDept({ ...editingDept, name: e.target.value })}
                    className="px-3 py-2 rounded border border-border-strong text-[14px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-on-surface-muted">HOD Name</span>
                  <input
                    required
                    value={editingDept.hodName}
                    onChange={(e) => setEditingDept({ ...editingDept, hodName: e.target.value })}
                    className="px-3 py-2 rounded border border-border-strong text-[14px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-on-surface-muted">HOD Email</span>
                  <input
                    required
                    type="email"
                    value={editingDept.hodEmail}
                    onChange={(e) => setEditingDept({ ...editingDept, hodEmail: e.target.value })}
                    className="px-3 py-2 rounded border border-border-strong text-[14px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-on-surface-muted">HOD Mobile No.</span>
                  <input
                    type="tel"
                    placeholder="e.g. +91 98200 00000"
                    value={editingDept.hodMobile ?? ''}
                    onChange={(e) => setEditingDept({ ...editingDept, hodMobile: e.target.value })}
                    className="px-3 py-2 rounded border border-border-strong text-[14px] font-mono"
                  />
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setEditingDept(null)} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">Cancel</button>
                  <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold">Save Changes</button>
                </div>
              </form>
            )}
          </Modal>

          <Modal open={Boolean(viewingDept)} onClose={() => setViewingDept(null)} title={viewingDept ? viewingDept.name : ''}>
            {viewingDept && (
              <div className="divide-y divide-border text-[13px]">
                <div className="py-2.5 flex justify-between gap-4"><span className="text-on-surface-muted">Dept Name</span><span className="font-semibold text-right">{viewingDept.name}</span></div>
                <div className="py-2.5 flex justify-between gap-4"><span className="text-on-surface-muted">HOD Name</span><span className="font-semibold text-right">{viewingDept.hodName}</span></div>
                <div className="py-2.5 flex justify-between gap-4"><span className="text-on-surface-muted">HOD Email</span><span className="font-mono text-right">{viewingDept.hodEmail}</span></div>
                <div className="py-2.5 flex justify-between gap-4"><span className="text-on-surface-muted">HOD Mobile No.</span><span className="font-mono font-semibold text-right">{viewingDept.hodMobile || 'Not Provided'}</span></div>
              </div>
            )}
          </Modal>
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">HOD Management</h1>
            <p className="text-[14px] text-on-surface-muted">Create, edit, or remove department heads and manage daily attendance locks</p>
          </div>
          <button
            type="button"
            onClick={() => setAddDeptOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
          >
            <Plus className="w-4 h-4" /> Add HOD / Dept
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {state.departments.map((d) => (
            <article key={d.id} className="bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="font-mono text-[12px] font-semibold text-secondary">{d.code}</span>
                  <h2 className="font-headline text-[17px] font-semibold text-on-surface truncate">{d.name}</h2>
                  <p className="text-[13px] text-on-surface font-medium mt-0.5">{d.hodName}</p>
                  <p className="text-[12px] font-mono text-on-surface-muted truncate">{d.hodEmail}</p>
                </div>
                <StatusBadge tone={d.dailyLocked ? 'success' : 'warning'} icon={d.dailyLocked ? 'check' : 'clock'}>
                  {d.dailyLocked ? 'Locked' : 'Pending'}
                </StatusBadge>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border text-center">
                <div>
                  <p className="font-headline text-[18px] font-semibold tabular-nums text-on-surface">{d.studentCount}</p>
                  <p className="text-[12px] text-on-surface-muted">Students</p>
                </div>
                <div>
                  <p className="font-headline text-[18px] font-semibold tabular-nums text-on-surface">{d.facultyCount}</p>
                  <p className="text-[12px] text-on-surface-muted">Faculty</p>
                </div>
                <div>
                  <p className={`font-headline text-[18px] font-semibold tabular-nums ${d.attendancePct >= 85 ? 'text-on-success-container' : d.attendancePct >= 75 ? 'text-on-warning-container' : 'text-danger'}`}>
                    {d.attendancePct.toFixed(1)}%
                  </p>
                  <p className="text-[12px] text-on-surface-muted">Attendance</p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border text-[12px]">
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingDept(d)}
                    aria-label={`Edit HOD ${d.hodName}`}
                    className="p-1.5 rounded border border-border text-on-surface-muted hover:text-secondary hover:bg-surface-subtle"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteDepartment(d.id)}
                    aria-label={`Delete HOD ${d.hodName}`}
                    className="p-1.5 rounded border border-border text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => toggleDepartmentLock(d.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-border-strong font-semibold text-on-surface hover:bg-surface-subtle"
                >
                  {d.dailyLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  {d.dailyLocked ? 'Unlock' : 'Lock Day'}
                </button>
              </div>
            </article>
          ))}
        </div>

        <Modal open={addDeptOpen} onClose={() => setAddDeptOpen(false)} title="Add HOD & Department">
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              addDepartment(newDept);
              setNewDept({ code: '', name: '', hodName: '', hodEmail: '', hodMobile: '', facultyCount: 20, studentCount: 360, attendancePct: 85, program: 'B.Tech', status: 'Active' });
              setAddDeptOpen(false);
            }}
          >
            <div className="grid grid-cols-3 gap-3">
              <input required placeholder="Code (e.g. BIO)" value={newDept.code} onChange={(e) => setNewDept({ ...newDept, code: e.target.value.toUpperCase() })} className="px-3 py-2 rounded border border-border-strong text-[14px] font-mono" />
              <input required placeholder="Department Name" value={newDept.name} onChange={(e) => setNewDept({ ...newDept, name: e.target.value })} className="col-span-2 px-3 py-2 rounded border border-border-strong text-[14px]" />
            </div>
            <input required placeholder="HOD Full Name" value={newDept.hodName} onChange={(e) => setNewDept({ ...newDept, hodName: e.target.value })} className="px-3 py-2 rounded border border-border-strong text-[14px]" />
            <input required type="email" placeholder="HOD Email" value={newDept.hodEmail} onChange={(e) => setNewDept({ ...newDept, hodEmail: e.target.value })} className="px-3 py-2 rounded border border-border-strong text-[14px]" />
            <div className="grid grid-cols-2 gap-3">
              <input type="number" placeholder="Students" value={newDept.studentCount} onChange={(e) => setNewDept({ ...newDept, studentCount: Number(e.target.value) })} className="px-3 py-2 rounded border border-border-strong text-[14px]" />
              <input type="number" placeholder="Faculty" value={newDept.facultyCount} onChange={(e) => setNewDept({ ...newDept, facultyCount: Number(e.target.value) })} className="px-3 py-2 rounded border border-border-strong text-[14px]" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAddDeptOpen(false)} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold">Add HOD</button>
            </div>
          </form>
        </Modal>

        <Modal open={Boolean(editingDept)} onClose={() => setEditingDept(null)} title="Edit HOD Account">
          {editingDept && (
            <form
              className="flex flex-col gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                updateDepartment(editingDept.id, editingDept);
                setEditingDept(null);
              }}
            >
              <div className="grid grid-cols-3 gap-3">
                <input required value={editingDept.code} onChange={(e) => setEditingDept({ ...editingDept, code: e.target.value.toUpperCase() })} className="px-3 py-2 rounded border border-border-strong text-[14px] font-mono" />
                <input required value={editingDept.name} onChange={(e) => setEditingDept({ ...editingDept, name: e.target.value })} className="col-span-2 px-3 py-2 rounded border border-border-strong text-[14px]" />
              </div>
              <input required placeholder="HOD Full Name" value={editingDept.hodName} onChange={(e) => setEditingDept({ ...editingDept, hodName: e.target.value })} className="px-3 py-2 rounded border border-border-strong text-[14px]" />
              <input required type="email" placeholder="HOD Email" value={editingDept.hodEmail} onChange={(e) => setEditingDept({ ...editingDept, hodEmail: e.target.value })} className="px-3 py-2 rounded border border-border-strong text-[14px]" />
              <div className="grid grid-cols-3 gap-3">
                <input type="number" value={editingDept.studentCount} onChange={(e) => setEditingDept({ ...editingDept, studentCount: Number(e.target.value) })} className="px-3 py-2 rounded border border-border-strong text-[14px]" />
                <input type="number" value={editingDept.facultyCount} onChange={(e) => setEditingDept({ ...editingDept, facultyCount: Number(e.target.value) })} className="px-3 py-2 rounded border border-border-strong text-[14px]" />
                <select value={editingDept.status ?? 'Active'} onChange={(e) => setEditingDept({ ...editingDept, status: e.target.value as 'Active' | 'Inactive' })} className="px-3 py-2 rounded border border-border-strong text-[14px]">
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingDept(null)} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">Cancel</button>
                <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold">Save Changes</button>
              </div>
            </form>
          )}
        </Modal>
      </div>
    );
  }

  if (tab === 'academic-years' || tab === 'semesters') {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">
              {tab === 'academic-years' ? 'Academic Year Management' : 'Semester Management'}
            </h1>
            <p className="text-[14px] text-on-surface-muted">Add, edit, activate, or remove institutional calendar schedules and teaching terms</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingTerm(null);
              setTermModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
          >
            <Plus className="w-4 h-4" /> Add {tab === 'academic-years' ? 'Academic Year' : 'Semester'}
          </button>
        </div>
        <div className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Academic Year</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Semester</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Start Date</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">End Date</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Status</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.academicTerms.map((term) => (
                  <tr key={term.id} className="hover:bg-background">
                    <td className="px-4 py-3 font-mono text-[13px] font-semibold text-on-surface whitespace-nowrap">{term.year}</td>
                    <td className="px-4 py-3 text-[14px] text-on-surface">
                      <span className="inline-flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-secondary shrink-0" />
                        {term.semester}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-on-surface-muted tabular-nums whitespace-nowrap">{term.startDate}</td>
                    <td className="px-4 py-3 text-[13px] text-on-surface-muted tabular-nums whitespace-nowrap">{term.endDate}</td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={term.status === 'Active' ? 'success' : term.status === 'Upcoming' ? 'secondary' : 'neutral'}>
                        {term.status}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTerm(term);
                            setTermModalOpen(true);
                          }}
                          aria-label={`Edit ${term.semester}`}
                          className="p-1.5 rounded border border-border text-on-surface-muted hover:text-secondary hover:bg-surface-subtle"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteAcademicTerm(term.id)}
                          aria-label={`Delete ${term.semester}`}
                          className="p-1.5 rounded border border-border text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <AcademicTermFormModal
          open={termModalOpen}
          onClose={() => {
            setTermModalOpen(false);
            setEditingTerm(null);
          }}
          initial={editingTerm}
          onSave={(payload) => {
            if (editingTerm) updateAcademicTerm(editingTerm.id, payload);
            else addAcademicTerm(payload);
          }}
          onDelete={editingTerm ? () => deleteAcademicTerm(editingTerm.id) : undefined}
        />
      </div>
    );
  }

  if (tab === 'classes') {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">Class / Division Management</h1>
            <p className="text-[14px] text-on-surface-muted">Create, update, or remove active divisions, homerooms, and class counselors</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingClass(null);
              setClassModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
          >
            <Plus className="w-4 h-4" /> Add Class / Division
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {state.classes.map((c) => {
            const enrolledList = state.students.filter((s) => studentBelongsToClass(s, c));
            const batches = c.labBatches && c.labBatches.length > 0 ? c.labBatches : ['B1', 'B2', 'B3'];
            const batchCounts = batches.map((b) => ({
              code: b,
              count: enrolledList.filter((s) => (s.labBatch ?? '').trim().toUpperCase() === b.toUpperCase()).length,
            }));
            const unassignedCount = enrolledList.filter((s) => {
              const b = (s.labBatch ?? '').trim().toUpperCase();
              return !b || !batches.some((x) => x.toUpperCase() === b);
            }).length;
            return (
              <article key={c.id} className="bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[12px] font-semibold text-secondary">{c.department} &bull; {c.semester}</span>
                    <h2 className="font-headline text-[17px] font-semibold text-on-surface truncate">{c.name}</h2>
                  </div>
                  <StatusBadge tone="primary">{c.room}</StatusBadge>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-on-surface-muted font-semibold">Batches:</span>
                  {batchCounts.map((b) => (
                    <button
                      key={b.code}
                      type="button"
                      onClick={() => {
                        setMappingBatchFilter(b.code);
                        setMappingClass(c);
                      }}
                      className="px-2 py-0.5 rounded bg-surface-subtle border border-border hover:border-secondary hover:text-secondary font-mono font-semibold text-on-surface transition-colors"
                    >
                      {b.code}: {b.count}
                    </button>
                  ))}
                  {unassignedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMappingBatchFilter('Unassigned');
                        setMappingClass(c);
                      }}
                      className="px-2 py-0.5 rounded bg-warning-container/60 border border-warning/30 font-mono font-semibold text-on-warning-container"
                    >
                      Unassigned: {unassignedCount}
                    </button>
                  )}
                </div>
                <div className="pt-3 border-t border-border flex items-center justify-between gap-2 text-[13px]">
                  <span className="text-on-surface-muted truncate">Counselor: <strong className="text-on-surface">{c.counselor}</strong></span>
                  <span className="font-mono tabular-nums text-on-surface whitespace-nowrap">{enrolledList.length} / {c.studentsCount}</span>
                </div>
                <div className="flex flex-wrap justify-between items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMappingBatchFilter('All');
                      setMappingClass(c);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-secondary/10 border border-secondary/30 text-[12px] font-semibold text-secondary hover:bg-secondary hover:text-on-secondary transition-colors"
                  >
                    <Layers className="w-3 h-3" /> Map Batches
                  </button>
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingClass(c);
                        setClassModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border text-[12px] font-semibold text-on-surface-muted hover:text-secondary hover:bg-surface-subtle"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteClass(c.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border text-[12px] font-semibold text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        <ClassFormModal
          open={classModalOpen}
          onClose={() => {
            setClassModalOpen(false);
            setEditingClass(null);
          }}
          initial={editingClass}
          departments={state.departments}
          facultyList={state.faculty}
          onSave={(payload) => {
            if (editingClass) updateClass(editingClass.id, payload);
            else addClass(payload);
          }}
          onDelete={editingClass ? () => deleteClass(editingClass.id) : undefined}
        />

        <LabBatchMapperModal
          open={Boolean(mappingClass)}
          onClose={() => setMappingClass(null)}
          division={mappingClass}
          initialBatchFilter={mappingBatchFilter}
        />
      </div>
    );
  }

  if (tab === 'students') {
    const list = state.students.filter((s) => {
      const pct = s.total > 0 ? (s.attended / s.total) * 100 : 100;
      const mDept = deptFilter === 'All' || s.department === deptFilter;
      const mDef = !onlyDefaulters || pct < state.config.minAttendancePct;
      const mQ =
        !search.trim() ||
        s.name.toLowerCase().includes(search.toLowerCase()) ||
        s.rollNo.toLowerCase().includes(search.toLowerCase());
      return mDept && mDef && mQ;
    });

    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">Student Management</h1>
            <p className="text-[14px] text-on-surface-muted">
              Track individual attendance eligibility against {state.config.minAttendancePct}% threshold
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadExcelXlsx(
                  'amg-students-attendance',
                  'Students',
                  'Student Attendance Directory',
                  ['Roll No', 'Name', 'Department', 'Class', 'Division', 'Attended', 'Total', 'Percentage'],
                  list.map((s) => [s.rollNo, s.name, s.department, s.classLabel, s.division, s.attended, s.total, `${s.total > 0 ? ((s.attended / s.total) * 100).toFixed(1) : '0.0'}%`]),
                );
                pushToast('Exported student attendance as Excel (.xlsx).', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold text-on-surface hover:bg-surface-subtle"
            >
              <FileSpreadsheet className="w-4 h-4 text-success" /> Excel
            </button>
            <button
              type="button"
              onClick={() => {
                downloadPdfReport(
                  'amg-students-attendance',
                  'Student Attendance Directory',
                  ['Roll No', 'Name', 'Department', 'Class', 'Division', 'Attended', 'Total', 'Percentage'],
                  list.map((s) => [s.rollNo, s.name, s.department, s.classLabel, s.division, s.attended, s.total, `${s.total > 0 ? ((s.attended / s.total) * 100).toFixed(1) : '0.0'}%`]),
                );
                pushToast('Exported student attendance as PDF.', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold text-on-surface hover:bg-surface-subtle"
            >
              <FileText className="w-4 h-4 text-danger" /> PDF
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingStudent(null);
                setStudentModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
            >
              <Plus className="w-4 h-4" /> Add Student
            </button>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
          <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search roll no or student name..."
                className="w-full pl-9 pr-3 py-1.5 rounded border border-border bg-background text-[13px]"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="px-3 py-1.5 rounded border border-border bg-background text-[13px]">
                <option value="All">All Departments</option>
                {state.departments.map((d) => (
                  <option key={d.id} value={d.code}>{d.code}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setOnlyDefaulters((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded border text-[12px] font-semibold transition-colors ${
                  onlyDefaulters ? 'bg-danger-container border-danger/30 text-on-danger-container' : 'bg-surface border-border-strong text-on-surface'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Below {state.config.minAttendancePct}% Only
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Roll No</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Student Name</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Class &amp; Div</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Lectures</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Attendance</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Eligibility</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {list.map((s) => {
                  const pct = s.total > 0 ? (s.attended / s.total) * 100 : 100;
                  const eligible = pct >= state.config.minAttendancePct;
                  return (
                    <tr key={s.id} className="hover:bg-background">
                      <td className="px-4 py-3 font-mono text-[13px] font-semibold text-on-surface whitespace-nowrap">{s.rollNo}</td>
                      <td className="px-4 py-3">
                        <p className="text-[14px] font-semibold text-on-surface">{s.name}</p>
                        <p className="text-[12px] text-on-surface-muted">{s.email}</p>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-on-surface-muted whitespace-nowrap">{s.classLabel} &bull; {s.division}</td>
                      <td className="px-4 py-3 font-mono text-[13px] tabular-nums text-on-surface whitespace-nowrap">{s.attended} / {s.total}</td>
                      <td className="px-4 py-3 font-mono text-[13px] font-semibold tabular-nums text-on-surface whitespace-nowrap">{pct.toFixed(1)}%</td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={eligible ? 'success' : 'danger'} icon={eligible ? 'check' : 'warning'}>
                          {eligible ? 'Eligible' : 'Defaulter'}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStudent(s);
                              setStudentModalOpen(true);
                            }}
                            aria-label={`Edit ${s.name}`}
                            className="p-1.5 rounded border border-border text-on-surface-muted hover:text-secondary hover:bg-surface-subtle"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteStudent(s.id)}
                            aria-label={`Delete ${s.name}`}
                            className="p-1.5 rounded border border-border text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <StudentFormModal
          open={studentModalOpen}
          onClose={() => {
            setStudentModalOpen(false);
            setEditingStudent(null);
          }}
          initial={editingStudent}
          departments={state.departments}
          onSave={(payload) => {
            if (editingStudent) updateStudent(editingStudent.id, payload);
            else addStudent(payload);
          }}
          onDelete={editingStudent ? () => deleteStudent(editingStudent.id) : undefined}
        />
      </div>
    );
  }

  if (tab === 'faculty') {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">Faculty Management</h1>
            <p className="text-[14px] text-on-surface-muted">Add, edit, or remove teaching staff, assigned subjects, and active status</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingFaculty(null);
              setFacultyModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
          >
            <Plus className="w-4 h-4" /> Add Faculty
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {state.faculty.map((f) => (
            <article key={f.id} className="bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center font-headline text-[15px] font-semibold shrink-0">
                  {f.initials}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-[15px] font-semibold text-on-surface truncate">{f.name}</p>
                    {f.isSuperAdmin && (
                      <StatusBadge tone="primary">Super Admin</StatusBadge>
                    )}
                  </div>
                  <p className="text-[12px] text-on-surface-muted truncate">{f.designation} &bull; {f.department}</p>
                </div>
                <StatusBadge tone={f.activeToday ? 'success' : 'neutral'}>{f.activeToday ? 'Active' : 'Off'}</StatusBadge>
              </div>
              <div className="text-[12px] font-mono text-on-surface-muted truncate">{f.code || 'Not Provided'} &bull; {f.email}</div>
              <div className="text-[12px] text-on-surface flex flex-col gap-1 bg-surface-subtle/60 border border-border rounded px-3 py-2">
                <p className="truncate"><span className="text-on-surface-muted font-medium">Qual:</span> {f.qualification || 'Not Provided'}</p>
                <p className="line-clamp-2"><span className="text-on-surface-muted font-medium">Expertise:</span> {f.areaOfExpertise || 'Not Provided'}</p>
                <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px]">
                  <span><span className="text-on-surface-muted font-medium">Teaching:</span> {f.teachingExperience || 'Not Provided'}</span>
                  <span><span className="text-on-surface-muted font-medium">Industrial:</span> {f.industrialExperience || 'Not Provided'}</span>
                </p>
              </div>
              <div className="pt-2 border-t border-border flex items-center justify-between gap-2 text-[13px]">
                <span className="text-on-surface-muted truncate">Subjects: <strong className="text-on-surface font-mono">{f.subjects.length > 0 ? f.subjects.join(', ') : '—'}</strong></span>
                <span className="font-mono tabular-nums text-secondary font-semibold shrink-0">{f.sessionsConducted}</span>
              </div>
              <div className="flex justify-end gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingFaculty(f);
                    setFacultyModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border text-[12px] font-semibold text-on-surface-muted hover:text-secondary hover:bg-surface-subtle"
                >
                  <Pencil className="w-3 h-3" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => deleteFaculty(f.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border text-[12px] font-semibold text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                >
                  <Trash2 className="w-3 h-3" /> Delete
                </button>
              </div>
            </article>
          ))}
        </div>

        <FacultyFormModal
          open={facultyModalOpen}
          onClose={() => {
            setFacultyModalOpen(false);
            setEditingFaculty(null);
          }}
          initial={editingFaculty}
          departments={state.departments}
          onSave={(payload) => {
            if (editingFaculty) updateFaculty(editingFaculty.id, payload);
            else addFaculty(payload);
          }}
          onDelete={editingFaculty ? () => deleteFaculty(editingFaculty.id) : undefined}
        />
      </div>
    );
  }

  if (tab === 'subjects' || tab === 'courses') {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">
              {tab === 'courses' ? 'Course Management' : 'Subject Management'}
            </h1>
            <p className="text-[14px] text-on-surface-muted">Add, edit, or remove theory and laboratory curriculum across departments</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingSubject(null);
              setSubjectModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
          >
            <Plus className="w-4 h-4" /> Add {tab === 'courses' ? 'Course' : 'Subject'}
          </button>
        </div>

        <div className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Code</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Subject Name</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Type</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Department</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Class / Lab Scope &amp; Students</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Credits</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Lead Faculty</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.subjects.map((sub) => {
                  const mappedInfo = resolveSubjectLabStudents(sub, state.students);
                  return (
                    <tr key={sub.id} className="hover:bg-background">
                      <td className="px-4 py-3 font-mono text-[13px] font-semibold text-secondary whitespace-nowrap">{sub.code}</td>
                      <td className="px-4 py-3 text-[14px] font-semibold text-on-surface">{sub.name}</td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={sub.type === 'Lab' ? 'primary' : 'secondary'}>{sub.type}</StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-on-surface-muted whitespace-nowrap">{sub.department} &bull; {sub.semester}</td>
                      <td className="px-4 py-3 text-[12px] whitespace-nowrap">
                        <div className="flex flex-col gap-0.5">
                          <span className="font-medium text-on-surface">
                            {[
                              sub.yearLevel,
                              sub.division,
                              sub.type === 'Lab'
                                ? sub.labBatches?.length
                                  ? sub.labBatches.join(', ')
                                  : 'All Batches'
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' • ') || 'All Divisions'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setMappingSubject(sub)}
                            className="w-fit text-[11px] font-mono font-semibold text-secondary hover:underline"
                          >
                            {mappedInfo.students.length} students {mappedInfo.isExplicit ? '(Mapped)' : '(Auto)'}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-[13px] tabular-nums">{sub.credits}</td>
                      <td className="px-4 py-3 text-[13px] text-on-surface whitespace-nowrap">{sub.facultyName}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setMappingSubject(sub)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-secondary/10 border border-secondary/30 text-[11px] font-semibold text-secondary hover:bg-secondary hover:text-on-secondary transition-colors"
                          >
                            <Layers className="w-3 h-3" /> {sub.type === 'Lab' ? 'Map Batches' : 'Map Class'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSubject(sub);
                              setSubjectModalOpen(true);
                            }}
                            aria-label={`Edit ${sub.code}`}
                            className="p-1.5 rounded border border-border text-on-surface-muted hover:text-secondary hover:bg-surface-subtle"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSubject(sub.id)}
                            aria-label={`Delete ${sub.code}`}
                            className="p-1.5 rounded border border-border text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <SubjectFormModal
          open={subjectModalOpen}
          onClose={() => {
            setSubjectModalOpen(false);
            setEditingSubject(null);
          }}
          initial={editingSubject}
          departments={state.departments}
          facultyList={state.faculty}
          classes={state.classes}
          onSave={(payload) => {
            if (editingSubject) updateSubject(editingSubject.id, payload);
            else addSubject(payload);
          }}
          onDelete={editingSubject ? () => deleteSubject(editingSubject.id) : undefined}
        />

        <SubjectLabMapperModal
          open={Boolean(mappingSubject)}
          onClose={() => setMappingSubject(null)}
          subject={mappingSubject}
        />
      </div>
    );
  }

  if (tab === 'timetable') {
    return <HodTimetableManagement department="ALL" />;
  }

  if (tab === 'attendance') {
    const inspected = state.sessions.find((s) => s.id === inspectSessionId) ?? null;
    return (
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="font-headline text-[24px] font-bold text-on-surface">Attendance Management</h1>
          <p className="text-[14px] text-on-surface-muted">Review, override, and lock lecture/lab attendance records</p>
        </div>

        <div className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Session</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Date &amp; Slot</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Faculty</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Method</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Count</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted">Status</th>
                  <th className="px-4 py-3 text-[12px] font-semibold text-on-surface-muted text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {state.sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-background">
                    <td className="px-4 py-3">
                      <p className="text-[14px] font-semibold text-on-surface">{s.subjectCode} &bull; {s.subjectName}</p>
                      <p className="text-[12px] text-on-surface-muted">{s.lectureLabel} &bull; {s.classLabel} &bull; {s.room}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-[12px] text-on-surface-muted">{s.date}<br />{s.timeSlot}</td>
                    <td className="px-4 py-3 text-[13px] text-on-surface">{s.facultyName}</td>
                    <td className="px-4 py-3"><StatusBadge tone={s.method.includes('QR') ? 'secondary' : 'neutral'}>{s.method}</StatusBadge></td>
                    <td className="px-4 py-3 font-mono text-[13px] tabular-nums">{s.presentCount}/{s.totalCount}</td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={s.status === 'Completed' ? 'success' : s.status === 'In Progress' ? 'warning' : s.status === 'Draft' ? 'danger' : 'neutral'}>
                        {s.status}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setInspectSessionId(s.id)}
                          className="px-2.5 py-1.5 rounded border border-border-strong text-[12px] font-semibold hover:bg-surface-subtle"
                        >
                          Marks
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSession(s)}
                          aria-label={`Edit ${s.subjectCode} session`}
                          className="p-1.5 rounded border border-border text-on-surface-muted hover:text-secondary hover:bg-surface-subtle"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteSession(s.id)}
                          aria-label={`Delete ${s.subjectCode} session`}
                          className="p-1.5 rounded border border-border text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <Modal
          open={Boolean(inspected)}
          onClose={() => setInspectSessionId(null)}
          title={inspected ? `${inspected.subjectCode} • ${inspected.lectureLabel}` : ''}
          subtitle={inspected ? `${inspected.classLabel} · ${inspected.facultyName} · ${inspected.date}` : ''}
          maxWidth="max-w-xl"
        >
          {inspected && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col divide-y divide-border border border-border rounded-md overflow-hidden">
                {state.students.slice(0, 6).map((st) => {
                  const mark = inspected.marks[st.rollNo] ?? 'Present';
                  return (
                    <div key={st.rollNo} className="px-4 py-2.5 flex items-center justify-between gap-2 bg-surface">
                      <div>
                        <p className="text-[13px] font-semibold text-on-surface">{st.name}</p>
                        <p className="text-[11px] font-mono text-on-surface-muted">{st.rollNo}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        {(['Present', 'Absent', 'Late'] as StudentMarkStatus[]).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => updateSessionMark(inspected.id, st.rollNo, m)}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                              mark === m
                                ? m === 'Present'
                                  ? 'bg-success text-white'
                                  : m === 'Absent'
                                    ? 'bg-danger text-white'
                                    : 'bg-warning text-on-warning'
                                : 'bg-surface-subtle text-on-surface-muted hover:text-on-surface'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setInspectSessionId(null)} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">
                  Close
                </button>
                {inspected.status !== 'Completed' && (
                  <button
                    type="button"
                    onClick={() => {
                      finalizeSession(inspected.id);
                      setInspectSessionId(null);
                    }}
                    className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
                  >
                    Finalize &amp; Lock
                  </button>
                )}
              </div>
            </div>
          )}
        </Modal>

        <SessionFormModal
          open={Boolean(editingSession)}
          onClose={() => setEditingSession(null)}
          session={editingSession}
          subjects={state.subjects}
          classes={state.classes}
          onSave={(patch) => {
            if (editingSession) updateSession(editingSession.id, patch);
          }}
          onDelete={editingSession ? () => deleteSession(editingSession.id) : undefined}
        />
      </div>
    );
  }

  if (tab === 'reports') {
    return <ReportsAnalyticsView defaultDept="All" />;
  }

  if (tab === 'excel') {
    return (
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="font-headline text-[24px] font-bold text-on-surface">Excel / CSV Import &amp; Export</h1>
          <p className="text-[14px] text-on-surface-muted">Bulk upload attendance sheets with instant preview and validation</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded bg-secondary-container text-secondary flex items-center justify-center">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-headline text-[17px] font-semibold text-on-surface">Import Attendance Sheet</h2>
                <p className="text-[13px] text-on-surface-muted">Upload a CSV with columns: RollNo, Status</p>
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-on-surface">Target Session</span>
              <select value={importTargetSession} onChange={(e) => setImportTargetSession(e.target.value)} className="px-3 py-2 rounded border border-border-strong text-[13px]">
                {state.sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.subjectCode} • {s.lectureLabel} ({s.classLabel})
                  </option>
                ))}
              </select>
            </label>

            <label className="border-2 border-dashed border-border-strong rounded-md p-6 text-center cursor-pointer hover:border-secondary hover:bg-secondary-container/20 transition-colors">
              <FileSpreadsheet className="w-8 h-8 text-secondary mx-auto mb-2" />
              <p className="text-[13px] font-semibold text-on-surface">Click to choose Excel (.xlsx/.xls) or CSV file</p>
              <p className="text-[12px] text-on-surface-muted">Example columns: RollNo, Status</p>
              <input type="file" accept=".xlsx,.xls,.csv,.txt" onChange={handleFileUpload} className="sr-only" />
            </label>

            {parsedRows.length > 0 && (
              <div className="flex flex-col gap-3">
                <p className="text-[12px] font-semibold text-on-success-container">
                  Ready to import {parsedRows.length} validated rows
                </p>
                <button
                  type="button"
                  onClick={() => {
                    importAttendanceRows(parsedRows, importTargetSession);
                    setParsedRows([]);
                  }}
                  className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
                >
                  Apply Imported Attendance
                </button>
              </div>
            )}
          </div>

          <div className="bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded bg-success-container text-on-success-container flex items-center justify-center">
                  <Download className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-headline text-[17px] font-semibold text-on-surface">Download Templates &amp; Exports</h2>
                  <p className="text-[13px] text-on-surface-muted">Official Excel (.xlsx) &amp; PDF (.pdf) reports</p>
                </div>
              </div>
              <p className="text-[13px] text-on-surface-muted">
                Use the official AMG Attendance Management template to prepare bulk offline attendance records before uploading back into any lecture or laboratory session.
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  downloadBlankAttendanceTemplateXlsx(
                    state.students.slice(0, 8).map((s) => [s.rollNo, 'Present']),
                  );
                  pushToast('Downloaded Excel (.xlsx) attendance template.', 'success');
                }}
                className="w-full px-4 py-2.5 rounded border border-border-strong bg-surface text-[13px] font-semibold text-on-surface hover:bg-surface-subtle text-left flex items-center justify-between"
              >
                <span>Blank Attendance Template (.xlsx)</span>
                <FileSpreadsheet className="w-4 h-4 text-success" />
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadExcelXlsx(
                    'amg-all-sessions',
                    'All Sessions',
                    'All Attendance Sessions Report',
                    ['Subject', 'Lecture', 'Faculty', 'Class', 'Date', 'Method', 'Present', 'Total', 'Status'],
                    state.sessions.map((s) => [s.subjectCode, s.lectureLabel, s.facultyName, s.classLabel, s.date, s.method, s.presentCount, s.totalCount, s.status]),
                  );
                  pushToast('Exported all sessions as Excel (.xlsx).', 'success');
                }}
                className="w-full px-4 py-2.5 rounded border border-border-strong bg-surface text-[13px] font-semibold text-on-surface hover:bg-surface-subtle text-left flex items-center justify-between"
              >
                <span>Export All Sessions (.xlsx)</span>
                <FileSpreadsheet className="w-4 h-4 text-success" />
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadPdfReport(
                    'amg-all-sessions',
                    'All Attendance Sessions Report',
                    ['Subject', 'Lecture', 'Faculty', 'Class', 'Date', 'Method', 'Present', 'Total', 'Status'],
                    state.sessions.map((s) => [s.subjectCode, s.lectureLabel, s.facultyName, s.classLabel, s.date, s.method, s.presentCount, s.totalCount, s.status]),
                  );
                  pushToast('Exported all sessions as PDF.', 'success');
                }}
                className="w-full px-4 py-2.5 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover text-left flex items-center justify-between"
              >
                <span>Export All Sessions (.pdf)</span>
                <FileText className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (tab === 'config') {
    return (
      <div className="flex flex-col gap-5 max-w-3xl">
        <div>
          <h1 className="font-headline text-[24px] font-bold text-on-surface">System Configuration</h1>
          <p className="text-[14px] text-on-surface-muted">
            Global policies apply immediately to Faculty QR verification and Student eligibility checks
          </p>
        </div>

        <form
          className="bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            updateConfig(cfg);
          }}
        >
          <div className="flex items-center gap-2 text-primary font-semibold text-[14px]">
            <Sliders className="w-4 h-4" /> Attendance Policies &amp; Security
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-on-surface">Minimum Attendance Threshold (%)</span>
              <input
                type="number"
                min={50}
                max={95}
                value={cfg.minAttendancePct}
                onChange={(e) => setCfg({ ...cfg, minAttendancePct: Number(e.target.value) })}
                className="px-3 py-2 rounded border border-border-strong font-mono text-[14px]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-on-surface">
                QR Code Rotation Interval (seconds, default 120s / 2 min)
              </span>
              <input
                type="number"
                min={10}
                max={600}
                value={cfg.qrRotationSec}
                onChange={(e) => setCfg({ ...cfg, qrRotationSec: Number(e.target.value) })}
                className="px-3 py-2 rounded border border-border-strong font-mono text-[14px]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-on-surface">Default Geo-Fence Radius (meters)</span>
              <input
                type="number"
                min={10}
                max={250}
                value={cfg.defaultGeoRadiusMeters}
                onChange={(e) => setCfg({ ...cfg, defaultGeoRadiusMeters: Number(e.target.value) })}
                className="px-3 py-2 rounded border border-border-strong font-mono text-[14px]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-on-surface">Daily HOD Lock Time</span>
              <input
                type="text"
                value={cfg.dailyLockTime}
                onChange={(e) => setCfg({ ...cfg, dailyLockTime: e.target.value })}
                className="px-3 py-2 rounded border border-border-strong font-mono text-[14px]"
              />
            </label>
          </div>

          <label className="flex items-center gap-2.5 pt-2 cursor-pointer">
            <input
              type="checkbox"
              checked={cfg.requireGeoFence}
              onChange={(e) => setCfg({ ...cfg, requireGeoFence: e.target.checked })}
              className="w-4 h-4 accent-secondary rounded"
            />
            <span className="text-[13px] font-medium text-on-surface">
              Enforce classroom GPS geo-fencing by default for all QR sessions
            </span>
          </label>

          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={resetDemoData}
              className="px-3 py-2 rounded border border-danger/30 text-danger text-[12px] font-semibold hover:bg-danger-container/50"
            >
              Reset Demo Data
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
            >
              <CheckCircle2 className="w-4 h-4" /> Save Configuration
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Profile & Account Security
  return (
    <ProfileSecurityPanel
      extraRows={[
        { label: 'Institution', value: state.config.institutionName },
        { label: 'Academic Term', value: `${state.config.academicYear} • ${state.config.activeSemester}` },
      ]}
    />
  );
};
