import React, { useMemo, useState } from 'react';
import {
  GraduationCap,
  LayoutDashboard,
  BadgeCheck,
  Users,
  BookOpen,
  DoorOpen,
  CalendarDays,
  ClipboardCheck,
  History,
  UserCheck,
  BarChart3,
  FileUp,
  User,
  LogOut,
  Menu,
  X,
  Bell,
  Download,
  Lock,
  Plus,
  Pencil,
  Trash2,
  FileSpreadsheet,
  FileText,
  Layers,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import {
  downloadExcelXlsx,
  downloadPdfReport,
  downloadStudentUploadTemplateXlsx,
  downloadTimetableUploadTemplateXlsx,
} from '../../utils/exportCsv';
import { RoleSwitcherBar, StatusBadge } from '../shared/UiPrimitives';
import { ReportsAnalyticsView } from '../shared/ReportsAnalyticsView';
import { ProfileSecurityPanel } from '../shared/ProfileSecurityPanel';
import { HodStudentManagement } from './HodStudentManagement';
import { HodTimetableManagement } from './HodTimetableManagement';
import { HodDynamicReports } from './HodDynamicReports';
import {
  ClassFormModal,
  FacultyFormModal,
  SubjectFormModal,
} from '../shared/CrudModals';
import { LabBatchMapperModal, studentBelongsToClass } from '../shared/LabBatchMapperModal';
import { SubjectLabMapperModal, resolveSubjectLabStudents } from '../shared/SubjectLabMapperModal';
import type {
  ClassDivision,
  FacultyMember,
  Subject,
  YearLevel,
} from '../../types';

const HOD_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'faculty', label: 'Faculty Management', icon: BadgeCheck },
  { id: 'students', label: 'Student Management', icon: Users },
  { id: 'subjects', label: 'Subject Management', icon: BookOpen },
  { id: 'classes', label: 'Class / Division Management', icon: DoorOpen },
  { id: 'timetable', label: 'Timetable Management', icon: CalendarDays },
  { id: 'attendance', label: 'Attendance Overview', icon: ClipboardCheck },
  { id: 'faculty-records', label: 'Faculty Attendance Records', icon: History },
  { id: 'student-records', label: 'Student Attendance Records', icon: UserCheck },
  { id: 'reports', label: 'Attendance Reports', icon: BarChart3 },
  { id: 'excel', label: 'Excel Import / Export', icon: FileUp },
];

export const HodPortal: React.FC = () => {
  const {
    state,
    signOut,
    toggleDepartmentLock,
    markAllNotificationsRead,
    addFaculty,
    updateFaculty,
    deleteFaculty,
    addSubject,
    updateSubject,
    deleteSubject,
    addClass,
    updateClass,
    deleteClass,
    pushToast,
  } = useCampus();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [classYearFilter, setClassYearFilter] = useState<'All' | YearLevel>('All');
  const [classSemFilter, setClassSemFilter] = useState('All');
  const [reportsMode, setReportsMode] = useState<'dynamic' | 'analytics'>('dynamic');

  // CRUD Modal states
  const [facultyModalOpen, setFacultyModalOpen] = useState(false);
  const [editingFaculty, setEditingFaculty] = useState<FacultyMember | null>(null);
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [mappingSubject, setMappingSubject] = useState<Subject | null>(null);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassDivision | null>(null);
  const [mappingClass, setMappingClass] = useState<ClassDivision | null>(null);
  const [mappingBatchFilter, setMappingBatchFilter] = useState<string>('All');

  const cseDept = state.departments.find((d) => d.code === 'CSE');
  const notifications = state.notifications.filter((n) => n.role === 'hod' || n.role === 'all');
  const unreadCount = notifications.filter((n) => !n.read).length;

  const cseFaculty = useMemo(
    () => state.faculty.filter((f) => f.department === 'CSE' || f.department === 'ASH' || f.department === 'To Be Confirmed'),
    [state.faculty],
  );
  const cseStudents = useMemo(() => state.students.filter((s) => s.department === 'CSE'), [state.students]);
  const cseSubjects = useMemo(() => state.subjects.filter((s) => s.department === 'CSE'), [state.subjects]);
  const cseClasses = useMemo(() => state.classes.filter((c) => c.department === 'CSE'), [state.classes]);
  const cseSessions = useMemo(() => state.sessions.filter((s) => s.department === 'CSE'), [state.sessions]);

  const classBars = useMemo(() => {
    const threshold = state.config.minAttendancePct;
    return cseClasses.map((cls) => {
      const prefix = cls.name.split('•')[0].trim().toLowerCase();
      const matched = cseStudents.filter(
        (s) =>
          (s.classLabel.toLowerCase() === prefix || (cls.yearLevel && s.yearLevel === cls.yearLevel)) &&
          s.division.toLowerCase() === cls.division.toLowerCase(),
      );
      const avg =
        matched.length > 0
          ? matched.reduce((sum, s) => sum + (s.total > 0 ? (s.attended / s.total) * 100 : 100), 0) / matched.length
          : 0;
      const tone = avg >= 85 ? 'bg-success' : avg >= threshold ? 'bg-secondary' : matched.length === 0 ? 'bg-border-strong' : 'bg-warning';
      return { label: cls.name, pct: avg, count: matched.length, tone };
    });
  }, [cseClasses, cseStudents, state.config.minAttendancePct]);

  const lowAttendanceHighlight = useMemo(
    () =>
      cseStudents
        .filter((s) => s.total > 0 && (s.attended / s.total) * 100 < state.config.minAttendancePct)
        .map((s) => ({
          rollNo: s.rollNo,
          name: s.name,
          division: `${s.classLabel} • ${s.division}`,
          pct: (s.attended / s.total) * 100,
        }))
        .sort((a, b) => a.pct - b.pct)
        .slice(0, 6),
    [cseStudents, state.config.minAttendancePct],
  );

  const navigate = (tab: string) => {
    setActiveTab(tab);
    setMobileDrawer(false);
  };

  const handleExportDeptExcel = () => {
    downloadExcelXlsx(
      'amg-cse-department-attendance',
      'CSE Attendance',
      'CSE Department Student Attendance Register',
      ['Roll No', 'Student Name', 'Class', 'Division', 'Attended', 'Total', 'Attendance %', 'Status'],
      cseStudents.map((s) => {
        const pct = s.total > 0 ? ((s.attended / s.total) * 100).toFixed(1) : '0.0';
        return [s.rollNo, s.name, s.classLabel, s.division, s.attended, s.total, `${pct}%`, s.status];
      }),
      ['Department: Computer Science & Engineering (CSE)', `Term: ${state.config.academicYear} (${state.config.activeSemester})`],
    );
    pushToast('Exported CSE department attendance as Excel (.xlsx).', 'success');
  };

  const handleExportDeptPdf = () => {
    const avgDept =
      cseStudents.length > 0
        ? (
            cseStudents.reduce((sum, s) => sum + (s.total > 0 ? (s.attended / s.total) * 100 : 100), 0) /
            cseStudents.length
          ).toFixed(1)
        : '0.0';
    downloadPdfReport(
      'amg-cse-department-attendance',
      'CSE Department Attendance Report',
      ['Roll No', 'Student Name', 'Class', 'Division', 'Attended', 'Total', 'Attendance %', 'Status'],
      cseStudents.map((s) => {
        const pct = s.total > 0 ? ((s.attended / s.total) * 100).toFixed(1) : '0.0';
        return [s.rollNo, s.name, s.classLabel, s.division, s.attended, s.total, `${pct}%`, s.status];
      }),
      ['Department: CSE', `Term: ${state.config.academicYear}`],
      [
        { label: 'Students', value: String(cseStudents.length) },
        { label: 'Faculty', value: String(cseFaculty.length) },
        { label: 'Avg Attendance', value: `${avgDept}%` },
        { label: 'Sessions', value: String(cseSessions.length) },
      ],
    );
    pushToast('Exported CSE department attendance as PDF.', 'success');
  };

  const renderSidebar = (isMobile = false) => (
    <div className="flex flex-col h-full justify-between">
      <div className="flex flex-col min-h-0 flex-1">
        <div className="h-16 px-4 flex items-center justify-between border-b border-on-primary/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded bg-secondary text-on-secondary flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold leading-tight text-on-primary truncate">AMG Attendance</p>
              <p className="text-[11px] font-semibold text-primary-container leading-tight truncate">HOD Portal • CSE</p>
            </div>
          </div>
          {isMobile && (
            <button
              type="button"
              aria-label="Close sidebar"
              onClick={() => setMobileDrawer(false)}
              className="p-1.5 rounded text-primary-container hover:bg-sidebar-active"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav aria-label="HOD navigation" className="p-3 flex flex-col gap-0.5 overflow-y-auto sidebar-scroll flex-1">
          {HOD_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded text-left text-[13px] transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-secondary text-on-secondary font-semibold'
                    : 'text-primary-container hover:bg-sidebar-active font-normal'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-on-primary/10 flex flex-col gap-0.5 shrink-0">
        <button
          type="button"
          onClick={() => navigate('profile')}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded text-left text-[13px] transition-colors ${
            activeTab === 'profile'
              ? 'bg-secondary text-on-secondary font-semibold'
              : 'text-primary-container hover:bg-sidebar-active'
          }`}
        >
          <User className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          <span>Profile</span>
        </button>
        <button
          type="button"
          onClick={signOut}
          className="w-full flex items-center gap-3 px-3 py-2 rounded text-left text-[13px] text-primary-container hover:bg-sidebar-active transition-colors"
        >
          <LogOut className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  const renderMainContent = () => {
    if (activeTab === 'reports') {
      return (
        <div className="flex flex-col gap-4 max-w-7xl mx-auto">
          <div className="flex items-center gap-2 border-b border-border pb-2 print:hidden">
            <button
              type="button"
              onClick={() => setReportsMode('dynamic')}
              className={`px-3 py-1.5 rounded text-[13px] font-semibold transition-colors ${
                reportsMode === 'dynamic'
                  ? 'bg-secondary text-on-secondary'
                  : 'text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface'
              }`}
            >
              Dynamic Student &amp; Faculty Reports
            </button>
            <button
              type="button"
              onClick={() => setReportsMode('analytics')}
              className={`px-3 py-1.5 rounded text-[13px] font-semibold transition-colors ${
                reportsMode === 'analytics'
                  ? 'bg-secondary text-on-secondary'
                  : 'text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface'
              }`}
            >
              Summary Analytics
            </button>
          </div>
          {reportsMode === 'dynamic' ? (
            <HodDynamicReports department="CSE" initialView="student" />
          ) : (
            <ReportsAnalyticsView defaultDept="CSE" />
          )}
        </div>
      );
    }

    if (activeTab === 'faculty-records') {
      return <HodDynamicReports department="CSE" initialView="faculty" />;
    }

    if (activeTab === 'student-records') {
      return <HodDynamicReports department="CSE" initialView="student" />;
    }

    if (activeTab === 'profile') {
      return (
        <ProfileSecurityPanel
          extraRows={[
            { label: 'Scope', value: 'Computer Science & Engineering (CSE)' },
            { label: 'Active Divisions', value: `${cseClasses.length} Divisions` },
          ]}
        />
      );
    }

    if (activeTab === 'faculty') {
      return (
        <div className="flex flex-col gap-6 max-w-7xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-headline text-[24px] font-bold text-on-surface">
                {activeTab === 'faculty' ? 'CSE Faculty Management' : 'Faculty Attendance Records'}
              </h1>
              <p className="text-[14px] text-on-surface-muted mt-0.5">
                Add, update, or remove department faculty assignments and track daily verification activity.
              </p>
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
          <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1060px] text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-surface-subtle border-b border-border text-[12px] font-semibold text-on-surface-muted">
                    <th className="px-4 py-3">Code / Dept</th>
                    <th className="px-4 py-3">Full Name &amp; Email</th>
                    <th className="px-4 py-3">Designation &amp; Qualification</th>
                    <th className="px-4 py-3">Area of Expertise</th>
                    <th className="px-4 py-3">Experience</th>
                    <th className="px-4 py-3">Subjects</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {cseFaculty.map((f) => (
                    <tr key={f.id} className="hover:bg-background align-top">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-mono text-[11px] text-on-surface-muted">{f.code || 'Not Provided'}</p>
                        <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold ${f.department === 'To Be Confirmed' ? 'bg-warning-container text-on-warning-container' : 'bg-surface-subtle text-on-surface'}`}>
                          {f.department}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-semibold text-on-surface">{f.name}</p>
                          {f.isSuperAdmin && (
                            <StatusBadge tone="primary">Super Admin</StatusBadge>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-on-surface-muted">{f.email}</p>
                      </td>
                      <td className="px-4 py-3 max-w-[230px]">
                        <p className="text-on-surface font-medium">{f.designation}</p>
                        <p className="text-[11px] text-on-surface-muted mt-0.5">{f.qualification || 'Not Provided'}</p>
                      </td>
                      <td className="px-4 py-3 text-[12px] text-on-surface-muted max-w-[200px]">
                        {f.areaOfExpertise || 'Not Provided'}
                      </td>
                      <td className="px-4 py-3 text-[12px] whitespace-nowrap">
                        <p><span className="text-on-surface-muted">Teach:</span> <span className="font-medium text-on-surface">{f.teachingExperience || 'Not Provided'}</span></p>
                        <p><span className="text-on-surface-muted">Ind:</span> <span className="font-medium text-on-surface">{f.industrialExperience || 'Not Provided'}</span></p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[12px]">
                        {f.subjects.length > 0 ? f.subjects.join(', ') : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge tone={f.activeToday ? 'success' : 'neutral'}>
                          {f.activeToday ? 'Active Today' : 'Off Duty'}
                        </StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFaculty(f);
                              setFacultyModalOpen(true);
                            }}
                            aria-label={`Edit ${f.name}`}
                            className="p-1.5 rounded border border-border text-on-surface-muted hover:text-secondary hover:bg-surface-subtle"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteFaculty(f.id)}
                            aria-label={`Delete ${f.name}`}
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
          </section>

          <FacultyFormModal
            open={facultyModalOpen}
            onClose={() => {
              setFacultyModalOpen(false);
              setEditingFaculty(null);
            }}
            initial={editingFaculty}
            departments={state.departments}
            defaultDepartment="CSE"
            onSave={(payload) => {
              if (editingFaculty) updateFaculty(editingFaculty.id, payload);
              else addFaculty(payload);
            }}
            onDelete={editingFaculty ? () => deleteFaculty(editingFaculty.id) : undefined}
          />
        </div>
      );
    }

    if (activeTab === 'students') {
      return <HodStudentManagement department="CSE" mode="manage" />;
    }

    if (activeTab === 'subjects') {
      return (
        <div className="flex flex-col gap-6 max-w-7xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-headline text-[24px] font-bold text-on-surface">CSE Subject Management</h1>
              <p className="text-[14px] text-on-surface-muted mt-0.5">Add, edit, or remove theory and laboratory subjects assigned in CSE.</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingSubject(null);
                setSubjectModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
            >
              <Plus className="w-4 h-4" /> Add Subject
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {cseSubjects.map((sub) => {
              const mappedInfo = resolveSubjectLabStudents(sub, state.students);
              return (
                <article key={sub.id} className="bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col gap-2">
                  <div className="flex items-start justify-between">
                    <span className="font-mono text-[12px] font-semibold text-secondary">{sub.code}</span>
                    <StatusBadge tone={sub.type === 'Lab' ? 'secondary' : 'primary'}>{sub.type}</StatusBadge>
                  </div>
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">{sub.name}</h2>
                  <p className="text-[13px] text-on-surface-muted">
                    {sub.semester} • {sub.credits} Credits
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] pt-1">
                    <span className="px-2 py-0.5 rounded bg-surface-subtle border border-border font-medium text-on-surface">
                      {[sub.yearLevel, sub.classLabel, sub.division].filter(Boolean).join(' • ') || 'All Divisions'}
                    </span>
                    {sub.type === 'Lab' &&
                      (sub.labBatches?.length ? sub.labBatches : ['All Batches']).map((b) => (
                        <span
                          key={b}
                          className="px-1.5 py-0.5 rounded bg-surface-subtle border border-border font-mono font-semibold text-secondary"
                        >
                          {b}
                        </span>
                      ))}
                    <span className="text-on-surface-muted font-mono">
                      ({mappedInfo.students.length} {mappedInfo.isExplicit ? 'mapped' : 'auto'})
                    </span>
                  </div>
                  <div className="pt-2 border-t border-border mt-1 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] text-on-surface font-medium truncate">{sub.facultyName}</p>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setMappingSubject(sub)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-secondary/10 border border-secondary/30 text-secondary text-[11px] font-semibold hover:bg-secondary hover:text-on-secondary transition-colors"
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
                  </div>
                </article>
              );
            })}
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
            defaultDepartment="CSE"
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

    if (activeTab === 'classes') {
      const uniqueSems = Array.from(new Set(cseClasses.map((c) => c.semester))).sort();
      const filteredClasses = cseClasses.filter((c) => {
        if (classYearFilter !== 'All' && (c.yearLevel ?? 'SY') !== classYearFilter) return false;
        if (classSemFilter !== 'All' && c.semester !== classSemFilter) return false;
        return true;
      });
      return (
        <div className="flex flex-col gap-5 max-w-7xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-headline text-[24px] font-bold text-on-surface">
                Division Management (Year &amp; Semester Wise)
              </h1>
              <p className="text-[14px] text-on-surface-muted mt-0.5">
                Create, update, or remove FY, SY, TY, and BTech divisions with semesters, lab batches, rooms, and counselors.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingClass(null);
                setClassModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
            >
              <Plus className="w-4 h-4" /> Create Division
            </button>
          </div>

          <section className="bg-surface border border-border rounded-md p-3.5 shadow-sm flex flex-wrap items-center gap-2.5">
            {(['All', 'FY', 'SY', 'TY', 'BTech'] as const).map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setClassYearFilter(yr)}
                className={`px-3 py-1.5 rounded text-[12px] font-semibold border transition-colors ${
                  classYearFilter === yr
                    ? 'bg-secondary text-on-secondary border-secondary'
                    : 'bg-surface border-border-strong text-on-surface hover:bg-surface-subtle'
                }`}
              >
                {yr === 'All' ? 'All Years' : yr}
              </button>
            ))}
            <select
              aria-label="Filter divisions by semester"
              value={classSemFilter}
              onChange={(e) => setClassSemFilter(e.target.value)}
              className="ml-auto px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px]"
            >
              <option value="All">All Semesters</option>
              {uniqueSems.map((sem) => (
                <option key={sem} value={sem}>{sem}</option>
              ))}
            </select>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredClasses.map((c) => {
              const enrolledList = cseStudents.filter((s) => studentBelongsToClass(s, c));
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
                <article key={c.id} className="bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 mb-1">
                        <StatusBadge tone="primary">{c.yearLevel ?? 'SY'}</StatusBadge>
                        <StatusBadge tone="neutral">{c.semester}</StatusBadge>
                      </div>
                      <h2 className="font-title text-[16px] font-semibold text-on-surface truncate">{c.name}</h2>
                    </div>
                    <span className="font-mono text-[12px] text-on-surface-muted shrink-0">{c.room}</span>
                  </div>
                  <p className="text-[13px] text-on-surface-muted">
                    Capacity: <strong className="text-on-surface">{c.studentsCount}</strong> • Enrolled:{' '}
                    <strong className="text-secondary">{enrolledList.length}</strong>
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-on-surface-muted font-semibold">Lab Batches:</span>
                    {batchCounts.map((b) => (
                      <button
                        key={b.code}
                        type="button"
                        onClick={() => {
                          setMappingBatchFilter(b.code);
                          setMappingClass(c);
                        }}
                        title={`View & map students in batch ${b.code}`}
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
                        title="Map unassigned students into lab batches"
                        className="px-2 py-0.5 rounded bg-warning-container/60 border border-warning/30 font-mono font-semibold text-on-warning-container hover:border-warning transition-colors"
                      >
                        Unassigned: {unassignedCount}
                      </button>
                    )}
                  </div>
                  <div className="pt-2 border-t border-border mt-1 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[12px] text-on-surface truncate">Counselor: {c.counselor}</p>
                    <div className="inline-flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setMappingBatchFilter('All');
                          setMappingClass(c);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-secondary/10 border border-secondary/30 text-secondary text-[11px] font-semibold hover:bg-secondary hover:text-on-secondary transition-colors"
                      >
                        <Layers className="w-3 h-3" /> Map Batches
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingClass(c);
                          setClassModalOpen(true);
                        }}
                        aria-label={`Edit ${c.name}`}
                        className="p-1.5 rounded border border-border text-on-surface-muted hover:text-secondary hover:bg-surface-subtle"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteClass(c.id)}
                        aria-label={`Delete ${c.name}`}
                        className="p-1.5 rounded border border-border text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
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
            defaultDepartment="CSE"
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

    if (activeTab === 'timetable' || activeTab === 'attendance' || activeTab === 'excel') {
      if (activeTab === 'excel') {
        return (
          <div className="flex flex-col gap-5 max-w-5xl mx-auto">
            <div>
              <h1 className="font-headline text-[24px] font-bold text-on-surface">CSE Excel Templates, Import &amp; Export</h1>
              <p className="text-[14px] text-on-surface-muted mt-0.5">
                Download official Excel upload templates for students and timetables, or export attendance reports.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
                <div>
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">Student List Upload (FY / SY / TY / BTech)</h2>
                  <p className="text-[13px] text-on-surface-muted mt-1">
                    Download the ready-to-fill .xlsx template with RollNo, Year, Semester, Division, and Lab Batch columns.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadStudentUploadTemplateXlsx('CSE', cseClasses);
                      pushToast('Downloaded Student Upload Template (.xlsx).', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold hover:bg-surface-subtle"
                  >
                    <Download className="w-4 h-4 text-secondary" /> Template (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('students')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
                  >
                    <FileUp className="w-4 h-4" /> Open Student Upload
                  </button>
                </div>
              </div>

              <div className="bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
                <div>
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">Timetable Excel Upload</h2>
                  <p className="text-[13px] text-on-surface-muted mt-1">
                    Includes a reference sheet of live CSE divisions, subjects, and faculty for accurate schedule uploads.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      downloadTimetableUploadTemplateXlsx('CSE', cseClasses, cseSubjects, cseFaculty, state.timetable);
                      pushToast('Downloaded complete 1-week Timetable Upload Template (.xlsx).', 'success');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold hover:bg-surface-subtle"
                  >
                    <Download className="w-4 h-4 text-secondary" /> Template (.xlsx)
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('timetable')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
                  >
                    <CalendarDays className="w-4 h-4" /> Open Timetable Upload
                  </button>
                </div>
              </div>
            </div>

            <div className="bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-title text-[16px] font-semibold text-on-surface">CSE Master Attendance Register</h2>
                <p className="text-[13px] text-on-surface-muted mt-1">
                  Includes {cseStudents.length} active student records and current attendance percentages.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleExportDeptExcel}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded border border-border-strong bg-surface text-on-surface text-[13px] font-semibold hover:bg-surface-subtle"
                >
                  <FileSpreadsheet className="w-4 h-4 text-success" />
                  <span>Export Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportDeptPdf}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
                >
                  <FileText className="w-4 h-4" />
                  <span>Export PDF (.pdf)</span>
                </button>
              </div>
            </div>
          </div>
        );
      }

      if (activeTab === 'timetable') {
        return <HodTimetableManagement department="CSE" />;
      }

      return (
        <div className="flex flex-col gap-6 max-w-7xl mx-auto">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">CSE Attendance Overview</h1>
            <p className="text-[14px] text-on-surface-muted mt-0.5">Live and completed sessions across CSE.</p>
          </div>
          <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-surface-subtle border-b border-border text-[12px] font-semibold text-on-surface-muted">
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Class</th>
                    <th className="px-4 py-3">Faculty</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Attendance</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {cseSessions.map((ses) => (
                    <tr key={ses.id} className="hover:bg-background">
                      <td className="px-4 py-3 font-medium">
                        {ses.subjectCode} • {ses.lectureLabel}
                      </td>
                      <td className="px-4 py-3 text-on-surface-muted">{ses.classLabel}</td>
                      <td className="px-4 py-3">{ses.facultyName}</td>
                      <td className="px-4 py-3 font-mono text-[12px]">{ses.timeSlot}</td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        {ses.presentCount} / {ses.totalCount}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge
                          tone={
                            ses.status === 'Completed'
                              ? 'success'
                              : ses.status === 'In Progress'
                                ? 'secondary'
                                : ses.status === 'Draft'
                                  ? 'warning'
                                  : 'neutral'
                          }
                        >
                          {ses.status}
                        </StatusBadge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      );
    }

    // Default HOD Dashboard Overview faithfully matching HODDashboard.html
    return (
      <div className="flex flex-col gap-6 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] sm:text-[26px] font-bold leading-tight text-on-surface">
              Department Dashboard
            </h1>
            <p className="text-[14px] text-on-surface-muted mt-0.5">
              Computer Science &amp; Engineering &bull; {state.config.academicYear} ({state.config.activeSemester})
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {cseDept && (
              <button
                type="button"
                onClick={() => toggleDepartmentLock(cseDept.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded border text-[13px] font-semibold transition-colors ${
                  cseDept.dailyLocked
                    ? 'bg-success-container border-success/40 text-on-success-container'
                    : 'bg-surface border-border-strong text-on-surface hover:bg-surface-subtle'
                }`}
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                <span>{cseDept.dailyLocked ? 'Daily Locked' : 'Lock Daily Attendance'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportDeptExcel}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-on-surface text-[13px] font-semibold hover:bg-surface-subtle transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 text-success" aria-hidden="true" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportDeptPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover transition-colors"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>PDF Report</span>
            </button>
          </div>
        </div>

        {/* 6 Live KPI Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-on-surface-muted">Dept Students</span>
            <p className="font-headline text-[26px] font-bold text-on-surface tabular-nums">{cseStudents.length}</p>
            <span className="text-[12px] text-on-surface-muted">FY, SY, TY &amp; BTech</span>
          </article>
          <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-on-surface-muted">Dept Faculty</span>
            <p className="font-headline text-[26px] font-bold text-on-surface tabular-nums">{cseFaculty.length}</p>
            <span className="text-[12px] text-on-success-container">
              {cseFaculty.filter((f) => f.activeToday).length} active today
            </span>
          </article>
          <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-on-surface-muted">Total Subjects</span>
            <p className="font-headline text-[26px] font-bold text-on-surface tabular-nums">{cseSubjects.length}</p>
            <span className="text-[12px] text-on-surface-muted">Theory &amp; Labs</span>
          </article>
          <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-on-surface-muted">Divisions</span>
            <p className="font-headline text-[26px] font-bold text-on-surface tabular-nums">{cseClasses.length}</p>
            <span className="text-[12px] text-on-surface-muted">{cseSessions.length} sessions</span>
          </article>
          <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-on-surface-muted">Avg Attendance</span>
            <p className="font-headline text-[26px] font-bold text-secondary tabular-nums">
              {cseStudents.length > 0
                ? (
                    cseStudents.reduce(
                      (sum, s) => sum + (s.total > 0 ? (s.attended / s.total) * 100 : 100),
                      0,
                    ) / cseStudents.length
                  ).toFixed(1)
                : '0.0'}
              %
            </p>
            <span className="text-[12px] text-on-success-container">Target {state.config.minAttendancePct}%</span>
          </article>
          <article className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-on-surface-muted">Low Attendance</span>
            <p className="font-headline text-[26px] font-bold text-danger tabular-nums">
              {cseStudents.filter((s) => s.total > 0 && (s.attended / s.total) * 100 < state.config.minAttendancePct).length}
            </p>
            <span className="text-[12px] text-on-danger-container">Below {state.config.minAttendancePct}%</span>
          </article>
        </section>

        {/* Class-wise Bars + Low Attendance Table */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                Class-wise Attendance (CSE)
              </h2>
              <button
                type="button"
                onClick={() => navigate('reports')}
                className="text-[12px] font-semibold text-secondary hover:underline"
              >
                View Reports
              </button>
            </div>
            <div className="flex flex-col gap-4">
              {classBars.map((bar) => (
                <div key={bar.label} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-medium text-on-surface">{bar.label}</span>
                    <span className="font-mono font-semibold text-on-surface tabular-nums">{bar.pct.toFixed(1)}%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-subtle overflow-hidden">
                    <div className={`h-full rounded-full ${bar.tone}`} style={{ width: `${bar.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                Low Attendance Students (&lt;75%)
              </h2>
              <button
                type="button"
                onClick={() => navigate('students')}
                className="text-[12px] font-semibold text-secondary hover:underline"
              >
                View All
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="border-b border-border text-[12px] font-semibold text-on-surface-muted">
                    <th className="py-2 pr-2">Roll No</th>
                    <th className="py-2 pr-2">Student</th>
                    <th className="py-2 pr-2">Division</th>
                    <th className="py-2 text-right">Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {lowAttendanceHighlight.map((st) => (
                    <tr key={st.rollNo} className="bg-danger-container/20">
                      <td className="py-2.5 pr-2 font-mono text-[12px] font-semibold text-on-surface">{st.rollNo}</td>
                      <td className="py-2.5 pr-2 font-medium text-on-surface">{st.name}</td>
                      <td className="py-2.5 pr-2 text-on-surface-muted whitespace-nowrap">{st.division}</td>
                      <td className="py-2.5 text-right font-mono font-semibold text-on-danger-container tabular-nums">
                        {st.pct.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-background">
      {sidebarOpen && (
        <aside className="hidden lg:flex w-64 shrink-0 bg-primary text-on-primary sticky top-0 h-screen flex-col border-r border-primary-hover">
          {renderSidebar(false)}
        </aside>
      )}

      {mobileDrawer && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 max-w-[80vw] bg-primary text-on-primary h-full shadow-2xl">
            {renderSidebar(true)}
          </div>
          <button
            type="button"
            aria-label="Dismiss navigation"
            className="flex-1 bg-primary/40"
            onClick={() => setMobileDrawer(false)}
          />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-surface border-b border-border px-4 sm:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Toggle sidebar"
              onClick={() => {
                if (window.innerWidth < 1024) setMobileDrawer(true);
                else setSidebarOpen((v) => !v);
              }}
              className="p-2 rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex flex-col leading-tight min-w-0">
              <span className="text-[12px] sm:text-[13px] font-bold text-primary truncate">
                Ashokrao Mane Group of Institution
              </span>
              <span className="text-[11px] font-medium text-on-surface-muted truncate">
                AMG Attendance Management &bull; HOD Portal (CSE)
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="hidden xl:flex">
              <RoleSwitcherBar compact />
            </div>

            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded text-on-surface-muted hover:bg-surface-subtle hover:text-on-surface"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-danger" />}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-surface border border-border rounded-md shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-on-surface">Notifications ({unreadCount})</span>
                    <button
                      type="button"
                      onClick={() => markAllNotificationsRead('hod')}
                      className="text-[12px] font-semibold text-secondary hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="divide-y divide-border max-h-72 overflow-y-auto">
                    {notifications.map((n) => (
                      <div key={n.id} className={`px-4 py-3 text-[13px] ${n.read ? 'opacity-70' : 'bg-secondary-container/20'}`}>
                        <p className="font-semibold text-on-surface">{n.title}</p>
                        <p className="text-[12px] text-on-surface-muted mt-0.5">{n.message}</p>
                        <p className="text-[11px] font-mono text-on-surface-muted mt-1">{n.time}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate('profile')}
              className="flex items-center gap-2.5 pl-2.5 border-l border-border text-left"
            >
              <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center text-[12px] font-semibold shrink-0">
                {state.currentUser?.initials ?? 'SR'}
              </div>
              <div className="hidden sm:block leading-tight">
                <p className="text-[12px] font-semibold text-on-surface whitespace-nowrap">
                  {state.currentUser?.name ?? 'Mr. Suraj Shivaji Redekar'}
                </p>
                <p className="text-[11px] font-medium text-on-surface-muted whitespace-nowrap">HOD • CSE</p>
              </div>
            </button>
          </div>
        </header>

        <main className="p-4 sm:p-6 flex-1">{renderMainContent()}</main>
        <footer className="px-4 sm:px-6 py-3 border-t border-border bg-surface text-[12px] text-on-surface-muted flex flex-wrap items-center justify-between gap-2 print:hidden">
          <span className="font-semibold text-on-surface">Ashokrao Mane Group of Institution</span>
          <span>AMG Attendance Management • HOD Console (CSE)</span>
        </footer>
      </div>
    </div>
  );
};
