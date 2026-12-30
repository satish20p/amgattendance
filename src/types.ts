export type UserRole = 'admin' | 'hod' | 'faculty' | 'student';

export type AttendanceMethod = 'QR + Geo-Fence' | 'QR Code' | 'Manual' | 'Excel Import';
export type SessionStatus = 'Completed' | 'In Progress' | 'Draft' | 'Scheduled';
export type StudentMarkStatus = 'Present' | 'Absent' | 'Late';

export interface AuthUser {
  id: string;
  name: string;
  initials: string;
  email: string;
  role: UserRole;
  roleTitle: string;
  department?: string;
  phone?: string;
  rollNo?: string;
  enrollmentNo?: string;
  program?: string;
  semester?: string;
  division?: string;
  employeeCode?: string;
}

export interface Department {
  id: string;
  code: string;
  name: string;
  hodName: string;
  hodEmail: string;
  hodMobile?: string;
  facultyCount: number;
  studentCount: number;
  attendancePct: number;
  dailyLocked: boolean;
  lastLockTime: string;
  program?: string;
  status?: 'Active' | 'Inactive';
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  type: 'Theory' | 'Lab';
  credits: number;
  department: string;
  semester: string;
  facultyName: string;
  yearLevel?: YearLevel;
  classLabel?: string;
  division?: string;
  labBatches?: string[];
  mappedStudentIds?: string[];
}

export type YearLevel = 'FY' | 'SY' | 'TY' | 'BTech';

export interface StudentRecord {
  id: string;
  rollNo: string;
  enrollmentNo?: string;
  name: string;
  email: string;
  phone?: string;
  department: string;
  yearLevel?: YearLevel;
  classLabel: string;
  division: string;
  labBatch?: string;
  semester: string;
  attended: number;
  total: number;
  status: 'Active' | 'Defaulter' | 'Inactive';
}

export interface FacultyMember {
  id: string;
  code: string;
  name: string;
  initials: string;
  email: string;
  designation: string;
  department: string;
  qualification?: string;
  areaOfExpertise?: string;
  teachingExperience?: string;
  industrialExperience?: string;
  isSuperAdmin?: boolean;
  subjects: string[];
  sessionsConducted: number;
  activeToday: boolean;
}

export interface AttendanceSession {
  id: string;
  subjectCode: string;
  subjectName: string;
  lectureLabel: string;
  type: 'Lecture' | 'Lab';
  facultyName: string;
  classLabel: string;
  department: string;
  room: string;
  date: string;
  timeSlot: string;
  endTime?: string;
  timeLimitMins?: number;
  description?: string;
  method: AttendanceMethod;
  presentCount: number;
  totalCount: number;
  status: SessionStatus;
  marks: Record<string, StudentMarkStatus>;
  geoFenceEnabled?: boolean;
  geoRadiusMeters?: number;
}

export interface AuditLogEntry {
  id: string;
  sessionId: string;
  subjectCode: string;
  rollNo: string;
  studentName: string;
  fromStatus: StudentMarkStatus;
  toStatus: StudentMarkStatus;
  modifiedBy: string;
  timestamp: string;
  reason: string;
}

export interface ClassDivision {
  id: string;
  name: string;
  department: string;
  yearLevel?: YearLevel;
  semester: string;
  division: string;
  labBatches?: string[];
  studentsCount: number;
  room: string;
  counselor: string;
}

export interface AcademicTerm {
  id: string;
  year: string;
  semester: string;
  startDate: string;
  endDate: string;
  status: 'Active' | 'Completed' | 'Upcoming';
}

export interface TimetableSlot {
  id: string;
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';
  time: string;
  endTime?: string;
  yearLevel?: YearLevel;
  semester?: string;
  subjectCode: string;
  subjectName: string;
  type: 'Lecture' | 'Lab';
  labBatch?: string;
  room: string;
  division: string;
  facultyName: string;
}

export interface CampusNotification {
  id: string;
  role: UserRole | 'all';
  title: string;
  message: string;
  time: string;
  read: boolean;
  tone: 'info' | 'warning' | 'success' | 'danger';
}

export interface GeoFenceRoom {
  id: string;
  name: string;
  building: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  enabled: boolean;
}

export interface LiveQrSession {
  active: boolean;
  sessionId: string | null;
  subjectCode: string;
  subjectName: string;
  lectureLabel: string;
  room: string;
  classLabel: string;
  token: string;
  rotatedAt: number;
  rotationIntervalSec: number;
  geoFenceEnabled: boolean;
  geoRadiusMeters: number;
  recentCheckIns: {
    rollNo: string;
    name: string;
    time: string;
    distanceMeters: number;
    method: 'QR + Geo-Fence' | 'QR Code';
  }[];
}

export interface SystemConfig {
  institutionName: string;
  academicYear: string;
  activeSemester: string;
  minAttendancePct: number;
  qrRotationSec: number;
  defaultGeoRadiusMeters: number;
  dailyLockTime: string;
  requireGeoFence: boolean;
  allowLateEntryMinutes: number;
}

export interface StudentSubjectSummary {
  code: string;
  name: string;
  attended: number;
  total: number;
  facultyName: string;
  credits: number;
  type: 'Theory' | 'Lab';
}

export interface StudentActivityItem {
  id: string;
  subjectCode: string;
  subjectName: string;
  timestamp: string;
  method: AttendanceMethod;
  status: StudentMarkStatus;
}

export interface SystemUserRecord {
  id: string;
  userCode?: string;
  name: string;
  email: string;
  role: 'Admin' | 'HOD' | 'Faculty' | 'Student';
  department: string;
  status: 'Active' | 'Inactive';
  lastLogin: string;
}

export interface CampusState {
  currentUser: AuthUser | null;
  departments: Department[];
  subjects: Subject[];
  students: StudentRecord[];
  faculty: FacultyMember[];
  classes: ClassDivision[];
  academicTerms: AcademicTerm[];
  timetable: TimetableSlot[];
  sessions: AttendanceSession[];
  auditLogs: AuditLogEntry[];
  notifications: CampusNotification[];
  geoRooms: GeoFenceRoom[];
  config: SystemConfig;
  liveQr: LiveQrSession;
  studentSubjects: StudentSubjectSummary[];
  studentActivities: StudentActivityItem[];
  systemUsers: SystemUserRecord[];
}
