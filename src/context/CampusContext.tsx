import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import type {
  AcademicTerm,
  AttendanceMethod,
  AttendanceSession,
  AuthUser,
  CampusState,
  ClassDivision,
  Department,
  FacultyMember,
  StudentMarkStatus,
  StudentRecord,
  Subject,
  SystemConfig,
  SystemUserRecord,
  TimetableSlot,
  UserRole,
} from '../types';
import { DEMO_USERS, INITIAL_CAMPUS_STATE } from '../data/seedData';
import { formatNowTime, generateQrToken } from '../utils/exportCsv';

const STORAGE_KEY = 'amg_attendance_state_v3';

interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'warning' | 'danger';
}

interface CampusContextValue {
  state: CampusState;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  signIn: (identifier: string, remember?: boolean) => AuthUser;
  signInAsRole: (role: UserRole) => void;
  signOut: () => void;
  createSession: (payload: {
    subjectCode: string;
    classLabel: string;
    lectureLabel: string;
    type: 'Lecture' | 'Lab';
    room: string;
    method: AttendanceMethod;
    geoFenceEnabled: boolean;
    geoRadiusMeters: number;
    timeSlot?: string;
    endTime?: string;
    timeLimitMins?: number;
    description?: string;
    asDraft?: boolean;
  }) => AttendanceSession;
  updateSession: (sessionId: string, patch: Partial<Omit<AttendanceSession, 'id'>>) => void;
  deleteSession: (sessionId: string) => void;
  finalizeSession: (sessionId: string, marks?: Record<string, StudentMarkStatus>) => void;
  updateSessionMark: (sessionId: string, rollNo: string, status: StudentMarkStatus) => void;
  recordAuditModification: (payload: {
    sessionId: string;
    rollNo: string;
    studentName: string;
    toStatus: StudentMarkStatus;
    reason: string;
  }) => void;
  startLiveQrSession: (sessionId: string) => void;
  rotateLiveQrToken: () => void;
  updateLiveQrInterval: (seconds: number) => void;
  stopLiveQrSession: () => void;
  studentMarkLiveAttendance: (codeInput: string, distanceMeters: number, methodOverride?: 'QR + Geo-Fence' | 'QR Code') => { ok: boolean; message: string };
  updateConfig: (patch: Partial<SystemConfig>) => void;
  updateGeoRoom: (roomId: string, patch: { lat?: number; lng?: number; radiusMeters?: number; enabled?: boolean }) => void;
  addStudent: (student: Omit<StudentRecord, 'id' | 'status'>) => void;
  bulkImportStudents: (
    rows: Omit<StudentRecord, 'id' | 'status'>[],
    options?: { updateExisting?: boolean },
  ) => { added: number; updated: number; skipped: number };
  bulkAssignStudents: (
    studentIds: string[],
    assignment: {
      yearLevel?: StudentRecord['yearLevel'];
      semester?: string;
      classLabel?: string;
      division?: string;
      labBatch?: string;
      autoSplitBatches?: string[];
    },
  ) => void;
  applyLabBatchMapping: (
    classId: string,
    labBatches: string[],
    assignments: {
      studentId: string;
      labBatch: string;
      enrollIntoClass?: boolean;
    }[],
  ) => void;
  updateStudent: (studentId: string, patch: Partial<Omit<StudentRecord, 'id'>>) => void;
  deleteStudent: (studentId: string) => void;
  addDepartment: (dept: Omit<Department, 'id' | 'dailyLocked' | 'lastLockTime'>) => void;
  updateDepartment: (deptId: string, patch: Partial<Department>) => void;
  deleteDepartment: (deptId: string) => void;
  toggleDepartmentLock: (deptId: string) => void;
  addFaculty: (member: Omit<FacultyMember, 'id' | 'initials' | 'sessionsConducted' | 'activeToday'>) => void;
  updateFaculty: (facultyId: string, patch: Partial<Omit<FacultyMember, 'id'>>) => void;
  deleteFaculty: (facultyId: string) => void;
  addSubject: (subject: Omit<Subject, 'id'>) => void;
  updateSubject: (subjectId: string, patch: Partial<Omit<Subject, 'id'>>) => void;
  deleteSubject: (subjectId: string) => void;
  addClass: (cls: Omit<ClassDivision, 'id'>) => void;
  updateClass: (classId: string, patch: Partial<Omit<ClassDivision, 'id'>>) => void;
  deleteClass: (classId: string) => void;
  addAcademicTerm: (term: Omit<AcademicTerm, 'id'>) => void;
  updateAcademicTerm: (termId: string, patch: Partial<Omit<AcademicTerm, 'id'>>) => void;
  deleteAcademicTerm: (termId: string) => void;
  addTimetableSlot: (slot: Omit<TimetableSlot, 'id'>) => void;
  bulkImportTimetable: (
    slots: Omit<TimetableSlot, 'id'>[],
    options?: { replaceDivision?: string | null },
  ) => number;
  updateTimetableSlot: (slotId: string, patch: Partial<Omit<TimetableSlot, 'id'>>) => void;
  swapTimetableSlots: (sourceId: string, targetId: string) => void;
  moveTimetableSlot: (slotId: string, day: TimetableSlot['day'], time: string, endTime?: string) => void;
  restoreTimetable: (snapshot: TimetableSlot[]) => void;
  deleteTimetableSlot: (slotId: string) => void;
  addSystemUser: (user: { userCode?: string; name: string; email: string; role: 'Admin' | 'HOD' | 'Faculty' | 'Student'; department: string }) => void;
  updateSystemUser: (userId: string, patch: Partial<SystemUserRecord>) => void;
  toggleSystemUserStatus: (userId: string) => void;
  deleteSystemUser: (userId: string) => void;
  markAllNotificationsRead: (role: UserRole) => void;
  importAttendanceRows: (rows: { rollNo: string; status: StudentMarkStatus }[], sessionId: string) => number;
  changePassword: (currentPassword: string, newPassword: string) => { ok: boolean; message: string };
  resetDemoData: () => void;
}

const CampusContext = createContext<CampusContextValue | null>(null);

function mergeCampusState(incoming: Partial<CampusState> | null | undefined, currentUser: AuthUser | null = null): CampusState {
  if (!incoming || typeof incoming !== 'object') {
    return { ...INITIAL_CAMPUS_STATE, currentUser };
  }
  const safeArr = <T,>(val: unknown, fallback: T[]): T[] => (Array.isArray(val) ? (val as T[]) : fallback);
  return {
    ...INITIAL_CAMPUS_STATE,
    ...incoming,
    currentUser,
    config: { ...INITIAL_CAMPUS_STATE.config, ...(incoming.config && typeof incoming.config === 'object' ? incoming.config : {}) },
    liveQr: { ...INITIAL_CAMPUS_STATE.liveQr, ...(incoming.liveQr && typeof incoming.liveQr === 'object' ? incoming.liveQr : {}) },
    departments: safeArr(incoming.departments, INITIAL_CAMPUS_STATE.departments),
    subjects: safeArr(incoming.subjects, INITIAL_CAMPUS_STATE.subjects),
    students: safeArr(incoming.students, INITIAL_CAMPUS_STATE.students),
    faculty: safeArr(incoming.faculty, INITIAL_CAMPUS_STATE.faculty),
    classes: safeArr(incoming.classes, INITIAL_CAMPUS_STATE.classes),
    academicTerms: safeArr(incoming.academicTerms, INITIAL_CAMPUS_STATE.academicTerms),
    timetable: safeArr(incoming.timetable, INITIAL_CAMPUS_STATE.timetable),
    sessions: safeArr(incoming.sessions, INITIAL_CAMPUS_STATE.sessions),
    auditLogs: safeArr(incoming.auditLogs, INITIAL_CAMPUS_STATE.auditLogs),
    geoRooms: safeArr(incoming.geoRooms, INITIAL_CAMPUS_STATE.geoRooms),
    notifications: safeArr(incoming.notifications, INITIAL_CAMPUS_STATE.notifications),
    studentSubjects: safeArr(incoming.studentSubjects, INITIAL_CAMPUS_STATE.studentSubjects),
    studentActivities: safeArr(incoming.studentActivities, INITIAL_CAMPUS_STATE.studentActivities),
    systemUsers: safeArr(incoming.systemUsers, INITIAL_CAMPUS_STATE.systemUsers),
  };
}

function loadInitialState(): CampusState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<CampusState>;
      return mergeCampusState(parsed, parsed?.currentUser ?? null);
    }
  } catch {
    // ignore invalid storage
  }
  return INITIAL_CAMPUS_STATE;
}

export const CampusProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<CampusState>(loadInitialState);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const hydratedFromServerRef = useRef(false);
  const skipNextSaveRef = useRef(false);

  // Hydrate full campus state from Express backend on mount
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);
    fetch('/api/state', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { state?: Partial<CampusState> | null } | null) => {
        if (!active) return;
        hydratedFromServerRef.current = true;
        if (data?.state) {
          skipNextSaveRef.current = true;
          const incoming = data.state;
          setState((prev) => mergeCampusState(incoming, prev.currentUser));
        }
      })
      .catch(() => {
        // Offline / preview / slow-wake fallback keeps localStorage active
        hydratedFromServerRef.current = true;
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });
    return () => {
      active = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, []);

  // Save to localStorage immediately and sync to Express backend (debounced)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage full or unavailable
    }

    if (!hydratedFromServerRef.current) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state }),
      }).catch(() => {
        // Graceful fallback if API is temporarily unreachable
      });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [state]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const signIn = useCallback((identifier: string) => {
    const lower = identifier.trim().toLowerCase();
    let user: AuthUser | null = null;

    // Match dynamically created or edited system users first
    const matchedSysUser = state.systemUsers.find(
      (u) => u.email.toLowerCase() === lower || (u.userCode && u.userCode.toLowerCase() === lower),
    );
    if (matchedSysUser) {
      const matchedFacByEmail = state.faculty.find(
        (f) => f.email.toLowerCase() === matchedSysUser.email.toLowerCase(),
      );
      const isSuperAdmin = Boolean(matchedFacByEmail?.isSuperAdmin) || matchedSysUser.role === 'Admin';
      const roleKey = (isSuperAdmin ? 'admin' : matchedSysUser.role.toLowerCase()) as UserRole;
      const base = DEMO_USERS[roleKey];
      const initials = matchedSysUser.name
        .replace(/^(Dr\.|Prof\.|Mr\.|Mrs\.|Miss|Ms\.)\s*/i, '')
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase() || base.initials;
      user = {
        ...base,
        id: matchedSysUser.id,
        name: matchedSysUser.name,
        initials,
        email: matchedSysUser.email,
        role: roleKey,
        roleTitle: isSuperAdmin
          ? 'Super Admin • Full Access'
          : matchedFacByEmail?.designation ?? base.roleTitle,
        department: matchedSysUser.department,
        employeeCode: roleKey !== 'student' ? matchedSysUser.userCode : undefined,
        rollNo: roleKey === 'student' ? matchedSysUser.userCode : undefined,
      };
    } else {
      const matchedFaculty = state.faculty.find(
        (f) => f.email.toLowerCase() === lower || f.code.toLowerCase() === lower,
      );
      const matchedStudent = state.students.find(
        (st) => st.email.toLowerCase() === lower || st.rollNo.toLowerCase() === lower,
      );
      if (matchedFaculty) {
        const isSuperAdmin = Boolean(matchedFaculty.isSuperAdmin);
        user = {
          ...(isSuperAdmin ? DEMO_USERS.admin : DEMO_USERS.faculty),
          id: matchedFaculty.id,
          name: matchedFaculty.name,
          initials: matchedFaculty.initials,
          email: matchedFaculty.email,
          role: isSuperAdmin ? 'admin' : 'faculty',
          roleTitle: isSuperAdmin ? 'Super Admin • Full Access' : matchedFaculty.designation,
          department: matchedFaculty.department,
          employeeCode: matchedFaculty.code,
        };
      } else if (matchedStudent) {
        const initials = matchedStudent.name
          .split(' ')
          .map((n) => n[0])
          .join('')
          .slice(0, 2)
          .toUpperCase() || 'ST';
        user = {
          ...DEMO_USERS.student,
          id: matchedStudent.id,
          name: matchedStudent.name,
          initials,
          email: matchedStudent.email,
          role: 'student',
          roleTitle: 'Undergraduate Student',
          department: matchedStudent.department,
          phone: matchedStudent.phone ?? 'Not Provided',
          rollNo: matchedStudent.rollNo,
          enrollmentNo: matchedStudent.enrollmentNo ?? matchedStudent.rollNo,
          program: matchedStudent.classLabel ?? `B.Tech ${matchedStudent.department}`,
          semester: matchedStudent.semester,
          division: matchedStudent.division,
        };
      } else if (lower.includes('ecse1040spp') || lower.includes('satish') || lower.includes('pise') || lower.includes('super') || lower.includes('admin')) {
        user = DEMO_USERS.admin;
      } else if (lower.includes('stu') || lower.includes('aarav') || lower.includes('cse24') || lower.includes('roll')) {
        user = DEMO_USERS.student;
      } else if (lower.includes('hod') || lower.includes('suraj') || lower.includes('redekar')) {
        user = DEMO_USERS.hod;
      } else if (lower.includes('fac') || lower.includes('shwetali') || lower.includes('prof')) {
        user = DEMO_USERS.faculty;
      } else {
        user = DEMO_USERS.admin;
      }
    }
    setState((prev) => ({ ...prev, currentUser: user }));
    pushToast(`Signed in as ${user.name} (${user.roleTitle})`, 'success');
    return user;
  }, [state.systemUsers, state.faculty, state.students, pushToast]);

  const signInAsRole = useCallback((role: UserRole) => {
    const user = DEMO_USERS[role];
    setState((prev) => ({ ...prev, currentUser: user }));
    pushToast(`Switched workspace to ${user.name} (${role.charAt(0).toUpperCase() + role.slice(1)})`, 'info');
  }, [pushToast]);

  const signOut = useCallback(() => {
    setState((prev) => ({ ...prev, currentUser: null }));
    pushToast('Signed out securely.', 'info');
  }, [pushToast]);

  const createSession = useCallback(
    (payload: {
      subjectCode: string;
      classLabel: string;
      lectureLabel: string;
      type: 'Lecture' | 'Lab';
      room: string;
      method: AttendanceMethod;
      geoFenceEnabled: boolean;
      geoRadiusMeters: number;
      timeSlot?: string;
      endTime?: string;
      timeLimitMins?: number;
      description?: string;
      asDraft?: boolean;
    }): AttendanceSession => {
      const subject = state.subjects.find((s) => s.code === payload.subjectCode);
      const cls = state.classes.find((c) => c.name === payload.classLabel);
      const isLive = !payload.asDraft && payload.method.includes('QR');
      const newSession: AttendanceSession = {
        id: `ses-${Date.now()}`,
        subjectCode: payload.subjectCode,
        subjectName: subject?.name ?? payload.subjectCode,
        lectureLabel: payload.lectureLabel,
        type: payload.type,
        facultyName: state.currentUser?.role === 'faculty' ? state.currentUser.name : 'Ms. Shwetali Tanaji Lohar',
        classLabel: payload.classLabel,
        department: subject?.department ?? 'CSE',
        room: payload.room,
        date: '28 Dec 2026',
        timeSlot: payload.timeSlot || formatNowTime(),
        endTime: payload.endTime,
        timeLimitMins: payload.timeLimitMins,
        description: payload.description,
        method: payload.method,
        presentCount: 0,
        totalCount: cls?.studentsCount ?? 60,
        status: payload.asDraft ? 'Draft' : isLive ? 'In Progress' : 'Scheduled',
        geoFenceEnabled: payload.geoFenceEnabled,
        geoRadiusMeters: payload.geoRadiusMeters,
        marks: {},
      };
      setState((prev) => ({
        ...prev,
        sessions: [newSession, ...prev.sessions],
        liveQr: isLive
          ? {
              active: true,
              sessionId: newSession.id,
              subjectCode: newSession.subjectCode,
              subjectName: newSession.subjectName,
              lectureLabel: newSession.lectureLabel,
              room: newSession.room,
              classLabel: newSession.classLabel,
              token: generateQrToken(newSession.subjectCode),
              rotatedAt: Date.now(),
              rotationIntervalSec: prev.liveQr.rotationIntervalSec || prev.config.qrRotationSec || 120,
              geoFenceEnabled: payload.geoFenceEnabled,
              geoRadiusMeters: payload.geoRadiusMeters,
              recentCheckIns: [],
            }
          : prev.liveQr,
      }));
      pushToast(
        payload.asDraft
          ? `Saved draft for ${newSession.subjectCode} (${newSession.lectureLabel})`
          : `Created ${newSession.subjectCode} (${newSession.lectureLabel})`,
        'success',
      );
      return newSession;
    },
    [state.subjects, state.classes, state.currentUser, pushToast],
  );

  const updateSession = useCallback(
    (sessionId: string, patch: Partial<Omit<AttendanceSession, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => (s.id === sessionId ? { ...s, ...patch } : s)),
        liveQr:
          prev.liveQr.sessionId === sessionId
            ? {
                ...prev.liveQr,
                subjectCode: patch.subjectCode ?? prev.liveQr.subjectCode,
                subjectName: patch.subjectName ?? prev.liveQr.subjectName,
                lectureLabel: patch.lectureLabel ?? prev.liveQr.lectureLabel,
                room: patch.room ?? prev.liveQr.room,
                classLabel: patch.classLabel ?? prev.liveQr.classLabel,
                geoFenceEnabled: patch.geoFenceEnabled ?? prev.liveQr.geoFenceEnabled,
                geoRadiusMeters: patch.geoRadiusMeters ?? prev.liveQr.geoRadiusMeters,
              }
            : prev.liveQr,
      }));
      pushToast('Attendance session updated.', 'success');
    },
    [pushToast],
  );

  const deleteSession = useCallback(
    (sessionId: string) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== sessionId),
        liveQr:
          prev.liveQr.sessionId === sessionId
            ? { ...prev.liveQr, active: false }
            : prev.liveQr,
      }));
      pushToast('Attendance session deleted.', 'info');
    },
    [pushToast],
  );

  const finalizeSession = useCallback(
    (sessionId: string, marks?: Record<string, StudentMarkStatus>) => {
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          const nextMarks = marks ?? s.marks;
          const markedPresent = Object.values(nextMarks).filter((v) => v === 'Present' || v === 'Late').length;
          const computedPresent =
            marks && Object.keys(marks).length > 0
              ? Math.min(s.totalCount, Math.max(markedPresent, s.status === 'Draft' ? s.presentCount : markedPresent))
              : s.presentCount > 0
                ? s.presentCount
                : Math.round(s.totalCount * 0.9);
          return {
            ...s,
            marks: nextMarks,
            presentCount: computedPresent,
            status: 'Completed',
          };
        }),
        liveQr:
          prev.liveQr.sessionId === sessionId
            ? { ...prev.liveQr, active: false }
            : prev.liveQr,
      }));
      pushToast('Attendance finalized and locked for reports.', 'success');
    },
    [pushToast],
  );

  const updateSessionMark = useCallback((sessionId: string, rollNo: string, status: StudentMarkStatus) => {
    setState((prev) => ({
      ...prev,
      sessions: prev.sessions.map((s) => {
        if (s.id !== sessionId) return s;
        const prevMark = s.marks[rollNo];
        const nextMarks = { ...s.marks, [rollNo]: status };
        let delta = 0;
        const wasPresent = prevMark === 'Present' || prevMark === 'Late';
        const isPresent = status === 'Present' || status === 'Late';
        if (!wasPresent && isPresent) delta = 1;
        if (wasPresent && !isPresent) delta = -1;
        return {
          ...s,
          marks: nextMarks,
          presentCount: Math.max(0, Math.min(s.totalCount, s.presentCount + delta)),
        };
      }),
    }));
  }, []);

  const recordAuditModification = useCallback(
    (payload: {
      sessionId: string;
      rollNo: string;
      studentName: string;
      toStatus: StudentMarkStatus;
      reason: string;
    }) => {
      setState((prev) => {
        const target = prev.sessions.find((s) => s.id === payload.sessionId);
        if (!target) return prev;
        const fromStatus: StudentMarkStatus = target.marks[payload.rollNo] ?? 'Absent';
        const wasPresent = fromStatus === 'Present' || fromStatus === 'Late';
        const isPresent = payload.toStatus === 'Present' || payload.toStatus === 'Late';
        const delta = !wasPresent && isPresent ? 1 : wasPresent && !isPresent ? -1 : 0;

        return {
          ...prev,
          sessions: prev.sessions.map((s) =>
            s.id === payload.sessionId
              ? {
                  ...s,
                  marks: { ...s.marks, [payload.rollNo]: payload.toStatus },
                  presentCount: Math.max(0, Math.min(s.totalCount, s.presentCount + delta)),
                }
              : s,
          ),
          auditLogs: [
            {
              id: `aud-${Date.now()}`,
              sessionId: payload.sessionId,
              subjectCode: target.subjectCode,
              rollNo: payload.rollNo,
              studentName: payload.studentName,
              fromStatus,
              toStatus: payload.toStatus,
              modifiedBy: prev.currentUser?.name ?? 'Ms. Shwetali Tanaji Lohar',
              timestamp: `28 Dec • ${formatNowTime()}`,
              reason: payload.reason.trim(),
            },
            ...prev.auditLogs,
          ],
        };
      });
      pushToast(`Updated ${payload.rollNo} to ${payload.toStatus} and logged audit entry.`, 'success');
    },
    [pushToast],
  );

  const startLiveQrSession = useCallback(
    (sessionId: string) => {
      setState((prev) => {
        const target = prev.sessions.find((s) => s.id === sessionId);
        if (!target) return prev;
        return {
          ...prev,
          sessions: prev.sessions.map((s) =>
            s.id === sessionId ? { ...s, status: 'In Progress' } : s,
          ),
          liveQr: {
            active: true,
            sessionId: target.id,
            subjectCode: target.subjectCode,
            subjectName: target.subjectName,
            lectureLabel: target.lectureLabel,
            room: target.room,
            classLabel: target.classLabel,
            token: generateQrToken(target.subjectCode),
            rotatedAt: Date.now(),
            rotationIntervalSec: prev.liveQr.rotationIntervalSec || prev.config.qrRotationSec || 120,
            geoFenceEnabled: target.geoFenceEnabled ?? prev.config.requireGeoFence,
            geoRadiusMeters: target.geoRadiusMeters ?? prev.config.defaultGeoRadiusMeters,
            recentCheckIns: prev.liveQr.sessionId === target.id ? prev.liveQr.recentCheckIns : [],
          },
        };
      });
      pushToast('Dynamic QR session started.', 'success');
    },
    [pushToast],
  );

  const rotateLiveQrToken = useCallback(() => {
    setState((prev) => {
      if (!prev.liveQr.active) return prev;
      return {
        ...prev,
        liveQr: {
          ...prev.liveQr,
          token: generateQrToken(prev.liveQr.subjectCode),
          rotatedAt: Date.now(),
        },
      };
    });
  }, []);

  const updateLiveQrInterval = useCallback(
    (seconds: number) => {
      const clamped = Math.max(10, Math.min(600, Math.round(seconds)));
      setState((prev) => ({
        ...prev,
        liveQr: {
          ...prev.liveQr,
          rotationIntervalSec: clamped,
          rotatedAt: Date.now(),
        },
      }));
      const label =
        clamped % 60 === 0
          ? `${clamped / 60} min (${clamped}s)`
          : clamped > 60
            ? `${Math.floor(clamped / 60)}m ${clamped % 60}s`
            : `${clamped}s`;
      pushToast(`QR code refresh time set to ${label}.`, 'success');
    },
    [pushToast],
  );

  const stopLiveQrSession = useCallback(() => {
    setState((prev) => ({
      ...prev,
      liveQr: { ...prev.liveQr, active: false },
      sessions: prev.sessions.map((s) =>
        s.id === prev.liveQr.sessionId ? { ...s, status: 'Completed' } : s,
      ),
    }));
    pushToast('QR session stopped and marked completed.', 'info');
  }, [pushToast]);

  const studentMarkLiveAttendance = useCallback(
    (codeInput: string, distanceMeters: number, methodOverride?: 'QR + Geo-Fence' | 'QR Code'): { ok: boolean; message: string } => {
      const cleaned = codeInput.trim().toUpperCase();
      const activeRoll = state.currentUser?.rollNo ?? 'CSE2401';
      const activeName = state.currentUser?.name ?? 'Aarav Deshmukh';

      if (!state.liveQr.active) {
        return { ok: false, message: 'No active QR session is open right now.' };
      }
      if (state.liveQr.geoFenceEnabled && distanceMeters > state.liveQr.geoRadiusMeters) {
        return {
          ok: false,
          message: `Outside geo-fence (${distanceMeters}m away; max ${state.liveQr.geoRadiusMeters}m). Move closer to ${state.liveQr.room}.`,
        };
      }
      if (cleaned !== '__GEO_ONLY__') {
        if (!cleaned) {
          return { ok: false, message: 'Please enter or scan the live QR token first.' };
        }
        if (cleaned !== state.liveQr.token.toUpperCase()) {
          return {
            ok: false,
            message: 'Token mismatch or expired. Please scan the latest QR code on screen.',
          };
        }
      }
      const activeSession = state.sessions.find((s) => s.id === state.liveQr.sessionId);
      const alreadyMarked =
        state.liveQr.recentCheckIns.some((c) => c.rollNo === activeRoll) ||
        activeSession?.marks?.[activeRoll] === 'Present';
      if (alreadyMarked) {
        return { ok: true, message: `Attendance already recorded for ${activeRoll} in this session.` };
      }

      const timeStr = formatNowTime();
      const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
      const methodLabel =
        methodOverride ?? (state.liveQr.geoFenceEnabled ? 'QR + Geo-Fence' : 'QR Code');

      setState((prev) => {
        const subjectCode = prev.liveQr.subjectCode;
        const subjectName = prev.liveQr.subjectName;
        const sessionId = prev.liveQr.sessionId;
        const hasSubject = prev.studentSubjects.some((sub) => sub.code === subjectCode);
        const matchedSubject = prev.subjects.find((s) => s.code === subjectCode);
        return {
          ...prev,
          liveQr: {
            ...prev.liveQr,
            recentCheckIns: [
              {
                rollNo: activeRoll,
                name: activeName,
                time: timeStr,
                distanceMeters,
                method: methodLabel,
              },
              ...prev.liveQr.recentCheckIns,
            ],
          },
          sessions: prev.sessions.map((s) =>
            s.id === sessionId
              ? {
                  ...s,
                  presentCount: Math.min(s.totalCount, s.presentCount + 1),
                  marks: { ...s.marks, [activeRoll]: 'Present' },
                }
              : s,
          ),
          students: prev.students.map((st) =>
            st.rollNo === activeRoll
              ? {
                  ...st,
                  attended: st.attended + 1,
                  total: st.total + 1,
                  status:
                    ((st.attended + 1) / Math.max(1, st.total + 1)) * 100 >= prev.config.minAttendancePct
                      ? 'Active'
                      : 'Defaulter',
                }
              : st,
          ),
          studentSubjects: hasSubject
            ? prev.studentSubjects.map((sub) =>
                sub.code === subjectCode
                  ? { ...sub, attended: sub.attended + 1, total: sub.total + 1 }
                  : sub,
              )
            : [
                ...prev.studentSubjects,
                {
                  code: subjectCode,
                  name: subjectName,
                  attended: 1,
                  total: 1,
                  facultyName: matchedSubject?.facultyName ?? 'Faculty',
                  credits: matchedSubject?.credits ?? 4,
                  type: matchedSubject?.type ?? 'Theory',
                },
              ],
          studentActivities: [
            {
              id: `act-${Date.now()}`,
              subjectCode,
              subjectName,
              timestamp: `${dateStr}, ${timeStr}`,
              method: methodLabel,
              status: 'Present',
            },
            ...prev.studentActivities,
          ],
          notifications: [
            {
              id: `not-${Date.now()}`,
              role: 'student',
              title: `Attendance Verified: ${subjectCode}`,
              message: `${activeName} (${activeRoll}) marked Present via ${methodLabel} (${distanceMeters}m from ${prev.liveQr.room}).`,
              time: 'Just now',
              read: false,
              tone: 'success',
            },
            ...prev.notifications,
          ],
        };
      });
      pushToast(`Marked Present for ${activeRoll} (${state.liveQr.subjectCode})!`, 'success');
      return { ok: true, message: `Verified! Present recorded for ${activeRoll} in ${state.liveQr.subjectCode} (${state.liveQr.room}).` };
    },
    [state.currentUser, state.liveQr, state.sessions, pushToast],
  );

  const updateConfig = useCallback(
    (patch: Partial<SystemConfig>) => {
      setState((prev) => ({
        ...prev,
        config: { ...prev.config, ...patch },
        liveQr: {
          ...prev.liveQr,
          rotationIntervalSec: patch.qrRotationSec ?? prev.liveQr.rotationIntervalSec,
          geoRadiusMeters: patch.defaultGeoRadiusMeters ?? prev.liveQr.geoRadiusMeters,
          geoFenceEnabled: patch.requireGeoFence ?? prev.liveQr.geoFenceEnabled,
        },
      }));
      pushToast('System configuration saved.', 'success');
    },
    [pushToast],
  );

  const updateGeoRoom = useCallback(
    (roomId: string, patch: { lat?: number; lng?: number; radiusMeters?: number; enabled?: boolean }) => {
      setState((prev) => ({
        ...prev,
        geoRooms: prev.geoRooms.map((r) => (r.id === roomId ? { ...r, ...patch } : r)),
      }));
      pushToast('Geo-fence configuration saved.', 'success');
    },
    [pushToast],
  );

  const addStudent = useCallback(
    (student: Omit<StudentRecord, 'id' | 'status'>) => {
      const pct = student.total > 0 ? (student.attended / student.total) * 100 : 100;
      setState((prev) => ({
        ...prev,
        students: [
          {
            ...student,
            id: `stu-${Date.now()}`,
            status: pct < prev.config.minAttendancePct ? 'Defaulter' : 'Active',
          },
          ...prev.students,
        ],
      }));
      pushToast(`Added student ${student.name} (${student.rollNo}).`, 'success');
    },
    [pushToast],
  );

  const bulkImportStudents = useCallback(
    (
      rows: Omit<StudentRecord, 'id' | 'status'>[],
      options: { updateExisting?: boolean } = { updateExisting: true },
    ) => {
      let added = 0;
      let updated = 0;
      let skipped = 0;

      setState((prev) => {
        const nextStudents = [...prev.students];
        const byRoll = new Map<string, number>();
        nextStudents.forEach((s, idx) => byRoll.set(s.rollNo.trim().toUpperCase(), idx));

        const newRecords: StudentRecord[] = [];
        const stamp = Date.now();
        rows.forEach((raw, idx) => {
          const roll = raw.rollNo.trim().toUpperCase();
          if (!roll || !raw.name.trim()) {
            skipped += 1;
            return;
          }
          const pct = raw.total > 0 ? (raw.attended / raw.total) * 100 : 100;
          const computedStatus: StudentRecord['status'] =
            pct < prev.config.minAttendancePct ? 'Defaulter' : 'Active';

          const existingIdx = byRoll.get(roll);
          if (existingIdx !== undefined) {
            if (options.updateExisting) {
              const existing = nextStudents[existingIdx];
              const nextAttended = raw.total > 0 ? raw.attended : existing.attended;
              const nextTotal = raw.total > 0 ? raw.total : existing.total;
              const nextPct = nextTotal > 0 ? (nextAttended / nextTotal) * 100 : 100;
              nextStudents[existingIdx] = {
                ...existing,
                ...raw,
                rollNo: roll,
                attended: nextAttended,
                total: nextTotal,
                status: nextPct < prev.config.minAttendancePct ? 'Defaulter' : 'Active',
              };
              updated += 1;
            } else {
              skipped += 1;
            }
          } else {
            const newRecord: StudentRecord = {
              ...raw,
              rollNo: roll,
              id: `stu-imp-${stamp}-${idx}`,
              status: computedStatus,
            };
            nextStudents.push(newRecord);
            newRecords.push(newRecord);
            byRoll.set(roll, nextStudents.length - 1);
            added += 1;
          }
        });

        // Recompute live counts on matching classes if counts grew
        const countByClassKey = new Map<string, number>();
        nextStudents.forEach((s) => {
          const key = `${s.department}|${s.classLabel}|${s.division}`.toLowerCase();
          countByClassKey.set(key, (countByClassKey.get(key) ?? 0) + 1);
        });

        const nextClasses = prev.classes.map((c) => {
          const classKey1 = `${c.department}|${c.name.split('•')[0].trim()}|${c.division}`.toLowerCase();
          const matched = countByClassKey.get(classKey1) ?? 0;
          return matched > c.studentsCount ? { ...c, studentsCount: matched } : c;
        });

        return { ...prev, students: nextStudents, classes: nextClasses };
      });

      pushToast(
        `Student upload complete: ${added} added, ${updated} updated${skipped ? `, ${skipped} skipped` : ''}.`,
        'success',
      );
      return { added, updated, skipped };
    },
    [pushToast],
  );

  const bulkAssignStudents = useCallback(
    (
      studentIds: string[],
      assignment: {
        yearLevel?: StudentRecord['yearLevel'];
        semester?: string;
        classLabel?: string;
        division?: string;
        labBatch?: string;
        autoSplitBatches?: string[];
      },
    ) => {
      if (studentIds.length === 0) return;
      const idSet = new Set(studentIds);
      const batchPool = (assignment.autoSplitBatches ?? []).filter(Boolean);
      setState((prev) => {
        // Order selected students by rollNo so batch auto-splitting is deterministic
        const selectedSorted = prev.students
          .filter((s) => idSet.has(s.id))
          .sort((a, b) => a.rollNo.localeCompare(b.rollNo));
        const batchMap = new Map<string, string>();
        if (batchPool.length > 0) {
          selectedSorted.forEach((s, i) => {
            batchMap.set(s.id, batchPool[i % batchPool.length]);
          });
        }

        return {
          ...prev,
          students: prev.students.map((s) => {
            if (!idSet.has(s.id)) return s;
            return {
              ...s,
              yearLevel: assignment.yearLevel ?? s.yearLevel,
              semester: assignment.semester ?? s.semester,
              classLabel: assignment.classLabel ?? s.classLabel,
              division: assignment.division ?? s.division,
              labBatch:
                batchPool.length > 0
                  ? batchMap.get(s.id) ?? s.labBatch
                  : assignment.labBatch !== undefined
                    ? assignment.labBatch
                    : s.labBatch,
            };
          }),
        };
      });
      pushToast(
        `Updated assignment for ${studentIds.length} student${studentIds.length > 1 ? 's' : ''}.`,
        'success',
      );
    },
    [pushToast],
  );

  const applyLabBatchMapping = useCallback(
    (
      classId: string,
      labBatches: string[],
      assignments: {
        studentId: string;
        labBatch: string;
        enrollIntoClass?: boolean;
      }[],
    ) => {
      const cleanBatches = Array.from(
        new Set(labBatches.map((b) => b.trim().toUpperCase()).filter(Boolean)),
      );
      const mapByStudent = new Map(assignments.map((a) => [a.studentId, a]));

      setState((prev) => {
        const cls = prev.classes.find((c) => c.id === classId);
        if (!cls) return prev;
        const classPrefix = cls.name.split('•')[0].trim();

        const nextStudents = prev.students.map((s) => {
          const entry = mapByStudent.get(s.id);
          if (!entry) return s;
          const nextBatch = entry.labBatch.trim().toUpperCase() || undefined;
          if (entry.enrollIntoClass) {
            return {
              ...s,
              yearLevel: cls.yearLevel ?? s.yearLevel,
              semester: cls.semester,
              classLabel: classPrefix,
              division: cls.division,
              labBatch: nextBatch,
            };
          }
          return {
            ...s,
            labBatch: nextBatch,
          };
        });

        const nextClasses = prev.classes.map((c) => {
          if (c.id !== classId) return c;
          const enrolledNow = nextStudents.filter((s) => {
            if (s.department.toLowerCase() !== c.department.toLowerCase()) return false;
            if (s.division.trim().toLowerCase() !== c.division.trim().toLowerCase()) return false;
            if (s.classLabel.trim().toLowerCase() === classPrefix.toLowerCase()) return true;
            return Boolean(c.yearLevel && s.yearLevel === c.yearLevel);
          }).length;
          return {
            ...c,
            labBatches: cleanBatches.length > 0 ? cleanBatches : c.labBatches,
            studentsCount: Math.max(c.studentsCount, enrolledNow),
          };
        });

        return { ...prev, students: nextStudents, classes: nextClasses };
      });

      pushToast(
        `Saved lab batch mapping (${cleanBatches.join(', ')}) for ${assignments.length} student${assignments.length === 1 ? '' : 's'}.`,
        'success',
      );
    },
    [pushToast],
  );

  const updateStudent = useCallback(
    (studentId: string, patch: Partial<Omit<StudentRecord, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) => {
          if (s.id !== studentId) return s;
          const nextAttended = patch.attended ?? s.attended;
          const nextTotal = patch.total ?? s.total;
          const pct = nextTotal > 0 ? (nextAttended / nextTotal) * 100 : 100;
          const nextStatus =
            patch.status === 'Inactive'
              ? 'Inactive'
              : patch.attended !== undefined || patch.total !== undefined
                ? pct < prev.config.minAttendancePct
                  ? 'Defaulter'
                  : 'Active'
                : patch.status ?? s.status;
          return { ...s, ...patch, status: nextStatus };
        }),
      }));
      pushToast('Student record updated.', 'success');
    },
    [pushToast],
  );

  const deleteStudent = useCallback(
    (studentId: string) => {
      setState((prev) => ({
        ...prev,
        students: prev.students.filter((s) => s.id !== studentId),
      }));
      pushToast('Student removed from directory.', 'info');
    },
    [pushToast],
  );

  const addDepartment = useCallback(
    (dept: Omit<Department, 'id' | 'dailyLocked' | 'lastLockTime'>) => {
      setState((prev) => ({
        ...prev,
        departments: [
          ...prev.departments,
          {
            ...dept,
            id: `dept-${Date.now()}`,
            dailyLocked: false,
            lastLockTime: 'Not locked yet',
            status: dept.status ?? 'Active',
            program: dept.program ?? 'B.Tech',
          },
        ],
      }));
      pushToast(`Added department ${dept.name}.`, 'success');
    },
    [pushToast],
  );

  const updateDepartment = useCallback(
    (deptId: string, patch: Partial<Department>) => {
      setState((prev) => ({
        ...prev,
        departments: prev.departments.map((d) => (d.id === deptId ? { ...d, ...patch } : d)),
      }));
      pushToast('Department updated successfully.', 'success');
    },
    [pushToast],
  );

  const deleteDepartment = useCallback(
    (deptId: string) => {
      setState((prev) => ({
        ...prev,
        departments: prev.departments.filter((d) => d.id !== deptId),
      }));
      pushToast('Department removed.', 'info');
    },
    [pushToast],
  );

  const toggleDepartmentLock = useCallback(
    (deptId: string) => {
      setState((prev) => ({
        ...prev,
        departments: prev.departments.map((d) =>
          d.id === deptId
            ? {
                ...d,
                dailyLocked: !d.dailyLocked,
                lastLockTime: !d.dailyLocked ? `28 Dec, ${formatNowTime()}` : d.lastLockTime,
              }
            : d,
        ),
      }));
      pushToast('Department daily lock updated.', 'info');
    },
    [pushToast],
  );

  const addFaculty = useCallback(
    (member: Omit<FacultyMember, 'id' | 'initials' | 'sessionsConducted' | 'activeToday'>) => {
      const initials = member.name
        .replace(/^(Dr\.|Prof\.|Mr\.|Mrs\.|Miss|Ms\.)\s*/i, '')
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      setState((prev) => {
        const hasUser = prev.systemUsers.some(
          (u) => u.email.toLowerCase() === member.email.toLowerCase(),
        );
        return {
          ...prev,
          faculty: [
            {
              ...member,
              id: `fac-${Date.now()}`,
              initials: initials || 'FC',
              sessionsConducted: 0,
              activeToday: true,
            },
            ...prev.faculty,
          ],
          systemUsers: hasUser
            ? prev.systemUsers
            : [
                {
                  id: `sys-fac-${Date.now()}`,
                  userCode: member.code,
                  name: member.name,
                  email: member.email,
                  role: 'Faculty',
                  department: member.department,
                  status: 'Active',
                  lastLogin: 'Never',
                },
                ...prev.systemUsers,
              ],
        };
      });
      pushToast(`Added faculty ${member.name} and linked account.`, 'success');
    },
    [pushToast],
  );

  const updateFaculty = useCallback(
    (facultyId: string, patch: Partial<Omit<FacultyMember, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        faculty: prev.faculty.map((f) => {
          if (f.id !== facultyId) return f;
          const nextName = patch.name ?? f.name;
          const nextInitials = patch.name
            ? nextName
                .replace(/^(Dr\.|Prof\.|Mr\.|Mrs\.|Miss|Ms\.)\s*/i, '')
                .split(' ')
                .map((n) => n[0])
                .join('')
                .slice(0, 2)
                .toUpperCase() || f.initials
            : f.initials;
          return { ...f, ...patch, initials: nextInitials };
        }),
      }));
      pushToast('Faculty details updated.', 'success');
    },
    [pushToast],
  );

  const deleteFaculty = useCallback(
    (facultyId: string) => {
      setState((prev) => ({
        ...prev,
        faculty: prev.faculty.filter((f) => f.id !== facultyId),
      }));
      pushToast('Faculty member removed.', 'info');
    },
    [pushToast],
  );

  const addSubject = useCallback(
    (subject: Omit<Subject, 'id'>) => {
      const code = subject.code.trim().toUpperCase();
      setState((prev) => ({
        ...prev,
        subjects: [{ ...subject, code, id: `sub-${Date.now()}` }, ...prev.subjects],
        faculty: prev.faculty.map((f) => {
          if (f.name.trim().toLowerCase() !== subject.facultyName.trim().toLowerCase()) return f;
          if (f.subjects.includes(code)) return f;
          return { ...f, subjects: [...f.subjects, code] };
        }),
      }));
      pushToast(`Added ${subject.code} • ${subject.name} and linked to ${subject.facultyName}.`, 'success');
    },
    [pushToast],
  );

  const updateSubject = useCallback(
    (subjectId: string, patch: Partial<Omit<Subject, 'id'>>) => {
      setState((prev) => {
        const existing = prev.subjects.find((s) => s.id === subjectId);
        if (!existing) return prev;
        const nextCode = (patch.code ?? existing.code).trim().toUpperCase();
        const nextName = patch.name ?? existing.name;
        const nextFaculty = patch.facultyName ?? existing.facultyName;
        const codeChanged = nextCode !== existing.code;
        const facultyChanged =
          nextFaculty.trim().toLowerCase() !== existing.facultyName.trim().toLowerCase();

        return {
          ...prev,
          subjects: prev.subjects.map((s) =>
            s.id === subjectId ? { ...s, ...patch, code: nextCode, name: nextName, facultyName: nextFaculty } : s,
          ),
          faculty: prev.faculty.map((f) => {
            const isPrevFac = f.name.trim().toLowerCase() === existing.facultyName.trim().toLowerCase();
            const isNextFac = f.name.trim().toLowerCase() === nextFaculty.trim().toLowerCase();
            let subs = [...f.subjects];
            if (isPrevFac && (facultyChanged || codeChanged)) {
              subs = subs.filter((c) => c !== existing.code);
            }
            if (isNextFac && !subs.includes(nextCode)) {
              subs.push(nextCode);
            }
            return subs.length !== f.subjects.length || subs.some((c, i) => c !== f.subjects[i])
              ? { ...f, subjects: subs }
              : f;
          }),
          timetable: prev.timetable.map((t) =>
            t.subjectCode === existing.code
              ? {
                  ...t,
                  subjectCode: nextCode,
                  subjectName: nextName,
                  facultyName: facultyChanged ? nextFaculty : t.facultyName,
                }
              : t,
          ),
        };
      });
      pushToast('Subject details & faculty assignment updated.', 'success');
    },
    [pushToast],
  );

  const deleteSubject = useCallback(
    (subjectId: string) => {
      setState((prev) => {
        const existing = prev.subjects.find((s) => s.id === subjectId);
        return {
          ...prev,
          subjects: prev.subjects.filter((s) => s.id !== subjectId),
          faculty: existing
            ? prev.faculty.map((f) => ({
                ...f,
                subjects: f.subjects.filter((c) => c !== existing.code),
              }))
            : prev.faculty,
        };
      });
      pushToast('Subject removed.', 'info');
    },
    [pushToast],
  );

  const addClass = useCallback(
    (cls: Omit<ClassDivision, 'id'>) => {
      setState((prev) => ({
        ...prev,
        classes: [...prev.classes, { ...cls, id: `cls-${Date.now()}` }],
      }));
      pushToast(`Added class ${cls.name}.`, 'success');
    },
    [pushToast],
  );

  const updateClass = useCallback(
    (classId: string, patch: Partial<Omit<ClassDivision, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        classes: prev.classes.map((c) => (c.id === classId ? { ...c, ...patch } : c)),
      }));
      pushToast('Class / division updated.', 'success');
    },
    [pushToast],
  );

  const deleteClass = useCallback(
    (classId: string) => {
      setState((prev) => ({
        ...prev,
        classes: prev.classes.filter((c) => c.id !== classId),
      }));
      pushToast('Class / division removed.', 'info');
    },
    [pushToast],
  );

  const addAcademicTerm = useCallback(
    (term: Omit<AcademicTerm, 'id'>) => {
      setState((prev) => ({
        ...prev,
        academicTerms: [{ ...term, id: `term-${Date.now()}` }, ...prev.academicTerms],
      }));
      pushToast(`Added term ${term.year} • ${term.semester}.`, 'success');
    },
    [pushToast],
  );

  const updateAcademicTerm = useCallback(
    (termId: string, patch: Partial<Omit<AcademicTerm, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        academicTerms: prev.academicTerms.map((t) => (t.id === termId ? { ...t, ...patch } : t)),
      }));
      pushToast('Academic term updated.', 'success');
    },
    [pushToast],
  );

  const deleteAcademicTerm = useCallback(
    (termId: string) => {
      setState((prev) => ({
        ...prev,
        academicTerms: prev.academicTerms.filter((t) => t.id !== termId),
      }));
      pushToast('Academic term removed.', 'info');
    },
    [pushToast],
  );

  const addTimetableSlot = useCallback(
    (slot: Omit<TimetableSlot, 'id'>) => {
      setState((prev) => ({
        ...prev,
        timetable: [...prev.timetable, { ...slot, id: `tt-${Date.now()}` }],
      }));
      pushToast(`Added timetable slot: ${slot.subjectCode} (${slot.day} ${slot.time}).`, 'success');
    },
    [pushToast],
  );

  const bulkImportTimetable = useCallback(
    (
      slots: Omit<TimetableSlot, 'id'>[],
      options: { replaceDivision?: string | null } = {},
    ) => {
      const stamp = Date.now();
      const newEntries: TimetableSlot[] = slots.map((s, idx) => ({
        ...s,
        id: `tt-imp-${stamp}-${idx}`,
      }));

      setState((prev) => {
        const base =
          options.replaceDivision && options.replaceDivision !== 'ALL'
            ? prev.timetable.filter((t) => t.division !== options.replaceDivision)
            : options.replaceDivision === 'ALL'
              ? []
              : prev.timetable;
        return {
          ...prev,
          timetable: [...base, ...newEntries],
        };
      });

      pushToast(`Imported ${newEntries.length} timetable slot${newEntries.length === 1 ? '' : 's'} from Excel.`, 'success');
      return newEntries.length;
    },
    [pushToast],
  );

  const updateTimetableSlot = useCallback(
    (slotId: string, patch: Partial<Omit<TimetableSlot, 'id'>>) => {
      setState((prev) => ({
        ...prev,
        timetable: prev.timetable.map((t) => (t.id === slotId ? { ...t, ...patch } : t)),
      }));
      pushToast('Timetable slot updated.', 'success');
    },
    [pushToast],
  );

  const swapTimetableSlots = useCallback(
    (sourceId: string, targetId: string) => {
      if (sourceId === targetId) return;
      let summary = '';
      setState((prev) => {
        const a = prev.timetable.find((t) => t.id === sourceId);
        const b = prev.timetable.find((t) => t.id === targetId);
        if (!a || !b) return prev;
        summary = `Swapped ${a.subjectCode} (${a.day} ${a.time}) ↔ ${b.subjectCode} (${b.day} ${b.time}).`;
        return {
          ...prev,
          timetable: prev.timetable.map((t) => {
            if (t.id === sourceId) {
              return { ...t, day: b.day, time: b.time, endTime: b.endTime };
            }
            if (t.id === targetId) {
              return { ...t, day: a.day, time: a.time, endTime: a.endTime };
            }
            return t;
          }),
        };
      });
      if (summary) pushToast(summary, 'success');
    },
    [pushToast],
  );

  const moveTimetableSlot = useCallback(
    (slotId: string, day: TimetableSlot['day'], time: string, endTime?: string) => {
      let summary = '';
      setState((prev) => {
        const slot = prev.timetable.find((t) => t.id === slotId);
        if (!slot) return prev;
        if (slot.day === day && slot.time === time) return prev;
        summary = `Moved ${slot.subjectCode} to ${day} ${time}${endTime ? ` – ${endTime}` : ''}.`;
        return {
          ...prev,
          timetable: prev.timetable.map((t) =>
            t.id === slotId ? { ...t, day, time, endTime: endTime ?? t.endTime } : t,
          ),
        };
      });
      if (summary) pushToast(summary, 'success');
    },
    [pushToast],
  );

  const restoreTimetable = useCallback(
    (snapshot: TimetableSlot[]) => {
      setState((prev) => ({
        ...prev,
        timetable: snapshot,
      }));
      pushToast('Undid last timetable change.', 'info');
    },
    [pushToast],
  );

  const deleteTimetableSlot = useCallback(
    (slotId: string) => {
      setState((prev) => ({
        ...prev,
        timetable: prev.timetable.filter((t) => t.id !== slotId),
      }));
      pushToast('Timetable slot removed.', 'info');
    },
    [pushToast],
  );

  const addSystemUser = useCallback(
    (user: { userCode?: string; name: string; email: string; role: 'Admin' | 'HOD' | 'Faculty' | 'Student'; department: string }) => {
      setState((prev) => ({
        ...prev,
        systemUsers: [
          {
            ...user,
            userCode: user.userCode || `${user.role.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`,
            id: `su-${Date.now()}`,
            status: 'Active',
            lastLogin: 'Never',
          },
          ...prev.systemUsers,
        ],
      }));
      pushToast(`Created user account for ${user.name}.`, 'success');
    },
    [pushToast],
  );

  const updateSystemUser = useCallback(
    (userId: string, patch: Partial<SystemUserRecord>) => {
      setState((prev) => ({
        ...prev,
        systemUsers: prev.systemUsers.map((u) => (u.id === userId ? { ...u, ...patch } : u)),
      }));
      pushToast('User account updated.', 'success');
    },
    [pushToast],
  );

  const toggleSystemUserStatus = useCallback(
    (userId: string) => {
      setState((prev) => ({
        ...prev,
        systemUsers: prev.systemUsers.map((u) =>
          u.id === userId ? { ...u, status: u.status === 'Active' ? 'Inactive' : 'Active' } : u,
        ),
      }));
      pushToast('User status updated.', 'info');
    },
    [pushToast],
  );

  const deleteSystemUser = useCallback(
    (userId: string) => {
      setState((prev) => ({
        ...prev,
        systemUsers: prev.systemUsers.filter((u) => u.id !== userId),
      }));
      pushToast('User account deleted.', 'info');
    },
    [pushToast],
  );

  const changePassword = useCallback(
    (currentPassword: string, newPassword: string) => {
      if (!currentPassword.trim()) {
        return { ok: false, message: 'Please enter your current password.' };
      }
      if (newPassword.length < 8) {
        return { ok: false, message: 'New password must be at least 8 characters long.' };
      }
      pushToast('Password updated successfully.', 'success');
      return { ok: true, message: 'Your password has been updated securely.' };
    },
    [pushToast],
  );

  const markAllNotificationsRead = useCallback((role: UserRole) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.role === role || n.role === 'all' ? { ...n, read: true } : n,
      ),
    }));
  }, []);

  const importAttendanceRows = useCallback(
    (rows: { rollNo: string; status: StudentMarkStatus }[], sessionId: string) => {
      let applied = 0;
      setState((prev) => ({
        ...prev,
        sessions: prev.sessions.map((s) => {
          if (s.id !== sessionId) return s;
          const nextMarks = { ...s.marks };
          rows.forEach((r) => {
            if (r.rollNo) {
              nextMarks[r.rollNo.trim().toUpperCase()] = r.status;
              applied++;
            }
          });
          const present = Object.values(nextMarks).filter((v) => v === 'Present' || v === 'Late').length;
          return {
            ...s,
            marks: nextMarks,
            presentCount: Math.min(s.totalCount, Math.max(present, s.presentCount)),
            method: 'Excel Import',
            status: 'Completed',
          };
        }),
      }));
      pushToast(`Imported ${applied} attendance records successfully.`, 'success');
      return applied;
    },
    [pushToast],
  );

  const resetDemoData = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    fetch('/api/reset', { method: 'POST' }).catch(() => {
      // ignore offline reset error
    });
    setState({ ...INITIAL_CAMPUS_STATE, currentUser: state.currentUser });
    pushToast('Workspace data reset to initial state.', 'info');
  }, [state.currentUser, pushToast]);

  return (
    <CampusContext.Provider
      value={{
        state,
        toasts,
        pushToast,
        dismissToast,
        signIn,
        signInAsRole,
        signOut,
        createSession,
        updateSession,
        deleteSession,
        finalizeSession,
        updateSessionMark,
        recordAuditModification,
        startLiveQrSession,
        rotateLiveQrToken,
        updateLiveQrInterval,
        stopLiveQrSession,
        studentMarkLiveAttendance,
        updateConfig,
        updateGeoRoom,
        addStudent,
        bulkImportStudents,
        bulkAssignStudents,
        applyLabBatchMapping,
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
        bulkImportTimetable,
        updateTimetableSlot,
        swapTimetableSlots,
        moveTimetableSlot,
        restoreTimetable,
        deleteTimetableSlot,
        addSystemUser,
        updateSystemUser,
        toggleSystemUserStatus,
        deleteSystemUser,
        markAllNotificationsRead,
        importAttendanceRows,
        changePassword,
        resetDemoData,
      }}
    >
      {children}
    </CampusContext.Provider>
  );
};

export function useCampus() {
  const ctx = useContext(CampusContext);
  if (!ctx) throw new Error('useCampus must be used inside CampusProvider');
  return ctx;
}
