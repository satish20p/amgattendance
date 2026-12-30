import React, { useState } from 'react';
import {
  GraduationCap,
  LayoutDashboard,
  BookOpen,
  Users,
  Clock,
  PlusCircle,
  Presentation,
  FlaskConical,
  ListChecks,
  QrCode,
  LocateFixed,
  History,
  FilePenLine,
  FileUp,
  Download,
  BarChart3,
  User,
  LogOut,
  Menu,
  Bell,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { FacultyOverview } from './FacultyOverview';
import { FacultyModules } from './FacultyModules';
import { RoleSwitcherBar } from '../shared/UiPrimitives';

const FACULTY_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'subjects', label: 'My Subjects', icon: BookOpen },
  { id: 'classes', label: 'My Classes', icon: Users },
  { id: 'timetable', label: 'Timetable', icon: Clock },
  { id: 'create-session', label: 'Create Attendance Session', icon: PlusCircle },
  { id: 'lecture-attendance', label: 'Lecture-wise Attendance', icon: Presentation },
  { id: 'lab-attendance', label: 'Lab-wise Attendance', icon: FlaskConical },
  { id: 'manual', label: 'Manual Attendance', icon: ListChecks },
  { id: 'qr-attendance', label: 'QR Code Attendance', icon: QrCode },
  { id: 'geofence', label: 'Geo-Fencing Settings', icon: LocateFixed },
  { id: 'history', label: 'Attendance History', icon: History },
  { id: 'edit-attendance', label: 'Edit Attendance', icon: FilePenLine },
  { id: 'excel-import', label: 'Excel Import Attendance', icon: FileUp },
  { id: 'excel-template', label: 'Download Excel Template', icon: Download },
  { id: 'reports', label: 'Attendance Reports', icon: BarChart3 },
];

export const FacultyPortal: React.FC = () => {
  const { state, signOut, markAllNotificationsRead } = useCampus();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedSessionId, setSelectedSessionId] = useState('ses-cs304-11');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const notifications = state.notifications.filter((n) => n.role === 'faculty' || n.role === 'all');
  const unreadCount = notifications.filter((n) => !n.read).length;

  const navigate = (tab: string, sessionId?: string) => {
    setActiveTab(tab);
    if (sessionId) setSelectedSessionId(sessionId);
    setMobileDrawer(false);
  };

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full justify-between">
      <div className="flex flex-col min-h-0 flex-1">
        <div className="h-16 px-4 flex items-center justify-between border-b border-on-primary/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded bg-secondary text-on-secondary flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold leading-tight text-on-primary truncate">AMG Attendance</p>
              <p className="text-[11px] font-semibold text-primary-container leading-tight truncate">Faculty Portal</p>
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

        <nav aria-label="Faculty navigation" className="p-3 flex flex-col gap-0.5 overflow-y-auto sidebar-scroll flex-1">
          {FACULTY_NAV.map((item) => {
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

  return (
    <div className="min-h-screen flex bg-background">
      {sidebarOpen && (
        <aside className="hidden lg:flex w-64 shrink-0 bg-primary text-on-primary sticky top-0 h-screen flex-col border-r border-primary-hover">
          {renderSidebarContent(false)}
        </aside>
      )}

      {mobileDrawer && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 max-w-[80vw] bg-primary text-on-primary h-full shadow-2xl">
            {renderSidebarContent(true)}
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
                AMG Attendance Management &bull; Dept. of Computer Science &amp; Engineering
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
                {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-warning" />}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-surface border border-border rounded-md shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                    <span className="text-[13px] font-semibold text-on-surface">Notifications ({unreadCount})</span>
                    <button
                      type="button"
                      onClick={() => markAllNotificationsRead('faculty')}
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
              <div className="w-8 h-8 rounded-full bg-secondary text-on-secondary flex items-center justify-center text-[12px] font-semibold shrink-0">
                {state.currentUser?.initials ?? 'MJ'}
              </div>
              <div className="hidden sm:block leading-tight">
                <p className="text-[12px] font-semibold text-on-surface whitespace-nowrap">
                  {state.currentUser?.name ?? 'Ms. Shwetali Tanaji Lohar'}
                </p>
                <p className="text-[11px] font-medium text-on-surface-muted whitespace-nowrap">
                  {state.currentUser?.roleTitle ?? 'Assistant Professor'}
                </p>
              </div>
            </button>
          </div>
        </header>

        <main className="p-4 sm:p-6 flex-1">
          {activeTab === 'dashboard' ? (
            <FacultyOverview onNavigate={navigate} />
          ) : (
            <FacultyModules
              tab={activeTab}
              selectedSessionId={selectedSessionId}
              onSelectSession={setSelectedSessionId}
              onNavigate={navigate}
            />
          )}
        </main>
        <footer className="px-4 sm:px-6 py-3 border-t border-border bg-surface text-[12px] text-on-surface-muted flex flex-wrap items-center justify-between gap-2 print:hidden">
          <span className="font-semibold text-on-surface">Ashokrao Mane Group of Institution</span>
          <span>AMG Attendance Management • Faculty Workspace</span>
        </footer>
      </div>
    </div>
  );
};
