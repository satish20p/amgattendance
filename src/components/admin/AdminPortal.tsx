import React, { useState } from 'react';
import {
  GraduationCap,
  LayoutDashboard,
  UserCog,
  Building2,
  Calendar,
  CalendarRange,
  DoorOpen,
  Users,
  BadgeCheck,
  UserCheck,
  BookOpen,
  Library,
  Clock,
  ClipboardCheck,
  BarChart3,
  FileUp,
  Settings,
  User,
  LogOut,
  Menu,
  Search,
  Bell,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { AdminOverview } from './AdminOverview';
import { AdminModules } from './AdminModules';
import { RoleSwitcherBar } from '../shared/UiPrimitives';

const ADMIN_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'users', label: 'User Management', icon: UserCog },
  { id: 'departments', label: 'Department Management', icon: Building2 },
  { id: 'academic-years', label: 'Academic Year Management', icon: Calendar },
  { id: 'semesters', label: 'Semester Management', icon: CalendarRange },
  { id: 'classes', label: 'Class / Division Management', icon: DoorOpen },
  { id: 'students', label: 'Student Management', icon: Users },
  { id: 'faculty', label: 'Faculty Management', icon: BadgeCheck },
  { id: 'hods', label: 'HOD Management', icon: UserCheck },
  { id: 'subjects', label: 'Subject Management', icon: BookOpen },
  { id: 'courses', label: 'Course Management', icon: Library },
  { id: 'timetable', label: 'Timetable Management', icon: Clock },
  { id: 'attendance', label: 'Attendance Management', icon: ClipboardCheck },
  { id: 'reports', label: 'Attendance Reports', icon: BarChart3 },
  { id: 'excel', label: 'Excel Import / Export', icon: FileUp },
  { id: 'config', label: 'System Configuration', icon: Settings },
];

export const AdminPortal: React.FC = () => {
  const { state, signOut, markAllNotificationsRead } = useCampus();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileDrawer, setMobileDrawer] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const notifications = state.notifications.filter((n) => n.role === 'admin' || n.role === 'all');
  const unreadCount = notifications.filter((n) => !n.read).length;

  const navigate = (tab: string) => {
    setActiveTab(tab);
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
              <p className="text-[11px] font-semibold text-primary-container leading-tight truncate">Ashokrao Mane Group</p>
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

        <nav aria-label="Admin navigation" className="p-3 flex flex-col gap-0.5 overflow-y-auto sidebar-scroll flex-1">
          {ADMIN_NAV.map((item) => {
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
      {/* Desktop Sidebar */}
      {sidebarOpen && (
        <aside className="hidden lg:flex w-64 shrink-0 bg-primary text-on-primary sticky top-0 h-screen flex-col border-r border-primary-hover">
          {renderSidebarContent(false)}
        </aside>
      )}

      {/* Mobile Drawer */}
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

      {/* Main Workspace */}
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
            <div className="hidden md:flex flex-col leading-tight pr-3 border-r border-border min-w-0 max-w-[260px]">
              <span className="text-[12px] font-bold text-primary truncate">Ashokrao Mane Group of Institution</span>
              <span className="text-[11px] font-medium text-on-surface-muted truncate">AMG Attendance Management • Super Admin</span>
            </div>
            <div className="relative hidden sm:block w-52 lg:w-64">
              <Search className="w-4 h-4 text-on-surface-muted absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  if (activeTab !== 'dashboard') setActiveTab('dashboard');
                }}
                placeholder="Search students, faculty, sessions..."
                className="w-full pl-9 pr-3 py-1.5 rounded bg-background border border-border text-[13px] text-on-surface placeholder:text-on-surface-muted focus:border-secondary focus:ring-1 focus:ring-secondary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="hidden xl:flex">
              <RoleSwitcherBar compact />
            </div>
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-subtle border border-border text-[12px] font-semibold text-on-surface whitespace-nowrap">
              <Calendar className="w-4 h-4 text-primary" aria-hidden="true" />
              <span>{state.config.academicYear} &bull; {state.config.activeSemester}</span>
            </span>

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
                      onClick={() => markAllNotificationsRead('admin')}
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
                {state.currentUser?.initials ?? 'SP'}
              </div>
              <div className="hidden sm:block leading-tight">
                <p className="text-[12px] font-semibold text-on-surface whitespace-nowrap">
                  {state.currentUser?.name ?? 'Mr. Satish Prakashrao Pise'}
                </p>
                <p className="text-[11px] font-medium text-on-surface-muted whitespace-nowrap">
                  {state.currentUser?.roleTitle ?? 'Super Admin • Assistant Professor'}
                </p>
              </div>
            </button>
          </div>
        </header>

        <main className="p-4 sm:p-6 flex-1">
          {activeTab === 'dashboard' ? (
            <AdminOverview onNavigate={navigate} globalSearch={globalSearch} />
          ) : (
            <AdminModules tab={activeTab} />
          )}
        </main>
        <footer className="px-4 sm:px-6 py-3 border-t border-border bg-surface text-[12px] text-on-surface-muted flex flex-wrap items-center justify-between gap-2 print:hidden">
          <span className="font-semibold text-on-surface">Ashokrao Mane Group of Institution</span>
          <span>AMG Attendance Management • {state.config.academicYear} ({state.config.activeSemester})</span>
        </footer>
      </div>
    </div>
  );
};
