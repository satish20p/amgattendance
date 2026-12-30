import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Modal } from './UiPrimitives';
import type {
  AcademicTerm,
  AttendanceMethod,
  AttendanceSession,
  ClassDivision,
  Department,
  FacultyMember,
  StudentRecord,
  Subject,
  TimetableSlot,
  YearLevel,
} from '../../types';

const YEAR_LEVELS: YearLevel[] = ['FY', 'SY', 'TY', 'BTech'];
const SEMESTER_OPTIONS = ['Sem I', 'Sem II', 'Sem III', 'Sem IV', 'Sem V', 'Sem VI', 'Sem VII', 'Sem VIII'];

const inputCls =
  'w-full px-3 py-2 rounded border border-border-strong bg-surface text-[14px] text-on-surface focus:border-secondary focus:outline-none';
const labelCls = 'text-[12px] font-semibold text-on-surface-muted';

// ---------------- STUDENT MODAL ----------------
export const StudentFormModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initial?: StudentRecord | null;
  departments: Department[];
  defaultDepartment?: string;
  defaultClassLabel?: string;
  defaultDivision?: string;
  defaultSemester?: string;
  onSave: (payload: Omit<StudentRecord, 'id' | 'status'> & { status?: StudentRecord['status'] }) => void;
  onDelete?: () => void;
}> = ({
  open,
  onClose,
  initial,
  departments,
  defaultDepartment = 'CSE',
  defaultClassLabel = 'SY CSE',
  defaultDivision = 'Div A',
  defaultSemester = 'Sem IV',
  onSave,
  onDelete,
}) => {
  const [form, setForm] = useState({
    rollNo: '',
    enrollmentNo: '',
    name: '',
    email: '',
    phone: '',
    department: defaultDepartment,
    yearLevel: 'SY' as YearLevel,
    classLabel: defaultClassLabel,
    division: defaultDivision,
    labBatch: 'B1',
    semester: defaultSemester,
    attended: 100,
    total: 120,
    status: 'Active' as StudentRecord['status'],
  });

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        rollNo: initial.rollNo,
        enrollmentNo: initial.enrollmentNo ?? '',
        name: initial.name,
        email: initial.email,
        phone: initial.phone ?? '',
        department: initial.department,
        yearLevel: initial.yearLevel ?? 'SY',
        classLabel: initial.classLabel,
        division: initial.division,
        labBatch: initial.labBatch ?? 'B1',
        semester: initial.semester,
        attended: initial.attended,
        total: initial.total,
        status: initial.status,
      });
    } else {
      const inferredYear: YearLevel = defaultClassLabel.startsWith('FY')
        ? 'FY'
        : defaultClassLabel.startsWith('TY')
          ? 'TY'
          : defaultClassLabel.startsWith('BTech') || defaultClassLabel.startsWith('BE')
            ? 'BTech'
            : 'SY';
      setForm({
        rollNo: '',
        enrollmentNo: '',
        name: '',
        email: '',
        phone: '',
        department: defaultDepartment,
        yearLevel: inferredYear,
        classLabel: defaultClassLabel,
        division: defaultDivision,
        labBatch: 'B1',
        semester: defaultSemester,
        attended: 0,
        total: 0,
        status: 'Active',
      });
    }
  }, [open, initial, defaultDepartment, defaultClassLabel, defaultDivision, defaultSemester]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit Student — ${initial.rollNo}` : 'Add New Student'}
      subtitle={initial ? 'Update profile, year, division, lab batch, or attendance counts.' : 'Enroll a student into a class, division, and lab batch.'}
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            rollNo: form.rollNo.trim().toUpperCase(),
            enrollmentNo: form.enrollmentNo.trim() || undefined,
            name: form.name.trim(),
            email: form.email.trim(),
            phone: form.phone.trim() || undefined,
            department: form.department,
            yearLevel: form.yearLevel,
            classLabel: form.classLabel.trim(),
            division: form.division.trim(),
            labBatch: form.labBatch.trim() || undefined,
            semester: form.semester.trim(),
            attended: Math.max(0, Number(form.attended)),
            total: Math.max(0, Number(form.total)),
            status: form.status,
          });
          onClose();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Roll No</span>
            <input
              required
              placeholder="e.g. CSE2420"
              value={form.rollNo}
              onChange={(e) => setForm({ ...form, rollNo: e.target.value.toUpperCase() })}
              className={`${inputCls} font-mono`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Enrollment No</span>
            <input
              placeholder="e.g. EN202400120"
              value={form.enrollmentNo}
              onChange={(e) => setForm({ ...form, enrollmentNo: e.target.value.toUpperCase() })}
              className={`${inputCls} font-mono`}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className={labelCls}>Full Name</span>
          <input
            required
            placeholder="Student full name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className={inputCls}
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Institutional Email</span>
            <input
              required
              type="email"
              placeholder="student@amg.edu.in"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Phone (optional)</span>
            <input
              placeholder="+91 98220 00000"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className={inputCls}
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Dept</span>
            <select
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className={inputCls}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.code}>
                  {d.code}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Year Level</span>
            <select
              value={form.yearLevel}
              onChange={(e) => {
                const yr = e.target.value as YearLevel;
                setForm({
                  ...form,
                  yearLevel: yr,
                  classLabel: `${yr} ${form.department}`,
                });
              }}
              className={inputCls}
            >
              {YEAR_LEVELS.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Semester</span>
            <select
              value={form.semester}
              onChange={(e) => setForm({ ...form, semester: e.target.value })}
              className={inputCls}
            >
              {SEMESTER_OPTIONS.map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                </option>
              ))}
              {!SEMESTER_OPTIONS.includes(form.semester) && (
                <option value={form.semester}>{form.semester}</option>
              )}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Class</span>
            <input
              required
              placeholder="SY CSE"
              value={form.classLabel}
              onChange={(e) => setForm({ ...form, classLabel: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Division</span>
            <input
              required
              placeholder="Div A"
              value={form.division}
              onChange={(e) => setForm({ ...form, division: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Lab Batch</span>
            <input
              placeholder="B1"
              value={form.labBatch}
              onChange={(e) => setForm({ ...form, labBatch: e.target.value.toUpperCase() })}
              className={`${inputCls} font-mono`}
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Attended</span>
            <input
              type="number"
              min={0}
              value={form.attended}
              onChange={(e) => setForm({ ...form, attended: Number(e.target.value) })}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Total Lectures</span>
            <input
              type="number"
              min={0}
              value={form.total}
              onChange={(e) => setForm({ ...form, total: Number(e.target.value) })}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </label>
          {initial && (
            <label className="flex flex-col gap-1">
              <span className={labelCls}>Status</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StudentRecord['status'] })}
                className={inputCls}
              >
                <option value="Active">Active</option>
                <option value="Defaulter">Defaulter</option>
                <option value="Inactive">Inactive</option>
              </select>
            </label>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border mt-1">
          {initial && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-danger/30 text-danger text-[13px] font-semibold hover:bg-danger-container/40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover">
              {initial ? 'Save Changes' : 'Save Student'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

// ---------------- FACULTY MODAL ----------------
export const FacultyFormModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initial?: FacultyMember | null;
  departments: Department[];
  defaultDepartment?: string;
  onSave: (payload: {
    code: string;
    name: string;
    email: string;
    designation: string;
    department: string;
    qualification: string;
    areaOfExpertise: string;
    teachingExperience: string;
    industrialExperience: string;
    subjects: string[];
    activeToday: boolean;
  }) => void;
  onDelete?: () => void;
}> = ({ open, onClose, initial, departments, defaultDepartment = 'CSE', onSave, onDelete }) => {
  const [form, setForm] = useState({
    code: 'Not Provided',
    name: '',
    email: '',
    designation: 'Assistant Professor',
    department: defaultDepartment,
    qualification: '',
    areaOfExpertise: '',
    teachingExperience: 'Not Provided',
    industrialExperience: 'Not Provided',
    subjects: '',
    activeToday: true,
  });

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        code: initial.code || 'Not Provided',
        name: initial.name,
        email: initial.email,
        designation: initial.designation,
        department: initial.department,
        qualification: initial.qualification ?? '',
        areaOfExpertise: initial.areaOfExpertise ?? '',
        teachingExperience: initial.teachingExperience ?? 'Not Provided',
        industrialExperience: initial.industrialExperience ?? 'Not Provided',
        subjects: initial.subjects.join(', '),
        activeToday: initial.activeToday,
      });
    } else {
      setForm({
        code: 'Not Provided',
        name: '',
        email: '',
        designation: 'Assistant Professor',
        department: defaultDepartment,
        qualification: '',
        areaOfExpertise: '',
        teachingExperience: 'Not Provided',
        industrialExperience: 'Not Provided',
        subjects: '',
        activeToday: true,
      });
    }
  }, [open, initial, defaultDepartment]);

  const deptOptions = Array.from(
    new Set([...departments.map((d) => d.code), 'To Be Confirmed', ...(initial?.department ? [initial.department] : [])]),
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      maxWidth="max-w-2xl"
      title={initial ? `Edit Faculty — ${initial.name}` : 'Add Faculty Member'}
      subtitle={
        initial
          ? 'Update faculty profile, qualification, expertise, experience, and assigned subjects.'
          : 'Add a teaching faculty record using the institute Edit Faculty format.'
      }
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const trimmedCode = form.code.trim();
          onSave({
            code: !trimmedCode || trimmedCode.toLowerCase() === 'not provided' ? 'Not Provided' : trimmedCode.toUpperCase(),
            name: form.name.trim(),
            email: form.email.trim(),
            designation: form.designation.trim(),
            department: form.department,
            qualification: form.qualification.trim() || 'Not Provided',
            areaOfExpertise: form.areaOfExpertise.trim() || 'Not Provided',
            teachingExperience: form.teachingExperience.trim() || 'Not Provided',
            industrialExperience: form.industrialExperience.trim() || 'Not Provided',
            subjects: form.subjects
              .split(',')
              .map((s) => s.trim().toUpperCase())
              .filter(Boolean),
            activeToday: form.activeToday,
          });
          onClose();
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Faculty Code</span>
            <input
              placeholder="Not Provided or e.g. FAC-1088"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              className={`${inputCls} font-mono`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Department</span>
            <select
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className={inputCls}
            >
              {deptOptions.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Full Name</span>
            <input
              required
              placeholder="e.g. Mr. Suraj Shivaji Redekar"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Email</span>
            <input
              required
              type="email"
              placeholder="faculty@amgoi.edu.in"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={inputCls}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Designation</span>
            <input
              required
              list="faculty-designation-list"
              placeholder="e.g. Assistant Professor"
              value={form.designation}
              onChange={(e) => setForm({ ...form, designation: e.target.value })}
              className={inputCls}
            />
            <datalist id="faculty-designation-list">
              <option value="Head of the Department, Assistant Professor" />
              <option value="Assistant Professor, PG Coordinator" />
              <option value="Assistant Professor" />
              <option value="Associate Professor" />
              <option value="Professor" />
              <option value="Professor & HOD" />
              <option value="Lab Instructor" />
            </datalist>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Qualification</span>
            <input
              placeholder="e.g. M.Tech (CSE), PhD Scholar"
              value={form.qualification}
              onChange={(e) => setForm({ ...form, qualification: e.target.value })}
              className={inputCls}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className={labelCls}>Area of Expertise</span>
          <input
            placeholder="e.g. Cloud Computing, Cybersecurity and AI"
            value={form.areaOfExpertise}
            onChange={(e) => setForm({ ...form, areaOfExpertise: e.target.value })}
            className={inputCls}
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Teaching Experience</span>
            <input
              placeholder="e.g. 8 Years or Not Provided"
              value={form.teachingExperience}
              onChange={(e) => setForm({ ...form, teachingExperience: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Industrial Experience</span>
            <input
              placeholder="e.g. 5 Years or Not Provided"
              value={form.industrialExperience}
              onChange={(e) => setForm({ ...form, industrialExperience: e.target.value })}
              className={inputCls}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className={labelCls}>Assigned Subjects (comma-separated)</span>
          <input
            placeholder="e.g. CS301, CS304, CS301L"
            value={form.subjects}
            onChange={(e) => setForm({ ...form, subjects: e.target.value })}
            className={`${inputCls} font-mono`}
          />
        </label>

        {initial && (
          <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={form.activeToday}
              onChange={(e) => setForm({ ...form, activeToday: e.target.checked })}
              className="w-4 h-4 accent-secondary rounded"
            />
            <span>Active / On Duty Today</span>
          </label>
        )}

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border mt-1">
          {initial && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-danger/30 text-danger text-[13px] font-semibold hover:bg-danger-container/40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover">
              {initial ? 'Save Changes' : 'Add Faculty'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

// ---------------- SUBJECT / COURSE MODAL ----------------
export const SubjectFormModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initial?: Subject | null;
  departments: Department[];
  facultyList: FacultyMember[];
  classes?: ClassDivision[];
  defaultDepartment?: string;
  defaultFacultyName?: string;
  onSave: (payload: Omit<Subject, 'id'>) => void;
  onDelete?: () => void;
}> = ({
  open,
  onClose,
  initial,
  departments,
  facultyList,
  classes = [],
  defaultDepartment = 'CSE',
  defaultFacultyName = 'Ms. Shwetali Tanaji Lohar',
  onSave,
  onDelete,
}) => {
  const [form, setForm] = useState({
    code: '',
    name: '',
    type: 'Theory' as 'Theory' | 'Lab',
    credits: 4,
    department: defaultDepartment,
    semester: 'Sem IV',
    facultyName: defaultFacultyName,
    yearLevel: 'SY' as YearLevel,
    classLabel: '',
    division: '',
    labBatches: 'B1, B2, B3',
  });

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        code: initial.code,
        name: initial.name,
        type: initial.type,
        credits: initial.credits,
        department: initial.department,
        semester: initial.semester,
        facultyName: initial.facultyName,
        yearLevel: initial.yearLevel ?? 'SY',
        classLabel: initial.classLabel ?? '',
        division: initial.division ?? '',
        labBatches: (initial.labBatches ?? []).join(', '),
      });
    } else {
      setForm({
        code: '',
        name: '',
        type: 'Theory',
        credits: 4,
        department: defaultDepartment,
        semester: 'Sem IV',
        facultyName: defaultFacultyName,
        yearLevel: 'SY',
        classLabel: '',
        division: '',
        labBatches: 'B1, B2, B3',
      });
    }
  }, [open, initial, defaultDepartment, defaultFacultyName]);

  const matchingClasses = classes.filter(
    (c) =>
      c.department.toLowerCase() === form.department.toLowerCase() &&
      (!c.yearLevel || c.yearLevel === form.yearLevel),
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit Subject — ${initial.code}` : 'Add Subject / Course'}
      subtitle={initial ? 'Correct subject code, title, credits, semester, or assigned faculty.' : 'Create a theory or laboratory subject.'}
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const parsedBatches = form.labBatches
            .split(',')
            .map((b) => b.trim().toUpperCase())
            .filter(Boolean);
          onSave({
            code: form.code.trim().toUpperCase(),
            name: form.name.trim(),
            type: form.type,
            credits: Number(form.credits),
            department: form.department,
            semester: form.semester.trim(),
            facultyName: form.facultyName.trim(),
            yearLevel: form.yearLevel,
            classLabel: form.classLabel.trim() || undefined,
            division: form.division.trim() || undefined,
            labBatches: form.type === 'Lab' && parsedBatches.length > 0 ? parsedBatches : undefined,
          });
          onClose();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Subject Code</span>
            <input
              required
              placeholder="e.g. CS408"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              className={`${inputCls} font-mono`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Type</span>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as 'Theory' | 'Lab' })}
              className={inputCls}
            >
              <option value="Theory">Theory</option>
              <option value="Lab">Lab</option>
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className={labelCls}>Subject / Course Name</span>
          <input
            required
            placeholder="e.g. Data Structures"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className={inputCls}
          />
        </label>

        <div className="grid grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Department</span>
            <select
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className={inputCls}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.code}>
                  {d.code}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Semester</span>
            <input
              required
              placeholder="Sem IV"
              value={form.semester}
              onChange={(e) => setForm({ ...form, semester: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Credits</span>
            <input
              type="number"
              min={1}
              max={6}
              value={form.credits}
              onChange={(e) => setForm({ ...form, credits: Number(e.target.value) })}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className={labelCls}>Lead Faculty (auto-links to Faculty Account)</span>
          <select
            value={form.facultyName}
            onChange={(e) => setForm({ ...form, facultyName: e.target.value })}
            className={inputCls}
          >
            {facultyList.map((f) => (
              <option key={f.id} value={f.name}>
                {f.name} ({f.department})
              </option>
            ))}
            {!facultyList.some((f) => f.name === form.facultyName) && (
              <option value={form.facultyName}>{form.facultyName}</option>
            )}
          </select>
        </label>

        <div className="rounded-md border border-border bg-surface-subtle/60 p-3 flex flex-col gap-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-secondary">
            {form.type === 'Lab'
              ? 'Practical Lab Cohort (Year / Class / Division / Batches)'
              : 'Target Class Mapping (Year / Class / Division)'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className={labelCls}>Year Level</span>
              <select
                value={form.yearLevel}
                onChange={(e) =>
                  setForm({ ...form, yearLevel: e.target.value as YearLevel })
                }
                className={inputCls}
              >
                {YEAR_LEVELS.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className={labelCls}>Class / Division</span>
              <select
                value={
                  matchingClasses.find(
                    (c) =>
                      c.name.split('•')[0].trim().toLowerCase() === form.classLabel.trim().toLowerCase() &&
                      c.division.trim().toLowerCase() === form.division.trim().toLowerCase(),
                  )?.id ?? ''
                }
                onChange={(e) => {
                  const cls = classes.find((c) => c.id === e.target.value);
                  if (cls) {
                    setForm({
                      ...form,
                      classLabel: cls.name.split('•')[0].trim(),
                      division: cls.division,
                      labBatches: (cls.labBatches ?? ['B1', 'B2', 'B3']).join(', '),
                    });
                  } else {
                    setForm({ ...form, classLabel: '', division: '' });
                  }
                }}
                className={inputCls}
              >
                <option value="">All Divisions / Pick later</option>
                {matchingClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.semester})
                  </option>
                ))}
              </select>
            </label>
          </div>
          {form.type === 'Lab' && (
            <label className="flex flex-col gap-1">
              <span className={labelCls}>Lab Batches (comma-separated, leave blank for all)</span>
              <input
                placeholder="e.g. B1, B2, B3"
                value={form.labBatches}
                onChange={(e) => setForm({ ...form, labBatches: e.target.value.toUpperCase() })}
                className={`${inputCls} font-mono`}
              />
            </label>
          )}
          <p className="text-[11px] text-on-surface-muted">
            Use <strong>Map Students</strong> on the subject row/card to map exact class-wise or batch-wise students.
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border mt-1">
          {initial && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-danger/30 text-danger text-[13px] font-semibold hover:bg-danger-container/40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover">
              {initial ? 'Save Changes' : 'Save Subject'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

// ---------------- CLASS / DIVISION MODAL ----------------
export const ClassFormModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initial?: ClassDivision | null;
  departments: Department[];
  facultyList: FacultyMember[];
  defaultDepartment?: string;
  onSave: (payload: Omit<ClassDivision, 'id'>) => void;
  onDelete?: () => void;
}> = ({ open, onClose, initial, departments, facultyList, defaultDepartment = 'CSE', onSave, onDelete }) => {
  const [form, setForm] = useState({
    name: '',
    department: defaultDepartment,
    yearLevel: 'SY' as YearLevel,
    semester: 'Sem IV',
    division: 'Div A',
    labBatches: 'B1, B2, B3',
    studentsCount: 60,
    room: 'LH-204',
    counselor: facultyList[0]?.name ?? 'Ms. Shwetali Tanaji Lohar',
  });

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        name: initial.name,
        department: initial.department,
        yearLevel: initial.yearLevel ?? 'SY',
        semester: initial.semester,
        division: initial.division,
        labBatches: (initial.labBatches ?? ['B1', 'B2', 'B3']).join(', '),
        studentsCount: initial.studentsCount,
        room: initial.room,
        counselor: initial.counselor,
      });
    } else {
      setForm({
        name: `SY ${defaultDepartment} • Div C`,
        department: defaultDepartment,
        yearLevel: 'SY',
        semester: 'Sem IV',
        division: 'Div C',
        labBatches: 'B1, B2, B3',
        studentsCount: 60,
        room: 'LH-208',
        counselor: facultyList[0]?.name ?? 'Ms. Shwetali Tanaji Lohar',
      });
    }
  }, [open, initial, defaultDepartment, facultyList]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit Division — ${initial.name}` : 'Create Division (Year & Semester Wise)'}
      subtitle="Configure academic year (FY/SY/TY/BTech), semester, division, lab batches, and counselor."
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const batches = form.labBatches
            .split(',')
            .map((b) => b.trim().toUpperCase())
            .filter(Boolean);
          const computedName = form.name.trim() || `${form.yearLevel} ${form.department} • ${form.division.trim()}`;
          onSave({
            name: computedName,
            department: form.department,
            yearLevel: form.yearLevel,
            semester: form.semester.trim(),
            division: form.division.trim(),
            labBatches: batches.length > 0 ? batches : ['B1', 'B2'],
            studentsCount: Math.max(0, Number(form.studentsCount)),
            room: form.room.trim(),
            counselor: form.counselor.trim(),
          });
          onClose();
        }}
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Year Level</span>
            <select
              value={form.yearLevel}
              onChange={(e) => {
                const yr = e.target.value as YearLevel;
                const defaultSem =
                  yr === 'FY' ? 'Sem I' : yr === 'SY' ? 'Sem III' : yr === 'TY' ? 'Sem V' : 'Sem VII';
                setForm({
                  ...form,
                  yearLevel: yr,
                  semester: initial ? form.semester : defaultSem,
                  name: initial ? form.name : `${yr} ${form.department} • ${form.division}`,
                });
              }}
              className={inputCls}
            >
              {YEAR_LEVELS.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Semester</span>
            <select
              value={form.semester}
              onChange={(e) => setForm({ ...form, semester: e.target.value })}
              className={inputCls}
            >
              {SEMESTER_OPTIONS.map((sem) => (
                <option key={sem} value={sem}>
                  {sem}
                </option>
              ))}
              {!SEMESTER_OPTIONS.includes(form.semester) && (
                <option value={form.semester}>{form.semester}</option>
              )}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Division</span>
            <input
              required
              placeholder="Div A"
              value={form.division}
              onChange={(e) => {
                const div = e.target.value;
                setForm({
                  ...form,
                  division: div,
                  name: initial ? form.name : `${form.yearLevel} ${form.department} • ${div}`,
                });
              }}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Department</span>
            <select
              value={form.department}
              onChange={(e) => {
                const dept = e.target.value;
                setForm({
                  ...form,
                  department: dept,
                  name: initial ? form.name : `${form.yearLevel} ${dept} • ${form.division}`,
                });
              }}
              className={inputCls}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.code}>
                  {d.code}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className={labelCls}>Class / Division Display Label</span>
          <input
            required
            placeholder="e.g. SY CSE • Div C"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className={inputCls}
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Lab Batches (comma-separated)</span>
            <input
              placeholder="B1, B2, B3"
              value={form.labBatches}
              onChange={(e) => setForm({ ...form, labBatches: e.target.value })}
              className={`${inputCls} font-mono`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Homeroom / Lab</span>
            <input
              required
              placeholder="LH-204"
              value={form.room}
              onChange={(e) => setForm({ ...form, room: e.target.value })}
              className={`${inputCls} font-mono`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Student Capacity</span>
            <input
              type="number"
              min={0}
              value={form.studentsCount}
              onChange={(e) => setForm({ ...form, studentsCount: Number(e.target.value) })}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className={labelCls}>Class Counselor</span>
          <select
            value={form.counselor}
            onChange={(e) => setForm({ ...form, counselor: e.target.value })}
            className={inputCls}
          >
            {facultyList.map((f) => (
              <option key={f.id} value={f.name}>
                {f.name} ({f.department})
              </option>
            ))}
            {!facultyList.some((f) => f.name === form.counselor) && (
              <option value={form.counselor}>{form.counselor}</option>
            )}
          </select>
        </label>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border mt-1">
          {initial && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-danger/30 text-danger text-[13px] font-semibold hover:bg-danger-container/40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover">
              {initial ? 'Save Changes' : 'Add Class'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

// ---------------- ACADEMIC TERM / SEMESTER MODAL ----------------
export const AcademicTermFormModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initial?: AcademicTerm | null;
  onSave: (payload: Omit<AcademicTerm, 'id'>) => void;
  onDelete?: () => void;
}> = ({ open, onClose, initial, onSave, onDelete }) => {
  const [form, setForm] = useState({
    year: 'AY 2026–27',
    semester: 'Even Sem (Sem IV / VI)',
    startDate: '05 Jan 2027',
    endDate: '15 May 2027',
    status: 'Upcoming' as AcademicTerm['status'],
  });

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        year: initial.year,
        semester: initial.semester,
        startDate: initial.startDate,
        endDate: initial.endDate,
        status: initial.status,
      });
    } else {
      setForm({
        year: 'AY 2026–27',
        semester: 'Even Sem (Sem IV / VI)',
        startDate: '05 Jan 2027',
        endDate: '15 May 2027',
        status: 'Upcoming',
      });
    }
  }, [open, initial]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? 'Edit Academic Term' : 'Add Academic Year / Semester'}
      subtitle="Configure start/end dates and mark the active term."
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            year: form.year.trim(),
            semester: form.semester.trim(),
            startDate: form.startDate.trim(),
            endDate: form.endDate.trim(),
            status: form.status,
          });
          onClose();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Academic Year</span>
            <input
              required
              placeholder="e.g. AY 2026–27"
              value={form.year}
              onChange={(e) => setForm({ ...form, year: e.target.value })}
              className={`${inputCls} font-mono`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Status</span>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as AcademicTerm['status'] })}
              className={inputCls}
            >
              <option value="Active">Active</option>
              <option value="Upcoming">Upcoming</option>
              <option value="Completed">Completed</option>
            </select>
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className={labelCls}>Semester Label</span>
          <input
            required
            placeholder="e.g. Odd Sem (Sem III / V)"
            value={form.semester}
            onChange={(e) => setForm({ ...form, semester: e.target.value })}
            className={inputCls}
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Start Date</span>
            <input
              required
              placeholder="15 Jul 2026"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>End Date</span>
            <input
              required
              placeholder="20 Dec 2026"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className={inputCls}
            />
          </label>
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border mt-1">
          {initial && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-danger/30 text-danger text-[13px] font-semibold hover:bg-danger-container/40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover">
              {initial ? 'Save Changes' : 'Add Term'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

// ---------------- TIMETABLE SLOT MODAL ----------------
export const TimetableSlotFormModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initial?: TimetableSlot | null;
  defaults?: Partial<Pick<TimetableSlot, 'day' | 'time' | 'endTime' | 'division'>> | null;
  subjects: Subject[];
  classes: ClassDivision[];
  facultyList: FacultyMember[];
  onSave: (payload: Omit<TimetableSlot, 'id'>) => void;
  onDelete?: () => void;
}> = ({ open, onClose, initial, defaults, subjects, classes, facultyList, onSave, onDelete }) => {
  const days: TimetableSlot['day'][] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const times = ['09:15 AM', '10:15 AM', '11:30 AM', '12:30 PM', '02:15 PM', '03:15 PM'];
  const defaultEndMap: Record<string, string> = {
    '09:15 AM': '10:15 AM',
    '10:15 AM': '11:15 AM',
    '11:30 AM': '12:30 PM',
    '12:30 PM': '01:30 PM',
    '02:15 PM': '03:15 PM',
    '03:15 PM': '04:15 PM',
  };

  const [form, setForm] = useState({
    day: 'Mon' as TimetableSlot['day'],
    time: '09:15 AM',
    endTime: '10:15 AM',
    yearLevel: (classes[0]?.yearLevel ?? 'SY') as YearLevel,
    semester: classes[0]?.semester ?? 'Sem IV',
    subjectCode: subjects[0]?.code ?? 'CS301',
    subjectName: subjects[0]?.name ?? 'Data Structures',
    type: 'Lecture' as 'Lecture' | 'Lab',
    labBatch: '',
    room: 'LH-204',
    division: classes[0]?.name ?? 'SY CSE • Div A',
    facultyName: subjects[0]?.facultyName ?? 'Ms. Shwetali Tanaji Lohar',
  });

  useEffect(() => {
    if (!open) return;
    if (initial) {
      setForm({
        day: initial.day,
        time: initial.time,
        endTime: initial.endTime ?? defaultEndMap[initial.time] ?? '',
        yearLevel: initial.yearLevel ?? 'SY',
        semester: initial.semester ?? 'Sem IV',
        subjectCode: initial.subjectCode,
        subjectName: initial.subjectName,
        type: initial.type,
        labBatch: initial.labBatch ?? '',
        room: initial.room,
        division: initial.division,
        facultyName: initial.facultyName,
      });
    } else {
      const targetClass =
        (defaults?.division ? classes.find((c) => c.name === defaults.division) : undefined) ?? classes[0];
      const startTime = defaults?.time ?? '09:15 AM';
      const defaultDivSubjects = targetClass
        ? subjects.filter((s) => s.yearLevel === targetClass.yearLevel && s.division === targetClass.division)
        : [];
      const defaultSub = defaultDivSubjects[0] ?? subjects[0];
      setForm({
        day: defaults?.day ?? 'Mon',
        time: startTime,
        endTime: defaults?.endTime ?? defaultEndMap[startTime] ?? '10:15 AM',
        yearLevel: targetClass?.yearLevel ?? 'SY',
        semester: targetClass?.semester ?? 'Sem IV',
        subjectCode: defaultSub?.code ?? 'CS301',
        subjectName: defaultSub?.name ?? 'Data Structures',
        type: defaultSub?.type === 'Lab' ? 'Lab' : 'Lecture',
        labBatch: defaultSub?.type === 'Lab' ? 'B1' : '',
        room: targetClass?.room ?? 'LH-204',
        division: targetClass?.name ?? 'SY CSE • Div A',
        facultyName: defaultSub?.facultyName ?? 'Ms. Shwetali Tanaji Lohar',
      });
    }
  }, [open, initial, defaults, subjects, classes]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initial ? `Edit Timetable Slot — ${initial.subjectCode}` : 'Add Timetable Slot'}
      subtitle="Short Break: 11:15–11:30 AM • Lunch Break: 01:30–02:15 PM • Labs: 02:15–04:15 PM."
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            day: form.day,
            time: form.time,
            endTime: form.endTime.trim() || undefined,
            yearLevel: form.yearLevel,
            semester: form.semester.trim() || undefined,
            subjectCode: form.subjectCode,
            subjectName: form.subjectName,
            type: form.type,
            labBatch: form.type === 'Lab' && form.labBatch.trim() ? form.labBatch.trim().toUpperCase() : undefined,
            room: form.room.trim(),
            division: form.division,
            facultyName: form.facultyName,
          });
          onClose();
        }}
      >
        <div className="grid grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Day</span>
            <select
              value={form.day}
              onChange={(e) => setForm({ ...form, day: e.target.value as TimetableSlot['day'] })}
              className={inputCls}
            >
              {days.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Start Time</span>
            <select
              value={form.time}
              onChange={(e) => {
                const start = e.target.value;
                const autoEnd =
                  form.type === 'Lab' && start === '02:15 PM'
                    ? '04:15 PM'
                    : defaultEndMap[start] ?? form.endTime;
                setForm({ ...form, time: start, endTime: autoEnd });
              }}
              className={inputCls}
            >
              {times.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
              {!times.includes(form.time) && <option value={form.time}>{form.time}</option>}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>End Time</span>
            <input
              placeholder="10:15 AM"
              value={form.endTime}
              onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              className={`${inputCls} font-mono text-[13px]`}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className={labelCls}>Class / Division</span>
          <select
            value={form.division}
            onChange={(e) => {
              const cls = classes.find((c) => c.name === e.target.value);
              setForm({
                ...form,
                division: e.target.value,
                yearLevel: cls?.yearLevel ?? form.yearLevel,
                semester: cls?.semester ?? form.semester,
                room: cls?.room ?? form.room,
              });
            }}
            className={inputCls}
          >
            {classes.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name} ({c.yearLevel ?? 'SY'} • {c.semester})
              </option>
            ))}
            {!classes.some((c) => c.name === form.division) && (
              <option value={form.division}>{form.division}</option>
            )}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className={labelCls}>Subject</span>
          <select
            value={form.subjectCode}
            onChange={(e) => {
              const sub = subjects.find((s) => s.code === e.target.value);
              const nextType = sub?.type === 'Lab' ? 'Lab' : 'Lecture';
              setForm({
                ...form,
                subjectCode: e.target.value,
                subjectName: sub?.name ?? e.target.value,
                type: nextType,
                labBatch: nextType === 'Lab' ? form.labBatch || 'B1' : '',
                facultyName: sub?.facultyName ?? form.facultyName,
              });
            }}
            className={inputCls}
          >
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.code}>
                {sub.code} — {sub.name}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Type</span>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as 'Lecture' | 'Lab' })}
              className={inputCls}
            >
              <option value="Lecture">Lecture</option>
              <option value="Lab">Lab</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Lab Batch (if Lab)</span>
            <input
              placeholder="B1 / B2"
              disabled={form.type !== 'Lab'}
              value={form.labBatch}
              onChange={(e) => setForm({ ...form, labBatch: e.target.value.toUpperCase() })}
              className={`${inputCls} font-mono disabled:opacity-50`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Room / Lab</span>
            <input
              required
              placeholder="LH-204"
              value={form.room}
              onChange={(e) => setForm({ ...form, room: e.target.value })}
              className={`${inputCls} font-mono`}
            />
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className={labelCls}>Faculty</span>
          <select
            value={form.facultyName}
            onChange={(e) => setForm({ ...form, facultyName: e.target.value })}
            className={inputCls}
          >
            {facultyList.map((f) => (
              <option key={f.id} value={f.name}>
                {f.name} ({f.department})
              </option>
            ))}
            {!facultyList.some((f) => f.name === form.facultyName) && (
              <option value={form.facultyName}>{form.facultyName}</option>
            )}
          </select>
        </label>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border mt-1">
          {initial && onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-danger/30 text-danger text-[13px] font-semibold hover:bg-danger-container/40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover">
              {initial ? 'Save Changes' : 'Save Slot'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

// ---------------- ATTENDANCE SESSION EDIT MODAL ----------------
export const SessionFormModal: React.FC<{
  open: boolean;
  onClose: () => void;
  session: AttendanceSession | null;
  subjects: Subject[];
  classes: ClassDivision[];
  onSave: (patch: Partial<Omit<AttendanceSession, 'id'>>) => void;
  onDelete?: () => void;
}> = ({ open, onClose, session, subjects, classes, onSave, onDelete }) => {
  const [form, setForm] = useState({
    subjectCode: 'CS301',
    classLabel: 'SY CSE • Div A',
    lectureLabel: 'Lecture #1',
    type: 'Lecture' as 'Lecture' | 'Lab',
    room: 'LH-204',
    date: '28 Dec 2026',
    timeSlot: '09:00 AM',
    method: 'QR + Geo-Fence' as AttendanceMethod,
    status: 'Scheduled' as AttendanceSession['status'],
    totalCount: 60,
    geoFenceEnabled: true,
    geoRadiusMeters: 50,
    description: '',
  });

  useEffect(() => {
    if (!open || !session) return;
    setForm({
      subjectCode: session.subjectCode,
      classLabel: session.classLabel,
      lectureLabel: session.lectureLabel,
      type: session.type,
      room: session.room,
      date: session.date,
      timeSlot: session.timeSlot,
      method: session.method,
      status: session.status,
      totalCount: session.totalCount,
      geoFenceEnabled: session.geoFenceEnabled ?? true,
      geoRadiusMeters: session.geoRadiusMeters ?? 50,
      description: session.description ?? '',
    });
  }, [open, session]);

  if (!session) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Edit Session — ${session.subjectCode}`}
      subtitle="Modify session metadata, room, timing, verification method, or status."
    >
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const matchedSub = subjects.find((s) => s.code === form.subjectCode);
          onSave({
            subjectCode: form.subjectCode,
            subjectName: matchedSub?.name ?? session.subjectName,
            department: matchedSub?.department ?? session.department,
            classLabel: form.classLabel,
            lectureLabel: form.lectureLabel.trim(),
            type: form.type,
            room: form.room.trim(),
            date: form.date.trim(),
            timeSlot: form.timeSlot.trim(),
            method: form.method,
            status: form.status,
            totalCount: Math.max(1, Number(form.totalCount)),
            geoFenceEnabled: form.geoFenceEnabled,
            geoRadiusMeters: Math.max(10, Number(form.geoRadiusMeters)),
            description: form.description.trim() || undefined,
          });
          onClose();
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Subject</span>
            <select
              value={form.subjectCode}
              onChange={(e) => setForm({ ...form, subjectCode: e.target.value })}
              className={inputCls}
            >
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.code}>
                  {sub.code} — {sub.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Class / Division</span>
            <select
              value={form.classLabel}
              onChange={(e) => setForm({ ...form, classLabel: e.target.value })}
              className={inputCls}
            >
              {classes.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
              {!classes.some((c) => c.name === form.classLabel) && (
                <option value={form.classLabel}>{form.classLabel}</option>
              )}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Session Label</span>
            <input
              required
              value={form.lectureLabel}
              onChange={(e) => setForm({ ...form, lectureLabel: e.target.value })}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Type</span>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as 'Lecture' | 'Lab' })}
              className={inputCls}
            >
              <option value="Lecture">Lecture</option>
              <option value="Lab">Lab</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Status</span>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as AttendanceSession['status'] })}
              className={inputCls}
            >
              <option value="Scheduled">Scheduled</option>
              <option value="In Progress">In Progress</option>
              <option value="Draft">Draft</option>
              <option value="Completed">Completed</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Date</span>
            <input
              required
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              className={`${inputCls} font-mono text-[13px]`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Time Slot</span>
            <input
              required
              value={form.timeSlot}
              onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}
              className={`${inputCls} font-mono text-[13px]`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Room / Lab</span>
            <input
              required
              value={form.room}
              onChange={(e) => setForm({ ...form, room: e.target.value })}
              className={`${inputCls} font-mono text-[13px]`}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Strength</span>
            <input
              type="number"
              min={1}
              value={form.totalCount}
              onChange={(e) => setForm({ ...form, totalCount: Number(e.target.value) })}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Verification Method</span>
            <select
              value={form.method}
              onChange={(e) => setForm({ ...form, method: e.target.value as AttendanceMethod })}
              className={inputCls}
            >
              <option value="QR + Geo-Fence">QR + Geo-Fence</option>
              <option value="QR Code">QR Code</option>
              <option value="Manual">Manual</option>
              <option value="Excel Import">Excel Import</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={labelCls}>Geo-Fence Radius (m)</span>
            <input
              type="number"
              min={10}
              max={200}
              value={form.geoRadiusMeters}
              onChange={(e) => setForm({ ...form, geoRadiusMeters: Number(e.target.value) })}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </label>
        </div>

        <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
          <input
            type="checkbox"
            checked={form.geoFenceEnabled}
            onChange={(e) => setForm({ ...form, geoFenceEnabled: e.target.checked })}
            className="w-4 h-4 accent-secondary rounded"
          />
          <span>Enable GPS Geo-Fence Check</span>
        </label>

        <label className="flex flex-col gap-1">
          <span className={labelCls}>Notes / Topic</span>
          <textarea
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className={inputCls}
            placeholder="Lecture topic or remarks..."
          />
        </label>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-border mt-1">
          {onDelete ? (
            <button
              type="button"
              onClick={() => {
                onDelete();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-danger/30 text-danger text-[13px] font-semibold hover:bg-danger-container/40"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Session
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover">
              Save Session
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
