import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  RefreshCw,
  Square,
  Play,
  Pause,
  LocateFixed,
  CheckCircle2,
  Download,
  Upload,
  FileSpreadsheet,
  Search,
  MapPin,
  Users,
  Save,
  AlertTriangle,
  History,
  ShieldCheck,
  QrCode,
  Edit3,
  Plus,
  Pencil,
  Trash2,
  FileText,
  Layers,
  Clock,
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
import { SessionFormModal, StudentFormModal, SubjectFormModal } from '../shared/CrudModals';
import { SubjectLabMapperModal, resolveSubjectLabStudents } from '../shared/SubjectLabMapperModal';
import { HodTimetableManagement } from '../hod/HodTimetableManagement';
import type { AttendanceMethod, AttendanceSession, StudentMarkStatus, StudentRecord, Subject } from '../../types';

interface FacultyModulesProps {
  tab: string;
  selectedSessionId: string;
  onSelectSession: (id: string) => void;
  onNavigate: (tab: string, sessionId?: string) => void;
}

interface ParsedCsvResult {
  valid: { rollNo: string; name: string; status: StudentMarkStatus }[];
  invalid: { line: number; rollNo: string; reason: string }[];
  duplicates: { line: number; rollNo: string; reason: string }[];
}

export const FacultyModules: React.FC<FacultyModulesProps> = ({
  tab,
  selectedSessionId,
  onSelectSession,
  onNavigate,
}) => {
  const {
    state,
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
    updateGeoRoom,
    importAttendanceRows,
    addSubject,
    updateSubject,
    deleteSubject,
    addStudent,
    updateStudent,
    deleteStudent,
    pushToast,
  } = useCampus();

  // Dynamic subject & division roster editing state
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [mappingSubject, setMappingSubject] = useState<Subject | null>(null);
  const [viewingSubjectStudents, setViewingSubjectStudents] = useState<Subject | null>(null);
  const [showAllDeptSubjects, setShowAllDeptSubjects] = useState(false);

  const activeFacultyName = state.currentUser?.name ?? 'Ms. Shwetali Tanaji Lohar';
  const activeFacultyDept =
    state.faculty.find((f) => f.name.trim().toLowerCase() === activeFacultyName.trim().toLowerCase())?.department ??
    'CSE';
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [editingSession, setEditingSession] = useState<AttendanceSession | null>(null);
  const [rosterQuery, setRosterQuery] = useState('');
  const [filterBySessionClass, setFilterBySessionClass] = useState(false);

  // QR auto-rotation timer
  const [paused, setPaused] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(state.liveQr.rotationIntervalSec || 120);
  const [customRefreshSec, setCustomRefreshSec] = useState(String(state.liveQr.rotationIntervalSec || 120));

  useEffect(() => {
    setSecondsLeft(state.liveQr.rotationIntervalSec);
    setCustomRefreshSec(String(state.liveQr.rotationIntervalSec));
  }, [state.liveQr.token, state.liveQr.rotationIntervalSec]);

  useEffect(() => {
    if (tab !== 'qr-attendance' || !state.liveQr.active || paused) return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [tab, state.liveQr.active, paused]);

  useEffect(() => {
    if (tab !== 'qr-attendance' || !state.liveQr.active || paused) return;
    if (secondsLeft === 0) {
      rotateLiveQrToken();
      setSecondsLeft(state.liveQr.rotationIntervalSec);
    }
  }, [tab, state.liveQr.active, state.liveQr.rotationIntervalSec, paused, secondsLeft, rotateLiveQrToken]);

  // Create session form
  const [form, setForm] = useState({
    subjectCode: 'CS304',
    classLabel: 'SY CSE • Div B',
    lectureLabel: 'Lecture #12',
    type: 'Lecture' as 'Lecture' | 'Lab',
    room: 'LH-206',
    date: '2026-12-28',
    startTime: '11:00',
    endTime: '12:00',
    timeLimitMins: 10,
    method: 'QR + Geo-Fence' as AttendanceMethod,
    geoFenceEnabled: true,
    qrEnabled: true,
    geoRadiusMeters: state.config.defaultGeoRadiusMeters,
    description: 'Memory management & paging overview.',
  });

  // Geo-fence room editor
  const [selectedRoomId, setSelectedRoomId] = useState(state.geoRooms[0]?.id ?? '');
  const activeRoom = state.geoRooms.find((r) => r.id === selectedRoomId) ?? state.geoRooms[0];
  const [geoAccuracy, setGeoAccuracy] = useState('High (±10m)');
  const [geoStartTime, setGeoStartTime] = useState('11:00');
  const [geoEndTime, setGeoEndTime] = useState('11:10');
  const [geoTimeLimit, setGeoTimeLimit] = useState(10);

  // Manual attendance filters
  const [nameSearch, setNameSearch] = useState('');
  const [rollSearch, setRollSearch] = useState('');

  // History / Audit trail modification dialog
  const [auditModal, setAuditModal] = useState<{
    sessionId: string;
    rollNo: string;
    studentName: string;
    fromStatus: StudentMarkStatus;
    toStatus: StudentMarkStatus;
  } | null>(null);
  const [auditReason, setAuditReason] = useState('');

  // Excel validation state
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [csvResult, setCsvResult] = useState<ParsedCsvResult>({
    valid: [],
    invalid: [],
    duplicates: [],
  });

  const activeSessionForQr = useMemo(
    () => state.sessions.find((s) => s.id === state.liveQr.sessionId) ?? state.sessions[0],
    [state.sessions, state.liveQr.sessionId],
  );

  // ---------------- QR ATTENDANCE ----------------
  if (tab === 'qr-attendance') {
    const active = state.liveQr;
    const totalStudents = activeSessionForQr?.totalCount ?? 60;
    const presentCount = Math.max(active.recentCheckIns.length, activeSessionForQr?.presentCount ?? 0);
    const pendingCount = Math.max(0, totalStudents - presentCount);
    const qrPayload = JSON.stringify({
      token: active.token,
      subject: active.subjectCode,
      room: active.room,
      geoRadius: active.geoRadiusMeters,
    });
    const intervalSec = Math.max(10, active.rotationIntervalSec || 120);
    const progressPct = Math.max(0, Math.min(100, (secondsLeft / intervalSec) * 100));
    const formatCountdown = (sec: number) => {
      if (sec >= 60) {
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      }
      return `${sec}s`;
    };
    const formatIntervalLabel = (sec: number) =>
      sec % 60 === 0 ? `${sec / 60} min` : sec > 60 ? `${Math.floor(sec / 60)}m ${sec % 60}s` : `${sec}s`;
    const refreshPresets = [
      { label: '30s', seconds: 30 },
      { label: '1 min', seconds: 60 },
      { label: '2 min', seconds: 120 },
      { label: '3 min', seconds: 180 },
      { label: '5 min', seconds: 300 },
    ];

    return (
      <div className="flex flex-col gap-6 max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">QR Code Attendance</h1>
            <p className="text-[14px] text-on-surface-muted">
              Students scan the dynamic encrypted QR code or enter the rotating token inside the classroom geo-fence.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {active.active ? (
              <>
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold hover:bg-surface-subtle"
                >
                  {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  {paused ? 'Resume' : 'Pause'}
                </button>
                <button
                  type="button"
                  onClick={rotateLiveQrToken}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold hover:bg-surface-subtle"
                >
                  <RefreshCw className="w-4 h-4" /> Refresh QR
                </button>
                <button
                  type="button"
                  onClick={stopLiveQrSession}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-danger text-white text-[13px] font-semibold hover:opacity-90"
                >
                  <Square className="w-4 h-4" /> Close Session
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => startLiveQrSession(selectedSessionId || 'ses-cs304-11')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
              >
                <Play className="w-4 h-4" /> Start Live QR Session
              </button>
            )}
          </div>
        </div>

        {/* 3 Live Counter Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-surface border border-border rounded-md p-4 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[12px] font-semibold text-on-surface-muted">Total Students</p>
              <p className="font-headline text-[26px] font-bold text-on-surface tabular-nums mt-0.5">{totalStudents}</p>
            </div>
            <div className="w-10 h-10 rounded bg-primary-container text-primary flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-surface border border-border rounded-md p-4 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[12px] font-semibold text-on-surface-muted">Present</p>
              <p className="font-headline text-[26px] font-bold text-success tabular-nums mt-0.5">{presentCount}</p>
            </div>
            <div className="w-10 h-10 rounded bg-success-container text-on-success-container flex items-center justify-center">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-surface border border-border rounded-md p-4 shadow-sm flex items-center justify-between">
            <div>
              <p className="text-[12px] font-semibold text-on-surface-muted">Pending</p>
              <p className="font-headline text-[26px] font-bold text-warning tabular-nums mt-0.5">{pendingCount}</p>
            </div>
            <div className="w-10 h-10 rounded bg-warning-container text-on-warning-container flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Dynamic QR Panel */}
          <div className="lg:col-span-6 bg-surface border border-border rounded-lg p-6 shadow-sm flex flex-col items-center text-center gap-4">
            <div className="w-full flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-on-surface">
                <ShieldCheck className="w-4 h-4 text-secondary" />
                Dynamic Encrypted Token
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container font-mono text-[12px] font-semibold tabular-nums">
                {active.active ? (paused ? 'Paused' : `Refreshes in ${formatCountdown(secondsLeft)}`) : 'Session Ended'}
              </span>
            </div>

            <div className="p-5 bg-white border-2 border-border rounded-xl shadow-sm">
              {active.active ? (
                <QRCodeSVG value={qrPayload} size={220} level="M" fgColor="#172554" />
              ) : (
                <div className="w-[220px] h-[220px] flex flex-col items-center justify-center text-on-surface-muted bg-surface-subtle rounded-lg gap-2">
                  <p className="text-[14px] font-semibold">QR Session Inactive</p>
                  <p className="text-[12px] px-4">Click &ldquo;Start Live QR Session&rdquo; to generate a rotating code.</p>
                </div>
              )}
            </div>

            <div className="w-full max-w-xs flex flex-col gap-2">
              <div className="px-4 py-2.5 rounded bg-primary-container border border-secondary/20 font-mono text-[18px] font-semibold tracking-wider text-primary select-all">
                {active.active ? active.token : 'SESSION-ENDED'}
              </div>
              <div className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden">
                <div
                  className="h-full bg-secondary transition-all duration-700 ease-linear"
                  style={{ width: active.active ? `${progressPct}%` : '0%' }}
                />
              </div>
            </div>

            {/* Faculty-configurable QR Refresh Time */}
            <div className="w-full pt-4 border-t border-border flex flex-col gap-2.5 text-left">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-on-surface">
                  <Clock className="w-3.5 h-3.5 text-secondary" />
                  QR Refresh Time
                </span>
                <span className="text-[11px] font-mono text-on-surface-muted">
                  Current: <strong className="text-on-surface">{formatIntervalLabel(intervalSec)}</strong> ({intervalSec}s)
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {refreshPresets.map((preset) => {
                  const selected = intervalSec === preset.seconds;
                  return (
                    <button
                      key={preset.seconds}
                      type="button"
                      onClick={() => updateLiveQrInterval(preset.seconds)}
                      className={`px-2.5 py-1 rounded text-[12px] font-semibold border transition-colors ${
                        selected
                          ? 'bg-secondary text-on-secondary border-secondary'
                          : 'bg-surface border-border-strong text-on-surface hover:bg-surface-subtle'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
                <form
                  className="flex items-center gap-1 ml-auto"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const parsed = Number(customRefreshSec);
                    if (Number.isFinite(parsed) && parsed >= 10 && parsed <= 600) {
                      updateLiveQrInterval(parsed);
                    } else {
                      pushToast('Enter a refresh time between 10 and 600 seconds.', 'warning');
                    }
                  }}
                >
                  <input
                    type="number"
                    min={10}
                    max={600}
                    value={customRefreshSec}
                    onChange={(e) => setCustomRefreshSec(e.target.value)}
                    aria-label="Custom QR refresh seconds"
                    className="w-16 px-2 py-1 rounded border border-border-strong bg-surface font-mono text-[12px] text-on-surface"
                  />
                  <span className="text-[11px] text-on-surface-muted">sec</span>
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded bg-primary text-on-primary text-[11px] font-semibold hover:bg-primary-hover"
                  >
                    Set
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Right Column: Session Details + Recent Scans */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <section className="bg-surface border border-border rounded-md p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">Session Details</h2>
                <StatusBadge tone={active.active ? 'success' : 'neutral'} icon={active.active ? 'check' : 'none'}>
                  {active.active ? 'Live' : 'Stopped'}
                </StatusBadge>
              </div>
              <div className="divide-y divide-border text-[13px]">
                <div className="py-2 flex justify-between"><span className="text-on-surface-muted">Subject</span><span className="font-semibold text-on-surface">{active.subjectCode} • {active.subjectName}</span></div>
                <div className="py-2 flex justify-between"><span className="text-on-surface-muted">Class &amp; Lecture</span><span className="font-semibold text-on-surface">{active.classLabel} • {active.lectureLabel}</span></div>
                <div className="py-2 flex justify-between"><span className="text-on-surface-muted">Room</span><span className="font-mono font-semibold text-on-surface">{active.room}</span></div>
                <div className="py-2 flex justify-between"><span className="text-on-surface-muted">Geo-Fence</span><span className="font-semibold text-secondary">{active.geoFenceEnabled ? `${active.geoRadiusMeters}m active` : 'Disabled'}</span></div>
              </div>
            </section>

            <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
              <header className="px-5 py-3.5 border-b border-border flex items-center justify-between">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">Recent Student Scans</h2>
                <StatusBadge tone="primary">{active.recentCheckIns.length} live</StatusBadge>
              </header>
              <div className="divide-y divide-border max-h-[260px] overflow-y-auto">
                {active.recentCheckIns.map((c, idx) => (
                  <div key={`${c.rollNo}-${idx}`} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[13px] font-semibold text-on-surface">{c.name}</p>
                      <p className="text-[12px] font-mono text-on-surface-muted">
                        {c.rollNo} • {c.time} • {c.distanceMeters}m from {active.room}
                      </p>
                    </div>
                    <StatusBadge tone="success" icon="check">Present</StatusBadge>
                  </div>
                ))}
                {active.recentCheckIns.length === 0 && (
                  <div className="px-5 py-8 text-center text-[13px] text-on-surface-muted">
                    Waiting for students to verify using the active token.
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- GEO-FENCING SETTINGS ----------------
  if (tab === 'geofence') {
    if (!activeRoom) return null;
    return (
      <div className="flex flex-col gap-5 max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">Geo-Fencing Configuration</h1>
            <p className="text-[14px] text-on-surface-muted">
              Define classroom GPS boundaries, accuracy thresholds, and active check-in windows
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {state.geoRooms.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedRoomId(r.id)}
                className={`px-3 py-1.5 rounded text-[12px] font-semibold border transition-colors ${
                  r.id === activeRoom.id
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface text-on-surface border-border-strong hover:bg-surface-subtle'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Campus Map Preview */}
          <section className="lg:col-span-7 bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-5 h-5 text-secondary" />
                <div>
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">{activeRoom.name}</h2>
                  <p className="text-[12px] text-on-surface-muted">{activeRoom.building}</p>
                </div>
              </div>
              <StatusBadge tone={activeRoom.enabled ? 'success' : 'neutral'}>
                {activeRoom.enabled ? 'Boundary Active' : 'Disabled'}
              </StatusBadge>
            </div>

            <div className="relative h-80 rounded-md bg-background border border-border overflow-hidden">
              <svg viewBox="0 0 560 320" className="w-full h-full">
                <defs>
                  <pattern id="campus-grid" width="28" height="28" patternUnits="userSpaceOnUse">
                    <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#E2E8F0" strokeWidth="1" />
                  </pattern>
                </defs>
                <rect width="560" height="320" fill="url(#campus-grid)" />
                {/* Campus Block Footprints */}
                <rect x="60" y="60" width="120" height="70" rx="6" fill="#E2E8F0" />
                <text x="120" y="100" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="600">Block A</text>
                <rect x="215" y="110" width="130" height="100" rx="8" fill="#DBEAFE" stroke="#93C5FD" strokeWidth="1.5" />
                <text x="280" y="132" textAnchor="middle" fill="#1E3A8A" fontSize="11" fontWeight="700">{activeRoom.name}</text>
                <rect x="380" y="185" width="120" height="75" rx="6" fill="#E2E8F0" />
                <text x="440" y="227" textAnchor="middle" fill="#475569" fontSize="11" fontWeight="600">Computing Wing</text>

                {/* Active Geo-fence Radius */}
                <circle
                  cx="280"
                  cy="160"
                  r={Math.max(38, Math.min(130, activeRoom.radiusMeters * 1.4))}
                  fill={activeRoom.enabled ? '#2563EB' : '#94A3B8'}
                  fillOpacity="0.14"
                  stroke={activeRoom.enabled ? '#2563EB' : '#94A3B8'}
                  strokeWidth="2.5"
                  strokeDasharray="7 5"
                />
                <circle cx="280" cy="160" r="8" fill={activeRoom.enabled ? '#172554' : '#64748B'} stroke="#FFFFFF" strokeWidth="2.5" />
              </svg>

              <div className="absolute top-3 left-3 bg-surface/95 border border-border rounded px-2.5 py-1 text-[11px] font-mono text-on-surface shadow-sm">
                Radius: <strong>{activeRoom.radiusMeters}m</strong>
              </div>
              <div className="absolute bottom-3 right-3 bg-surface/95 border border-border rounded px-2.5 py-1 text-[11px] font-mono text-on-surface-muted shadow-sm">
                {activeRoom.lat.toFixed(4)}° N, {activeRoom.lng.toFixed(4)}° E
              </div>
            </div>
          </section>

          {/* Location & Boundary Rules Form */}
          <section className="lg:col-span-5 bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">Location &amp; Boundary Rules</h2>
              <label className="inline-flex items-center gap-2 text-[12px] font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeRoom.enabled}
                  onChange={(e) => updateGeoRoom(activeRoom.id, { enabled: e.target.checked })}
                  className="w-4 h-4 accent-secondary rounded"
                />
                <span>Enabled</span>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-on-surface-muted">Latitude</span>
                <input
                  type="number"
                  step="0.0001"
                  value={activeRoom.lat}
                  onChange={(e) => updateGeoRoom(activeRoom.id, { lat: Number(e.target.value) })}
                  className="px-3 py-2 rounded border border-border-strong font-mono text-[13px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-on-surface-muted">Longitude</span>
                <input
                  type="number"
                  step="0.0001"
                  value={activeRoom.lng}
                  onChange={(e) => updateGeoRoom(activeRoom.id, { lng: Number(e.target.value) })}
                  className="px-3 py-2 rounded border border-border-strong font-mono text-[13px]"
                />
              </label>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex justify-between text-[12px]">
                <span className="font-semibold text-on-surface">Allowed Perimeter Radius</span>
                <span className="font-mono font-semibold text-secondary tabular-nums">{activeRoom.radiusMeters} meters</span>
              </div>
              <input
                type="range"
                min={15}
                max={120}
                step={5}
                value={activeRoom.radiusMeters}
                onChange={(e) => updateGeoRoom(activeRoom.id, { radiusMeters: Number(e.target.value) })}
                className="w-full accent-secondary"
              />
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-on-surface-muted">Required GPS Accuracy</span>
              <select
                value={geoAccuracy}
                onChange={(e) => setGeoAccuracy(e.target.value)}
                className="px-3 py-2 rounded border border-border-strong bg-surface text-[13px]"
              >
                <option>High (±10m)</option>
                <option>Balanced (±25m)</option>
                <option>Relaxed (±50m)</option>
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-on-surface-muted">Start Time</span>
                <input type="time" value={geoStartTime} onChange={(e) => setGeoStartTime(e.target.value)} className="px-3 py-2 rounded border border-border-strong font-mono text-[13px]" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-on-surface-muted">End Time</span>
                <input type="time" value={geoEndTime} onChange={(e) => setGeoEndTime(e.target.value)} className="px-3 py-2 rounded border border-border-strong font-mono text-[13px]" />
              </label>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-on-surface-muted">Check-in Time Limit (Minutes)</span>
              <input
                type="number"
                min={2}
                max={60}
                value={geoTimeLimit}
                onChange={(e) => setGeoTimeLimit(Number(e.target.value))}
                className="px-3 py-2 rounded border border-border-strong font-mono text-[13px]"
              />
            </label>

            <button
              type="button"
              onClick={() => pushToast(`Saved geo-fence rules for ${activeRoom.name} (${activeRoom.radiusMeters}m, ${geoAccuracy}).`, 'success')}
              className="w-full py-2.5 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover inline-flex items-center justify-center gap-2"
            >
              <LocateFixed className="w-4 h-4" />
              <span>Save Configuration</span>
            </button>
          </section>
        </div>
      </div>
    );
  }

  // ---------------- CREATE SESSION (2-COLUMN + SUMMARY) ----------------
  if (tab === 'create-session') {
    const selectedSubject = state.subjects.find((s) => s.code === form.subjectCode);
    const submitSession = (asDraft: boolean) => {
      const created = createSession({
        subjectCode: form.subjectCode,
        classLabel: form.classLabel,
        lectureLabel: form.lectureLabel,
        type: form.type,
        room: form.room,
        method: form.method,
        geoFenceEnabled: form.geoFenceEnabled,
        geoRadiusMeters: form.geoRadiusMeters,
        timeSlot: form.startTime,
        endTime: form.endTime,
        timeLimitMins: form.timeLimitMins,
        description: form.description,
        asDraft,
      });
      onSelectSession(created.id);
      if (asDraft) {
        onNavigate('manual', created.id);
      } else if (form.method.includes('QR')) {
        onNavigate('qr-attendance', created.id);
      } else {
        onNavigate('manual', created.id);
      }
    };

    return (
      <div className="flex flex-col gap-5 max-w-6xl mx-auto">
        <div>
          <h1 className="font-headline text-[24px] font-bold text-on-surface">Create Attendance Session</h1>
          <p className="text-[14px] text-on-surface-muted">
            Configure academic details, schedule, verification method, and launch live check-ins
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            className="lg:col-span-8 bg-surface border border-border rounded-md p-6 shadow-sm flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault();
              submitSession(false);
            }}
          >
            <div>
              <h2 className="font-title text-[15px] font-semibold text-on-surface mb-3">Academic &amp; Class Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-on-surface-muted">Subject</span>
                  <select
                    value={form.subjectCode}
                    onChange={(e) => setForm({ ...form, subjectCode: e.target.value })}
                    className="px-3 py-2 rounded border border-border-strong bg-surface text-[14px]"
                  >
                    {state.subjects.filter((s) => s.department === 'CSE').map((s) => (
                      <option key={s.id} value={s.code}>
                        {s.code} • {s.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-on-surface-muted">Class / Division</span>
                  <select
                    value={form.classLabel}
                    onChange={(e) => setForm({ ...form, classLabel: e.target.value })}
                    className="px-3 py-2 rounded border border-border-strong bg-surface text-[14px]"
                  >
                    {state.classes.map((c) => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-on-surface-muted">Session Label</span>
                  <input
                    required
                    value={form.lectureLabel}
                    onChange={(e) => setForm({ ...form, lectureLabel: e.target.value })}
                    className="px-3 py-2 rounded border border-border-strong text-[14px]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-on-surface-muted">Session Type</span>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as 'Lecture' | 'Lab' })}
                    className="px-3 py-2 rounded border border-border-strong bg-surface text-[14px]"
                  >
                    <option value="Lecture">Lecture</option>
                    <option value="Lab">Lab</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-border">
              <h2 className="font-title text-[15px] font-semibold text-on-surface mb-3">Schedule &amp; Location</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-on-surface-muted">Date</span>
                  <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className="px-3 py-2 rounded border border-border-strong font-mono text-[13px]" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-on-surface-muted">Start Time</span>
                  <input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} className="px-3 py-2 rounded border border-border-strong font-mono text-[13px]" />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-on-surface-muted">Room / Lab</span>
                  <select
                    value={form.room}
                    onChange={(e) => setForm({ ...form, room: e.target.value })}
                    className="px-3 py-2 rounded border border-border-strong bg-surface text-[14px]"
                  >
                    {state.geoRooms.map((r) => (
                      <option key={r.id} value={r.name}>{r.name}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <div className="pt-4 border-t border-border">
              <h2 className="font-title text-[15px] font-semibold text-on-surface mb-3">Verification Method</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(['QR + Geo-Fence', 'QR Code', 'Manual', 'Excel Import'] as AttendanceMethod[]).map((method) => (
                  <label
                    key={method}
                    className={`flex items-center gap-2.5 p-3 rounded border cursor-pointer transition-colors ${
                      form.method === method
                        ? 'border-secondary bg-secondary-container/40 text-on-surface'
                        : 'border-border bg-background text-on-surface-muted hover:border-border-strong'
                    }`}
                  >
                    <input
                      type="radio"
                      name="method"
                      checked={form.method === method}
                      onChange={() => setForm({ ...form, method })}
                      className="accent-secondary"
                    />
                    <span className="text-[13px] font-semibold">{method}</span>
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap gap-4 pt-3">
                <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.geoFenceEnabled}
                    onChange={(e) => setForm({ ...form, geoFenceEnabled: e.target.checked })}
                    className="w-4 h-4 accent-secondary rounded"
                  />
                  <span>Enable Geo-Fence ({form.geoRadiusMeters}m radius)</span>
                </label>
                <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.qrEnabled}
                    onChange={(e) => setForm({ ...form, qrEnabled: e.target.checked })}
                    className="w-4 h-4 accent-secondary rounded"
                  />
                  <span>
                    Dynamic QR Rotation (
                    {(state.liveQr.rotationIntervalSec || state.config.qrRotationSec) % 60 === 0
                      ? `${(state.liveQr.rotationIntervalSec || state.config.qrRotationSec) / 60} min`
                      : `${state.liveQr.rotationIntervalSec || state.config.qrRotationSec}s`}
                    )
                  </span>
                </label>
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-on-surface-muted">Topic / Session Notes</span>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="px-3 py-2 rounded border border-border-strong text-[13px]"
              />
            </label>

            <div className="pt-3 border-t border-border flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => submitSession(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-secondary text-secondary text-[13px] font-semibold hover:bg-secondary-container/30"
              >
                <Save className="w-4 h-4" /> Save Draft
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
              >
                Create Session
              </button>
            </div>
          </form>

          {/* Live Session Summary Sidebar */}
          <aside className="lg:col-span-4 bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col gap-4 sticky top-20">
            <h2 className="font-title text-[16px] font-semibold text-on-surface border-b border-border pb-3">
              Session Summary
            </h2>
            <div className="divide-y divide-border text-[13px]">
              <div className="py-2 flex justify-between"><span className="text-on-surface-muted">Subject</span><span className="font-semibold text-on-surface text-right">{form.subjectCode}</span></div>
              <div className="py-2 flex justify-between"><span className="text-on-surface-muted">Title</span><span className="text-on-surface text-right truncate max-w-[160px]">{selectedSubject?.name ?? form.subjectCode}</span></div>
              <div className="py-2 flex justify-between"><span className="text-on-surface-muted">Class</span><span className="font-semibold text-on-surface">{form.classLabel}</span></div>
              <div className="py-2 flex justify-between"><span className="text-on-surface-muted">Room</span><span className="font-mono font-semibold text-on-surface">{form.room}</span></div>
              <div className="py-2 flex justify-between"><span className="text-on-surface-muted">Schedule</span><span className="font-mono text-on-surface">{form.date} • {form.startTime}</span></div>
              <div className="py-2 flex justify-between"><span className="text-on-surface-muted">Method</span><span className="font-semibold text-secondary">{form.method}</span></div>
              <div className="py-2 flex justify-between"><span className="text-on-surface-muted">Geo-Fence</span><span className="font-semibold">{form.geoFenceEnabled ? `${form.geoRadiusMeters}m` : 'Off'}</span></div>
            </div>
            <button
              type="button"
              onClick={() => submitSession(false)}
              className="w-full py-2.5 rounded bg-primary text-on-primary text-[13px] font-semibold hover:bg-primary-hover transition-colors"
            >
              Launch Live Session
            </button>
          </aside>
        </div>
      </div>
    );
  }

  // ---------------- MANUAL ATTENDANCE ----------------
  if (tab === 'manual' || tab === 'lecture-attendance' || tab === 'lab-attendance') {
    const filteredSessions = state.sessions.filter((s) => {
      if (tab === 'lecture-attendance') return s.type === 'Lecture';
      if (tab === 'lab-attendance') return s.type === 'Lab';
      return true;
    });
    const session = filteredSessions.find((s) => s.id === selectedSessionId) ?? filteredSessions[0];
    const roster = state.students.filter((st) => {
      const mName = !nameSearch.trim() || st.name.toLowerCase().includes(nameSearch.toLowerCase());
      const mRoll = !rollSearch.trim() || st.rollNo.toLowerCase().includes(rollSearch.toLowerCase());
      if (!filterBySessionClass || !session) return mName && mRoll;
      const tokens = session.classLabel.toLowerCase();
      const mClass = tokens.includes(st.classLabel.toLowerCase()) || tokens.includes(st.division.toLowerCase());
      return mName && mRoll && mClass;
    });

    const totalCount = roster.length;
    const presentCount = session ? roster.filter((st) => (session.marks[st.rollNo] ?? 'Present') !== 'Absent').length : 0;
    const absentCount = totalCount - presentCount;
    const pct = totalCount > 0 ? ((presentCount / totalCount) * 100).toFixed(1) : '0.0';

    const markAll = (status: StudentMarkStatus) => {
      if (!session) return;
      roster.forEach((st) => updateSessionMark(session.id, st.rollNo, status));
      pushToast(`Marked ${roster.length} visible students as ${status}.`, 'info');
    };

    const exportSessionExcel = () => {
      if (!session) return;
      downloadExcelXlsx(
        `amg-${session.subjectCode}-${session.lectureLabel}`,
        `${session.subjectCode} Sheet`,
        `${session.subjectCode} • ${session.subjectName} (${session.lectureLabel})`,
        ['Roll No', 'Enrollment No', 'Student Name', 'Class', 'Division', 'Mark'],
        roster.map((st) => [
          st.rollNo,
          st.enrollmentNo ?? '—',
          st.name,
          st.classLabel,
          st.division,
          session.marks[st.rollNo] ?? 'Present',
        ]),
        [
          `Class: ${session.classLabel}`,
          `Date: ${session.date} (${session.timeSlot})`,
          `Room: ${session.room}`,
          `Attendance: ${presentCount}/${totalCount} (${pct}%)`,
        ],
      );
      pushToast(`Exported ${session.subjectCode} roll-call as Excel (.xlsx).`, 'success');
    };

    const exportSessionPdf = () => {
      if (!session) return;
      downloadPdfReport(
        `amg-${session.subjectCode}-${session.lectureLabel}`,
        `${session.subjectCode} — ${session.subjectName} (${session.lectureLabel})`,
        ['Roll No', 'Student Name', 'Class', 'Division', 'Attendance Mark'],
        roster.map((st) => [
          st.rollNo,
          st.name,
          st.classLabel,
          st.division,
          session.marks[st.rollNo] ?? 'Present',
        ]),
        [`Date: ${session.date} • ${session.timeSlot}`, `Room: ${session.room}`, `Method: ${session.method}`],
        [
          { label: 'Total', value: String(totalCount) },
          { label: 'Present', value: String(presentCount) },
          { label: 'Absent', value: String(absentCount) },
          { label: 'Percentage', value: `${pct}%` },
        ],
      );
      pushToast(`Exported ${session.subjectCode} roll-call as PDF.`, 'success');
    };

    return (
      <div className="flex flex-col gap-5 max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">
              {tab === 'lecture-attendance'
                ? 'Lecture-wise Attendance'
                : tab === 'lab-attendance'
                  ? 'Lab-wise Attendance'
                  : 'Manual Attendance'}
            </h1>
            <p className="text-[14px] text-on-surface-muted">
              Mark roll-wise Present, Absent, or Late, edit/delete sessions, or export sheets in Excel &amp; PDF
            </p>
          </div>
          {session && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={exportSessionExcel}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
              >
                <FileSpreadsheet className="w-4 h-4 text-success" /> Excel
              </button>
              <button
                type="button"
                onClick={exportSessionPdf}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
              >
                <FileText className="w-4 h-4 text-danger" /> PDF
              </button>
              <button
                type="button"
                onClick={() => pushToast('Draft attendance saved.', 'info')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
              >
                <Save className="w-4 h-4" /> Save
              </button>
              <button
                type="button"
                onClick={() => finalizeSession(session.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
              >
                <CheckCircle2 className="w-4 h-4" /> Submit Attendance
              </button>
            </div>
          )}
        </div>

        {/* 4-Card Summary Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
            <p className="text-[12px] font-semibold text-on-surface-muted">Total Students</p>
            <p className="font-headline text-[24px] font-bold tabular-nums mt-0.5">{totalCount}</p>
          </div>
          <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
            <p className="text-[12px] font-semibold text-on-surface-muted">Present Count</p>
            <p className="font-headline text-[24px] font-bold text-success tabular-nums mt-0.5">{presentCount}</p>
          </div>
          <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
            <p className="text-[12px] font-semibold text-on-surface-muted">Absent Count</p>
            <p className="font-headline text-[24px] font-bold text-danger tabular-nums mt-0.5">{absentCount}</p>
          </div>
          <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
            <p className="text-[12px] font-semibold text-on-surface-muted">Attendance %</p>
            <p className="font-headline text-[24px] font-bold text-secondary tabular-nums mt-0.5">{pct}%</p>
          </div>
        </section>

        {/* Controls & Filters */}
        <div className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={session?.id ?? ''}
              onChange={(e) => onSelectSession(e.target.value)}
              className="px-3 py-2 rounded border border-border-strong text-[13px] font-semibold min-w-[230px]"
            >
              {filteredSessions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.subjectCode} • {s.lectureLabel} ({s.classLabel}) — {s.status}
                </option>
              ))}
            </select>
            {session && (
              <>
                <button
                  type="button"
                  onClick={() => setEditingSession(session)}
                  title="Edit session details"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded border border-border-strong bg-surface text-[12px] font-semibold text-on-surface hover:text-secondary hover:bg-surface-subtle"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => deleteSession(session.id)}
                  title="Delete session"
                  className="p-2 rounded border border-border text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </>
            )}
            <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-on-surface-muted cursor-pointer ml-1">
              <input
                type="checkbox"
                checked={filterBySessionClass}
                onChange={(e) => setFilterBySessionClass(e.target.checked)}
                className="accent-secondary w-3.5 h-3.5"
              />
              <span>Match class only</span>
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-on-surface-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={nameSearch}
                onChange={(e) => setNameSearch(e.target.value)}
                placeholder="Filter student name..."
                className="pl-8 pr-2.5 py-1.5 rounded border border-border bg-background text-[13px] w-40"
              />
            </div>
            <input
              type="search"
              value={rollSearch}
              onChange={(e) => setRollSearch(e.target.value)}
              placeholder="Roll No..."
              className="px-2.5 py-1.5 rounded border border-border bg-background font-mono text-[13px] w-28"
            />
            <button
              type="button"
              onClick={() => markAll('Present')}
              className="px-2.5 py-1.5 rounded border border-success/40 text-on-success-container bg-success-container/60 text-[12px] font-semibold"
            >
              All Present
            </button>
            <button
              type="button"
              onClick={() => markAll('Absent')}
              className="px-2.5 py-1.5 rounded border border-danger/30 text-on-danger-container bg-danger-container/60 text-[12px] font-semibold"
            >
              All Absent
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingStudent(null);
                setStudentModalOpen(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-secondary/40 text-secondary bg-secondary-container/40 text-[12px] font-semibold"
            >
              <Plus className="w-3.5 h-3.5" /> Student
            </button>
          </div>
        </div>

        {session && (
          <div className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-surface-subtle border-b border-border text-[12px] font-semibold text-on-surface-muted">
                    <th className="px-4 py-3">Roll No</th>
                    <th className="px-4 py-3">Enrollment No</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Class</th>
                    <th className="px-4 py-3 text-right">Attendance Mark</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {roster.map((st, i) => {
                    const status = session.marks[st.rollNo] ?? 'Present';
                    const initials = st.name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();
                    return (
                      <tr key={st.rollNo} className={status === 'Absent' ? 'bg-danger-container/25' : 'hover:bg-background'}>
                        <td className="px-4 py-3 font-mono text-[12px] font-semibold text-on-surface">{st.rollNo}</td>
                        <td className="px-4 py-3 font-mono text-[12px] text-on-surface-muted">
                          {st.enrollmentNo ?? `EN2024001${String(10 + i).padStart(2, '0')}`}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="w-7 h-7 rounded-full bg-primary-container text-primary flex items-center justify-center text-[11px] font-bold shrink-0">
                              {initials}
                            </span>
                            <span className="font-semibold text-on-surface">{st.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-on-surface-muted">{st.classLabel}</td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {(['Present', 'Absent', 'Late'] as StudentMarkStatus[]).map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => updateSessionMark(session.id, st.rollNo, m)}
                                className={`px-3 py-1 rounded text-[12px] font-semibold transition-colors ${
                                  status === m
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
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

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

        <StudentFormModal
          open={studentModalOpen}
          onClose={() => {
            setStudentModalOpen(false);
            setEditingStudent(null);
          }}
          initial={editingStudent}
          departments={state.departments}
          defaultDepartment={session?.department ?? 'CSE'}
          onSave={(payload) => {
            if (editingStudent) updateStudent(editingStudent.id, payload);
            else addStudent(payload);
          }}
          onDelete={editingStudent ? () => deleteStudent(editingStudent.id) : undefined}
        />
      </div>
    );
  }

  // ---------------- HISTORY & AUDIT TRAIL / EDIT ATTENDANCE ----------------
  if (tab === 'history' || tab === 'edit-attendance') {
    const session = state.sessions.find((s) => s.id === selectedSessionId) ?? state.sessions[0];
    const sessionAudits = state.auditLogs.filter((a) => !session || a.sessionId === session.id);

    const openEditModal = (rollNo: string, studentName: string, fromStatus: StudentMarkStatus, toStatus: StudentMarkStatus) => {
      if (!session || fromStatus === toStatus) return;
      setAuditReason('');
      setAuditModal({ sessionId: session.id, rollNo, studentName, fromStatus, toStatus });
    };

    const confirmAuditSave = (e: React.FormEvent) => {
      e.preventDefault();
      if (!auditModal || !auditReason.trim()) return;
      recordAuditModification({
        sessionId: auditModal.sessionId,
        rollNo: auditModal.rollNo,
        studentName: auditModal.studentName,
        toStatus: auditModal.toStatus,
        reason: auditReason,
      });
      setAuditModal(null);
    };

    return (
      <div className="flex flex-col gap-6 max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">
              Attendance History &amp; Audit Trail
            </h1>
            <p className="text-[14px] text-on-surface-muted">
              Every post-submission attendance edit requires a mandatory reason and is logged permanently
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadExcelXlsx(
                  'amg-attendance-audit-trail',
                  'Audit Trail',
                  'Attendance Modification Audit Trail',
                  ['Timestamp', 'Subject', 'Roll No', 'Student', 'From', 'To', 'Modified By', 'Reason'],
                  state.auditLogs.map((a) => [a.timestamp, a.subjectCode, a.rollNo, a.studentName, a.fromStatus, a.toStatus, a.modifiedBy, a.reason]),
                );
                pushToast('Exported audit trail as Excel (.xlsx).', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-border-strong bg-surface text-on-surface text-[13px] font-semibold hover:bg-surface-subtle"
            >
              <FileSpreadsheet className="w-4 h-4 text-success" /> Export Excel
            </button>
            <button
              type="button"
              onClick={() => {
                downloadPdfReport(
                  'amg-attendance-audit-trail',
                  'Attendance Modification Audit Trail',
                  ['Timestamp', 'Subject', 'Roll No', 'Student', 'From', 'To', 'Modified By', 'Reason'],
                  state.auditLogs.map((a) => [a.timestamp, a.subjectCode, a.rollNo, a.studentName, a.fromStatus, a.toStatus, a.modifiedBy, a.reason]),
                );
                pushToast('Exported audit trail as PDF.', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
            >
              <FileText className="w-4 h-4" /> Export PDF
            </button>
          </div>
        </div>

        {/* Session Selector */}
        <section className="bg-surface border border-border rounded-md p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-on-surface">
            <Edit3 className="w-4 h-4 text-secondary" />
            <span>Load Session for Modification:</span>
          </div>
          <select
            value={session?.id ?? ''}
            onChange={(e) => onSelectSession(e.target.value)}
            className="px-3 py-2 rounded border border-border-strong text-[13px] font-semibold min-w-[260px]"
          >
            {state.sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.date} • {s.subjectCode} ({s.lectureLabel}) — {s.classLabel}
              </option>
            ))}
          </select>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Editable Roster */}
          <section className="lg:col-span-7 bg-surface border border-border rounded-md shadow-sm overflow-hidden">
            <header className="px-5 py-3.5 border-b border-border flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                {session ? `${session.subjectCode} • ${session.lectureLabel}` : 'Session Roster'}
              </h2>
              {session && (
                <span className="font-mono text-[12px] font-semibold text-secondary tabular-nums">
                  {session.presentCount} / {session.totalCount} Present
                </span>
              )}
            </header>
            <div className="divide-y divide-border">
              {state.students.map((st) => {
                const currentMark: StudentMarkStatus = session?.marks[st.rollNo] ?? 'Present';
                return (
                  <div key={st.rollNo} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-background">
                    <div>
                      <p className="text-[13px] font-semibold text-on-surface">{st.name}</p>
                      <p className="text-[12px] font-mono text-on-surface-muted">{st.rollNo} • {st.classLabel} • {st.division}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(['Present', 'Absent', 'Late'] as StudentMarkStatus[]).map((markOpt) => (
                        <button
                          key={markOpt}
                          type="button"
                          onClick={() => openEditModal(st.rollNo, st.name, currentMark, markOpt)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                            currentMark === markOpt
                              ? markOpt === 'Present'
                                ? 'bg-success text-white'
                                : markOpt === 'Absent'
                                  ? 'bg-danger text-white'
                                  : 'bg-warning text-on-warning'
                              : 'border border-border-strong bg-surface text-on-surface-muted hover:text-on-surface'
                          }`}
                        >
                          {markOpt}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Edit History / Audit Trail Panel */}
          <section className="lg:col-span-5 bg-surface border border-border rounded-md shadow-sm overflow-hidden">
            <header className="px-5 py-3.5 border-b border-border flex items-center gap-2">
              <History className="w-4 h-4 text-primary" />
              <h2 className="font-title text-[16px] font-semibold text-on-surface">Edit History / Audit Trail</h2>
            </header>
            <div className="divide-y divide-border max-h-[440px] overflow-y-auto">
              {(sessionAudits.length > 0 ? sessionAudits : state.auditLogs).map((entry) => (
                <article key={entry.id} className="p-4 flex flex-col gap-1.5 text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-semibold text-secondary">{entry.rollNo} • {entry.studentName}</span>
                    <span className="font-mono text-[11px] text-on-surface-muted">{entry.timestamp}</span>
                  </div>
                  <p className="text-on-surface">
                    Changed <strong className="text-danger">{entry.fromStatus}</strong> →{' '}
                    <strong className="text-success">{entry.toStatus}</strong> ({entry.subjectCode})
                  </p>
                  <p className="text-[12px] text-on-surface-muted">Reason: {entry.reason}</p>
                  <p className="text-[11px] text-on-surface-muted">Modified by {entry.modifiedBy}</p>
                </article>
              ))}
            </div>
          </section>
        </div>

        {/* Mandatory Reason Modal */}
        <Modal
          open={Boolean(auditModal)}
          onClose={() => setAuditModal(null)}
          title="Confirm Attendance Modification"
          subtitle="Provide a valid justification to record in the permanent audit trail."
        >
          {auditModal && (
            <form onSubmit={confirmAuditSave} className="flex flex-col gap-4">
              <div className="p-3 rounded bg-surface-subtle text-[13px]">
                <strong>{auditModal.studentName}</strong> ({auditModal.rollNo}):{' '}
                <span className="text-danger font-semibold">{auditModal.fromStatus}</span> →{' '}
                <span className="text-success font-semibold">{auditModal.toStatus}</span>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-on-surface">Reason for Modification (Required)</span>
                <textarea
                  required
                  rows={3}
                  value={auditReason}
                  onChange={(e) => setAuditReason(e.target.value)}
                  placeholder="e.g., Medical certificate approved, lab entry verified..."
                  className="px-3 py-2 rounded border border-border-strong text-[13px] focus:border-secondary focus:outline-none"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAuditModal(null)} className="px-4 py-2 rounded border border-border-strong text-[13px] font-semibold">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover">
                  Save &amp; Log Audit
                </button>
              </div>
            </form>
          )}
        </Modal>
      </div>
    );
  }

  // ---------------- EXCEL ATTENDANCE IMPORT WITH VALIDATION ----------------
  if (tab === 'excel-import' || tab === 'excel-template') {
    const processMatrix = (matrix: string[][], name: string) => {
      const seen = new Set<string>();
      const valid: ParsedCsvResult['valid'] = [];
      const invalid: ParsedCsvResult['invalid'] = [];
      const duplicates: ParsedCsvResult['duplicates'] = [];

      matrix.forEach((parts, index) => {
        const lineNum = index + 1;
        const first = (parts[0] ?? '').trim();
        if (!first || (index === 0 && first.toLowerCase().startsWith('roll'))) return;

        const rollNo = first.toUpperCase();
        const statusRaw = (parts[1] ?? 'Present').trim();
        const student = state.students.find((s) => s.rollNo.toUpperCase() === rollNo);

        if (!rollNo || !student) {
          invalid.push({ line: lineNum, rollNo: rollNo || '(empty)', reason: 'Unknown roll number not found in roster' });
          return;
        }
        if (seen.has(rollNo)) {
          duplicates.push({ line: lineNum, rollNo, reason: 'Duplicate entry in uploaded spreadsheet' });
          return;
        }
        seen.add(rollNo);
        const status: StudentMarkStatus = statusRaw.toLowerCase().startsWith('a')
          ? 'Absent'
          : statusRaw.toLowerCase().startsWith('l')
            ? 'Late'
            : 'Present';
        valid.push({ rollNo, name: student.name, status });
      });

      setCsvFileName(name);
      setCsvResult({ valid, invalid, duplicates });
      pushToast(`Validated ${name}: ${valid.length} valid, ${invalid.length} invalid, ${duplicates.length} duplicate.`, 'info');
    };

    const handleSpreadsheet = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const matrix = await parseSpreadsheetFile(file);
        processMatrix(matrix, file.name);
      } catch {
        pushToast('Unable to read spreadsheet. Upload a valid .xlsx, .xls, or .csv file.', 'danger');
      }
    };

    const loadSampleValidation = () => {
      const sample: string[][] = [
        ['RollNo', 'Status'],
        ['CSE2401', 'Present'],
        ['CSE2402', 'Present'],
        ['CSE2403', 'Absent'],
        ['CSE2402', 'Present'],
        ['CSE9999', 'Present'],
      ];
      processMatrix(sample, 'sample-cs304-attendance.xlsx');
    };

    return (
      <div className="flex flex-col gap-6 max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">
              {tab === 'excel-template' ? 'Download Excel Template' : 'Excel Attendance Import'}
            </h1>
            <p className="text-[14px] text-on-surface-muted">
              Upload real Excel (.xlsx / .xls) or CSV sheets with automatic roll number validation and duplicate detection
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadSampleValidation}
              className="px-3.5 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold hover:bg-surface-subtle"
            >
              Load Sample File
            </button>
            <button
              type="button"
              onClick={() => {
                downloadBlankAttendanceTemplateXlsx(
                  state.students.slice(0, 8).map((st) => [st.rollNo, 'Present']),
                );
                pushToast('Downloaded attendance template Excel (.xlsx).', 'success');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-secondary text-on-secondary text-[13px] font-semibold"
            >
              <Download className="w-4 h-4" /> Download Template (.xlsx)
            </button>
          </div>
        </div>

        {/* Upload Zone */}
        <label className="bg-surface border-2 border-dashed border-border-strong rounded-lg p-8 text-center cursor-pointer hover:border-secondary hover:bg-secondary-container/20 transition-colors flex flex-col items-center gap-2">
          <FileSpreadsheet className="w-10 h-10 text-secondary" />
          <p className="text-[15px] font-semibold text-on-surface">
            {csvFileName ? `Uploaded: ${csvFileName}` : 'Drag & drop Excel (.xlsx/.xls) or CSV file or click to browse'}
          </p>
          <p className="text-[12px] text-on-surface-muted">Expected columns: RollNo, Status (Present / Absent / Late)</p>
          <input type="file" accept=".xlsx,.xls,.csv,.txt" onChange={handleSpreadsheet} className="sr-only" />
        </label>

        {/* 3 Validation Summary Cards */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
            <p className="text-[12px] font-semibold text-on-surface-muted">Valid Records</p>
            <p className="font-headline text-[26px] font-bold text-success tabular-nums mt-0.5">{csvResult.valid.length}</p>
          </div>
          <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
            <p className="text-[12px] font-semibold text-on-surface-muted">Invalid Records</p>
            <p className="font-headline text-[26px] font-bold text-danger tabular-nums mt-0.5">{csvResult.invalid.length}</p>
          </div>
          <div className="bg-surface border border-border rounded-md p-4 shadow-sm">
            <p className="text-[12px] font-semibold text-on-surface-muted">Duplicate Records</p>
            <p className="font-headline text-[26px] font-bold text-warning tabular-nums mt-0.5">{csvResult.duplicates.length}</p>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Import Preview */}
          <section className="lg:col-span-7 bg-surface border border-border rounded-md shadow-sm overflow-hidden">
            <header className="px-5 py-3.5 border-b border-border flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">Import Preview (Valid Rows)</h2>
              {csvResult.valid.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    importAttendanceRows(
                      csvResult.valid.map((v) => ({ rollNo: v.rollNo, status: v.status })),
                      selectedSessionId || state.sessions[0].id,
                    );
                    setCsvResult({ valid: [], invalid: [], duplicates: [] });
                    setCsvFileName(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-secondary text-on-secondary text-[12px] font-semibold"
                >
                  <Upload className="w-3.5 h-3.5" /> Confirm &amp; Import
                </button>
              )}
            </header>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead>
                  <tr className="bg-surface-subtle border-b border-border text-[12px] font-semibold text-on-surface-muted">
                    <th className="px-4 py-2.5">Roll No</th>
                    <th className="px-4 py-2.5">Student Name</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {csvResult.valid.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-on-surface-muted">
                        Upload a CSV or click &ldquo;Load Sample File&rdquo; to preview rows.
                      </td>
                    </tr>
                  ) : (
                    csvResult.valid.map((row) => (
                      <tr key={row.rollNo}>
                        <td className="px-4 py-2.5 font-mono text-[12px] font-semibold">{row.rollNo}</td>
                        <td className="px-4 py-2.5">{row.name}</td>
                        <td className="px-4 py-2.5">
                          <StatusBadge tone={row.status === 'Present' ? 'success' : row.status === 'Late' ? 'warning' : 'danger'}>
                            {row.status}
                          </StatusBadge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Error & Duplicate Details */}
          <section className="lg:col-span-5 bg-surface border border-border rounded-md shadow-sm overflow-hidden">
            <header className="px-5 py-3.5 border-b border-border flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-warning" />
              <h2 className="font-title text-[16px] font-semibold text-on-surface">Error &amp; Duplicate Details</h2>
            </header>
            <div className="divide-y divide-border text-[13px]">
              {csvResult.invalid.length === 0 && csvResult.duplicates.length === 0 ? (
                <p className="px-5 py-8 text-center text-on-surface-muted">No validation errors detected.</p>
              ) : (
                <>
                  {csvResult.invalid.map((err, i) => (
                    <div key={`inv-${i}`} className="px-5 py-3 bg-danger-container/25">
                      <p className="font-mono text-[12px] font-semibold text-on-danger-container">
                        Row {err.line}: {err.rollNo} (Invalid)
                      </p>
                      <p className="text-[12px] text-on-surface-muted">{err.reason}</p>
                    </div>
                  ))}
                  {csvResult.duplicates.map((dup, i) => (
                    <div key={`dup-${i}`} className="px-5 py-3 bg-warning-container/25">
                      <p className="font-mono text-[12px] font-semibold text-on-warning-container">
                        Row {dup.line}: {dup.rollNo} (Duplicate)
                      </p>
                      <p className="text-[12px] text-on-surface-muted">{dup.reason}</p>
                    </div>
                  ))}
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (tab === 'reports') {
    return <ReportsAnalyticsView defaultDept="CSE" />;
  }

  if (tab === 'subjects') {
    const mine = state.subjects.filter((s) =>
      showAllDeptSubjects
        ? s.department === activeFacultyDept
        : s.facultyName.trim().toLowerCase() === activeFacultyName.trim().toLowerCase(),
    );
    const viewedStudentsInfo = viewingSubjectStudents
      ? resolveSubjectLabStudents(viewingSubjectStudents, state.students)
      : null;

    return (
      <div className="flex flex-col gap-5 max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">
              My Assigned Subjects ({activeFacultyName})
            </h1>
            <p className="text-[14px] text-on-surface-muted">
              Automatically connected with your faculty account — inspect mapped student details, edit corrections, or remap class/batch rosters.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAllDeptSubjects((v) => !v)}
              className="px-3.5 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold text-on-surface hover:bg-surface-subtle"
            >
              {showAllDeptSubjects ? 'Show My Assigned Only' : `Show All ${activeFacultyDept} Subjects`}
            </button>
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
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {mine.map((sub) => {
            const mappedInfo = resolveSubjectLabStudents(sub, state.students);
            return (
              <article key={sub.id} className="bg-surface border border-border rounded-md p-5 shadow-sm flex flex-col gap-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="font-mono text-[12px] font-semibold text-secondary">
                      {sub.code} &bull; {sub.semester}
                    </span>
                    <h2 className="font-headline text-[17px] font-semibold text-on-surface">{sub.name}</h2>
                    <p className="text-[13px] text-on-surface-muted">
                      {sub.credits} Credits &bull; {sub.department} &bull; {sub.facultyName}
                    </p>
                  </div>
                  <StatusBadge tone={sub.type === 'Lab' ? 'primary' : 'secondary'}>{sub.type}</StatusBadge>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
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
                    ({mappedInfo.students.length} students {mappedInfo.isExplicit ? 'mapped' : 'auto'})
                  </span>
                </div>
                <div className="pt-3 border-t border-border flex flex-wrap items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setViewingSubjectStudents(sub)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-primary/10 border border-primary/25 text-[12px] font-semibold text-primary hover:bg-primary hover:text-on-primary transition-colors"
                  >
                    <Users className="w-3.5 h-3.5" /> Students ({mappedInfo.students.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMappingSubject(sub)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-secondary/10 border border-secondary/30 text-[12px] font-semibold text-secondary hover:bg-secondary hover:text-on-secondary transition-colors mr-auto"
                  >
                    <Layers className="w-3.5 h-3.5" /> {sub.type === 'Lab' ? 'Map Batches' : 'Map Class'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSubject(sub);
                      setSubjectModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-border-strong text-[12px] font-semibold text-on-surface hover:text-secondary hover:bg-surface-subtle"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSubject(sub.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-border text-[12px] font-semibold text-on-surface-muted hover:text-danger hover:bg-danger-container/40"
                    aria-label={`Delete ${sub.code}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Full Student Details Modal for Assigned Subject */}
        <Modal
          open={Boolean(viewingSubjectStudents)}
          onClose={() => setViewingSubjectStudents(null)}
          maxWidth="max-w-6xl"
          title={
            viewingSubjectStudents
              ? `${viewingSubjectStudents.code} — ${viewingSubjectStudents.name} (Mapped Students)`
              : ''
          }
          subtitle={
            viewingSubjectStudents
              ? `Faculty: ${viewingSubjectStudents.facultyName} • ${viewingSubjectStudents.type} • ${viewingSubjectStudents.semester}`
              : ''
          }
        >
          {viewingSubjectStudents && viewedStudentsInfo && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] text-on-surface-muted">
                  Showing <strong className="text-on-surface">{viewedStudentsInfo.students.length}</strong> students with full contact, class, batch, and attendance details.
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      downloadExcelXlsx(
                        `amg-${viewingSubjectStudents.code.toLowerCase()}-students`,
                        viewingSubjectStudents.code,
                        `${viewingSubjectStudents.code} — ${viewingSubjectStudents.name} Student Roster`,
                        ['Roll No', 'Enrollment No', 'Student Name', 'Email', 'Phone', 'Year', 'Class', 'Division', 'Lab Batch', 'Attended', 'Total', 'Attendance %', 'Status'],
                        viewedStudentsInfo.students.map((s) => [
                          s.rollNo,
                          s.enrollmentNo ?? '-',
                          s.name,
                          s.email,
                          s.phone ?? '-',
                          s.yearLevel ?? '-',
                          s.classLabel,
                          s.division,
                          s.labBatch ?? '-',
                          s.attended,
                          s.total,
                          `${s.total > 0 ? ((s.attended / s.total) * 100).toFixed(1) : '0.0'}%`,
                          s.status,
                        ]),
                        [`Faculty: ${viewingSubjectStudents.facultyName}`, `Semester: ${viewingSubjectStudents.semester}`],
                      );
                      pushToast(`Exported ${viewingSubjectStudents.code} student details (.xlsx).`, 'success');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-success" /> Excel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      downloadPdfReport(
                        `amg-${viewingSubjectStudents.code.toLowerCase()}-students`,
                        `${viewingSubjectStudents.code} — ${viewingSubjectStudents.name} Roster`,
                        ['Roll No', 'Name', 'Year', 'Class / Div', 'Batch', 'Email', 'Att %', 'Status'],
                        viewedStudentsInfo.students.map((s) => [
                          s.rollNo,
                          s.name,
                          s.yearLevel ?? '-',
                          `${s.classLabel} • ${s.division}`,
                          s.labBatch ?? '-',
                          s.email,
                          `${s.total > 0 ? ((s.attended / s.total) * 100).toFixed(1) : '0.0'}%`,
                          s.status,
                        ]),
                        [`Faculty: ${viewingSubjectStudents.facultyName}`, `Type: ${viewingSubjectStudents.type}`],
                      );
                      pushToast(`Exported ${viewingSubjectStudents.code} student details (PDF).`, 'success');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
                  >
                    <FileText className="w-3.5 h-3.5 text-danger" /> PDF
                  </button>
                </div>
              </div>
              <div className="border border-border rounded-md overflow-hidden max-h-[420px] overflow-y-auto overflow-x-auto">
                <table className="w-full min-w-[820px] text-left border-collapse text-[12px]">
                  <thead className="bg-surface-subtle border-b border-border sticky top-0 text-on-surface-muted font-semibold">
                    <tr>
                      <th className="px-3 py-2">Roll / Enrollment</th>
                      <th className="px-3 py-2">Student Name &amp; Email</th>
                      <th className="px-3 py-2">Phone</th>
                      <th className="px-3 py-2">Year / Class / Div</th>
                      <th className="px-3 py-2">Batch</th>
                      <th className="px-3 py-2">Attendance</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {viewedStudentsInfo.students.map((s) => {
                      const pct = s.total > 0 ? (s.attended / s.total) * 100 : 100;
                      const eligible = pct >= state.config.minAttendancePct;
                      return (
                        <tr key={s.id} className="hover:bg-background">
                          <td className="px-3 py-2 whitespace-nowrap">
                            <p className="font-mono font-semibold">{s.rollNo}</p>
                            {s.enrollmentNo && (
                              <p className="text-[10px] font-mono text-on-surface-muted">{s.enrollmentNo}</p>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <p className="font-semibold text-on-surface">{s.name}</p>
                            <p className="text-[11px] font-mono text-on-surface-muted">{s.email}</p>
                          </td>
                          <td className="px-3 py-2 font-mono whitespace-nowrap">{s.phone ?? '—'}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {s.yearLevel ?? '—'} • {s.classLabel} • {s.division}
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            {s.labBatch ? <StatusBadge tone="primary">{s.labBatch}</StatusBadge> : '—'}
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
              </div>
            </div>
          )}
        </Modal>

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
          defaultDepartment={activeFacultyDept}
          defaultFacultyName={activeFacultyName}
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

  if (tab === 'classes') {
    const mine = state.classes.filter((c) => c.department === 'CSE');
    const activeClass = mine.find((c) => c.id === selectedClassId) ?? mine[0];

    const divisionStudents = activeClass
      ? state.students.filter((st) => {
          const sameDept = st.department === activeClass.department;
          const sameDiv = st.division.trim().toLowerCase() === activeClass.division.trim().toLowerCase();
          const nameTokens = activeClass.name.toLowerCase();
          const matchesLabel =
            nameTokens.includes(st.classLabel.toLowerCase()) ||
            st.classLabel.toLowerCase() === nameTokens.split('•')[0].trim();
          const mQ =
            !rosterQuery.trim() ||
            st.name.toLowerCase().includes(rosterQuery.toLowerCase()) ||
            st.rollNo.toLowerCase().includes(rosterQuery.toLowerCase());
          return sameDept && sameDiv && matchesLabel && mQ;
        })
      : [];

    const defaultClassLabel = activeClass ? activeClass.name.split('•')[0].trim() : 'SY CSE';

    return (
      <div className="flex flex-col gap-6 max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-headline text-[24px] font-bold text-on-surface">My Classes &amp; Division Rosters</h1>
            <p className="text-[14px] text-on-surface-muted">
              Select a class division to inspect, add, edit, or update students belonging to that class
            </p>
          </div>
          {activeClass && (
            <button
              type="button"
              onClick={() => onNavigate('manual')}
              className="px-4 py-2 rounded border border-border-strong bg-surface text-[13px] font-semibold hover:bg-surface-subtle"
            >
              Open Roll Call
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {mine.map((c) => {
            const isSelected = activeClass?.id === c.id;
            const liveCount = state.students.filter(
              (st) =>
                st.department === c.department &&
                st.division.trim().toLowerCase() === c.division.trim().toLowerCase() &&
                c.name.toLowerCase().includes(st.classLabel.toLowerCase()),
            ).length;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedClassId(c.id)}
                className={`text-left bg-surface border rounded-md p-5 shadow-sm flex flex-col gap-2 transition-colors ${
                  isSelected
                    ? 'border-secondary ring-1 ring-secondary/30 bg-secondary-container/20'
                    : 'border-border hover:border-border-strong'
                }`}
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <h2 className="font-headline text-[17px] font-semibold text-on-surface truncate">{c.name}</h2>
                  <Users className={`w-4 h-4 shrink-0 ${isSelected ? 'text-secondary' : 'text-on-surface-muted'}`} />
                </div>
                <p className="text-[13px] text-on-surface-muted">
                  Room {c.room} &bull; {c.semester} &bull; {liveCount} listed / {c.studentsCount} total
                </p>
                <p className="text-[12px] font-semibold text-secondary mt-1">
                  {isSelected ? 'Viewing student roster below' : 'View division students →'}
                </p>
              </button>
            );
          })}
        </div>

        {activeClass && (
          <section className="bg-surface border border-border rounded-md shadow-sm overflow-hidden">
            <header className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  Students in {activeClass.name}
                </h2>
                <p className="text-[12px] text-on-surface-muted">
                  Counselor: {activeClass.counselor} &bull; Room {activeClass.room}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-on-surface-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={rosterQuery}
                    onChange={(e) => setRosterQuery(e.target.value)}
                    placeholder="Search roll no or name..."
                    className="pl-8 pr-3 py-1.5 rounded border border-border bg-background text-[13px] w-48"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadExcelXlsx(
                      `amg-roster-${activeClass.name}`,
                      activeClass.division,
                      `Class Roster — ${activeClass.name}`,
                      ['Roll No', 'Enrollment No', 'Student Name', 'Email', 'Attended', 'Total', 'Attendance %', 'Status'],
                      divisionStudents.map((st) => {
                        const p = st.total > 0 ? ((st.attended / st.total) * 100).toFixed(1) : '100.0';
                        return [st.rollNo, st.enrollmentNo ?? '—', st.name, st.email, st.attended, st.total, `${p}%`, st.status];
                      }),
                      [`Counselor: ${activeClass.counselor}`, `Room: ${activeClass.room}`],
                    );
                    pushToast(`Exported ${activeClass.name} roster as Excel (.xlsx).`, 'success');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-success" /> Excel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadPdfReport(
                      `amg-roster-${activeClass.name}`,
                      `Class Roster — ${activeClass.name}`,
                      ['Roll No', 'Student Name', 'Email', 'Attended', 'Total', 'Attendance %', 'Status'],
                      divisionStudents.map((st) => {
                        const p = st.total > 0 ? ((st.attended / st.total) * 100).toFixed(1) : '100.0';
                        return [st.rollNo, st.name, st.email, st.attended, st.total, `${p}%`, st.status];
                      }),
                      [`Counselor: ${activeClass.counselor}`, `Room: ${activeClass.room}`],
                    );
                    pushToast(`Exported ${activeClass.name} roster as PDF.`, 'success');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border-strong bg-surface text-[12px] font-semibold hover:bg-surface-subtle"
                >
                  <FileText className="w-3.5 h-3.5 text-danger" /> PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingStudent(null);
                    setStudentModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-secondary text-on-secondary text-[13px] font-semibold hover:bg-secondary-hover"
                >
                  <Plus className="w-4 h-4" /> Add Student
                </button>
              </div>
            </header>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[13px]">
                <thead className="bg-surface-subtle border-b border-border text-[12px] font-semibold text-on-surface-muted">
                  <tr>
                    <th className="px-4 py-3">Roll No</th>
                    <th className="px-4 py-3">Student Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Attendance</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {divisionStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-on-surface-muted">
                        No students matched this division filter yet. Click &ldquo;Add Student&rdquo; to enroll one.
                      </td>
                    </tr>
                  ) : (
                    divisionStudents.map((st) => {
                      const pct = st.total > 0 ? (st.attended / st.total) * 100 : 100;
                      const eligible = pct >= state.config.minAttendancePct;
                      return (
                        <tr key={st.id} className="hover:bg-background">
                          <td className="px-4 py-3 font-mono text-[12px] font-semibold whitespace-nowrap">{st.rollNo}</td>
                          <td className="px-4 py-3 font-semibold text-on-surface">{st.name}</td>
                          <td className="px-4 py-3 font-mono text-[12px] text-on-surface-muted">{st.email}</td>
                          <td className="px-4 py-3 font-mono text-[12px] tabular-nums whitespace-nowrap">
                            {st.attended} / {st.total} ({pct.toFixed(1)}%)
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge tone={eligible ? 'success' : 'danger'}>
                              {eligible ? 'Eligible' : 'Defaulter'}
                            </StatusBadge>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStudent(st);
                                  setStudentModalOpen(true);
                                }}
                                aria-label={`Edit ${st.name}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-strong text-[12px] font-semibold text-on-surface hover:text-secondary hover:bg-surface-subtle"
                              >
                                <Pencil className="w-3 h-3" /> Edit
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
        )}

        <StudentFormModal
          open={studentModalOpen}
          onClose={() => {
            setStudentModalOpen(false);
            setEditingStudent(null);
          }}
          initial={editingStudent}
          departments={state.departments}
          defaultDepartment={activeClass?.department ?? 'CSE'}
          defaultClassLabel={defaultClassLabel}
          defaultDivision={activeClass?.division ?? 'Div A'}
          defaultSemester={activeClass?.semester ?? 'Sem IV'}
          onSave={(payload) => {
            if (editingStudent) updateStudent(editingStudent.id, payload);
            else addStudent(payload);
          }}
          onDelete={editingStudent ? () => deleteStudent(editingStudent.id) : undefined}
        />
      </div>
    );
  }

  if (tab === 'timetable') {
    return (
      <HodTimetableManagement
        department="ALL"
        defaultFacultyFilter={activeFacultyName}
        readOnly
      />
    );
  }

  return (
    <ProfileSecurityPanel
      assignedSubjects={state.subjects
        .filter((s) => s.facultyName.trim().toLowerCase() === activeFacultyName.trim().toLowerCase())
        .map((s) => s.code)}
    />
  );
};
