import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clock,
  ShieldCheck,
  Smartphone,
  Cloud,
  HardDrive,
  Menu,
  X,
  Calendar,
  CalendarOff,
  BarChart3,
  Moon,
  Sun,
  Square,
  UserCheck,
} from 'lucide-react';
import ColleagueView from './components/ColleagueView';
import AdminView from './components/AdminView';
import CalendarView from './components/CalendarView';
import ReportsView from './components/ReportsView';
import TimeOffView from './components/TimeOffView';
import {
  loadLocalState,
  saveLocalState,
  parseUrlBootstrap,
  getSavedUserId,
  saveActiveUserId,
  getSupabaseConfig,
  fetchCloudState,
  testAndSeedSupabase,
  cloudUpsertUser,
  cloudDeleteUser,
  cloudReplaceMasterList,
  cloudUpdateWorkspace,
  cloudUpsertAssignedTask,
  cloudDeleteAssignedTask,
  cloudUpsertTimeLog,
  cloudDeleteTimeLog,
} from './lib/storage';
import { formatSeconds, nowTimeStr, playAlertBeep } from './lib/timeUtils';

const ACTIVE_TIMER_KEY = 'tt_active_timer_v1';
const DARK_MODE_KEY = 'tt_dark_mode_v1';

export default function App() {
  const [boot] = useState(() => parseUrlBootstrap());
  const [state, setState] = useState(() => loadLocalState());
  const [activeUserId, setActiveUserId] = useState(() => boot.urlUserId || getSavedUserId());
  const [page, setPage] = useState(() => (boot.urlAdmin ? 'admin' : 'tracker')); // 'tracker' | 'calendar' | 'timeoff' | 'reports' | 'admin'
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem(DARK_MODE_KEY) === '1');

  // Shared live timer state (persisted so lock/refresh doesn't lose it)
  const [activeTimer, setActiveTimer] = useState(() => {
    try {
      const raw = localStorage.getItem(ACTIVE_TIMER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [nowMs, setNowMs] = useState(Date.now());
  const beepedRef = useRef(false);

  useEffect(() => {
    if (darkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
    localStorage.setItem(DARK_MODE_KEY, darkMode ? '1' : '0');
  }, [darkMode]);

  useEffect(() => {
    if (activeTimer) {
      localStorage.setItem(ACTIVE_TIMER_KEY, JSON.stringify(activeTimer));
    } else {
      localStorage.removeItem(ACTIVE_TIMER_KEY);
      beepedRef.current = false;
    }
  }, [activeTimer]);

  useEffect(() => {
    if (!activeTimer) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeTimer]);

  const elapsedSeconds = activeTimer
    ? Math.max(0, Math.floor((nowMs - activeTimer.startedAtMs) / 1000))
    : 0;
  const plannedSeconds = activeTimer ? (activeTimer.plannedMinutes || 0) * 60 : 0;
  const isTaskTimer = activeTimer?.entryType === 'task';
  const remainingSeconds = isTaskTimer ? Math.max(0, plannedSeconds - elapsedSeconds) : 0;
  const overtimeSeconds =
    isTaskTimer && plannedSeconds > 0 && elapsedSeconds > plannedSeconds
      ? elapsedSeconds - plannedSeconds
      : 0;

  useEffect(() => {
    if (isTaskTimer && overtimeSeconds > 0 && !beepedRef.current) {
      beepedRef.current = true;
      playAlertBeep();
    }
  }, [isTaskTimer, overtimeSeconds]);

  const syncFromCloud = useCallback(async () => {
    if (!getSupabaseConfig()) return;
    setSyncing(true);
    try {
      let cloud = await fetchCloudState();
      if (!cloud) {
        await testAndSeedSupabase();
        cloud = await fetchCloudState();
      }
      if (cloud) setState(cloud);
    } catch (err) {
      console.warn('Cloud sync warning:', err.message);
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    syncFromCloud();
    const timer = setInterval(syncFromCloud, 30000);
    return () => clearInterval(timer);
  }, [syncFromCloud]);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const commitState = (updater) => {
    setState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      saveLocalState(next);
      return next;
    });
  };

  const activeUser =
    state.users.find((u) => u.id === activeUserId && u.active !== false) || null;

  const handleSelectUser = (userId) => {
    saveActiveUserId(userId);
    setActiveUserId(userId);
  };

  const handleAddLog = (log) => {
    commitState((prev) => ({ ...prev, timeLogs: [log, ...prev.timeLogs] }));
    cloudUpsertTimeLog(log).catch((e) => console.warn(e.message));
  };

  const handleDeleteLog = (id) => {
    commitState((prev) => ({
      ...prev,
      timeLogs: prev.timeLogs.filter((l) => l.id !== id),
    }));
    cloudDeleteTimeLog(id).catch((e) => console.warn(e.message));
  };

  const handleAddAssignedTask = (task) => {
    commitState((prev) => ({
      ...prev,
      assignedTasks: [task, ...prev.assignedTasks],
    }));
    cloudUpsertAssignedTask(task).catch((e) => console.warn(e.message));
  };

  const handleUpdateAssignedTask = (id, patch) => {
    let updatedTask = null;
    commitState((prev) => ({
      ...prev,
      assignedTasks: prev.assignedTasks.map((t) => {
        if (t.id === id) {
          updatedTask = { ...t, ...patch };
          return updatedTask;
        }
        return t;
      }),
    }));
    if (updatedTask) {
      cloudUpsertAssignedTask(updatedTask).catch((e) => console.warn(e.message));
    }
  };

  const handleDeleteAssignedTask = (id) => {
    commitState((prev) => ({
      ...prev,
      assignedTasks: prev.assignedTasks.filter((t) => t.id !== id),
    }));
    cloudDeleteAssignedTask(id).catch((e) => console.warn(e.message));
  };

  const handleStopTimer = () => {
    if (!activeTimer || !activeUser) return;
    const finalElapsed = Math.max(1, Math.floor((Date.now() - activeTimer.startedAtMs) / 1000));
    const plannedSec = (activeTimer.plannedMinutes || 0) * 60;
    const finalOvertime =
      activeTimer.entryType === 'task' && plannedSec > 0 && finalElapsed > plannedSec
        ? finalElapsed - plannedSec
        : 0;

    handleAddLog({
      id: activeTimer.id,
      userId: activeUser.id,
      userName: activeUser.name,
      logDate: activeTimer.logDate,
      entryType: activeTimer.entryType,
      assignedTaskId: activeTimer.assignedTaskId || '',
      category: activeTimer.category,
      project: activeTimer.project,
      natureOfDesign: activeTimer.natureOfDesign,
      subDesign: activeTimer.subDesign,
      nonProjectType: activeTimer.nonProjectType,
      natureOfWork: activeTimer.natureOfWork,
      comments: activeTimer.comments,
      plannedMinutes: activeTimer.plannedMinutes,
      startTime: activeTimer.startTime,
      endTime: nowTimeStr(),
      durationSeconds: finalElapsed,
      overtimeSeconds: finalOvertime,
      status: 'Completed',
      createdAt: new Date().toISOString(),
    });

    if (activeTimer.assignedTaskId) {
      handleUpdateAssignedTask(activeTimer.assignedTaskId, {
        status: 'Completed',
        completedAt: new Date().toISOString(),
        actualSeconds: finalElapsed,
      });
    }

    setActiveTimer(null);
  };

  const handleUpsertUser = (user) => {
    commitState((prev) => {
      const exists = prev.users.some((u) => u.id === user.id);
      const users = exists
        ? prev.users.map((u) => (u.id === user.id ? user : u))
        : [...prev.users, user];
      return { ...prev, users };
    });
    cloudUpsertUser(user).catch((e) => console.warn(e.message));
  };

  const handleDeleteUser = (userId) => {
    commitState((prev) => ({
      ...prev,
      users: prev.users.filter((u) => u.id !== userId),
    }));
    if (activeUserId === userId) {
      saveActiveUserId('');
      setActiveUserId('');
    }
    cloudDeleteUser(userId).catch((e) => console.warn(e.message));
  };

  const handleSaveMasterList = (kind, parentValue, items) => {
    commitState((prev) => {
      const masters = { ...prev.masters };
      if (kind === 'project') masters.projects = items;
      else if (kind === 'nature_of_design') masters.natureOfDesign = items;
      else if (kind === 'non_project_type') masters.nonProjectTypes = items;
      else if (kind === 'subdesign') {
        masters.subDesignMap = { ...(masters.subDesignMap || {}), [parentValue]: items };
      }
      return { ...prev, masters };
    });
    cloudReplaceMasterList(kind, parentValue, items).catch((e) => console.warn(e.message));
  };

  const handleAddMasterItem = (kind, parentValue, newValue) => {
    const clean = newValue.trim();
    if (!clean) return;
    if (kind === 'project') {
      if (!state.masters.projects.includes(clean)) {
        handleSaveMasterList('project', '', [...state.masters.projects, clean]);
      }
    } else if (kind === 'nature_of_design') {
      if (!state.masters.natureOfDesign.includes(clean)) {
        handleSaveMasterList('nature_of_design', '', [...state.masters.natureOfDesign, clean]);
      }
    } else if (kind === 'non_project_type') {
      if (!state.masters.nonProjectTypes.includes(clean)) {
        handleSaveMasterList('non_project_type', '', [...state.masters.nonProjectTypes, clean]);
      }
    } else if (kind === 'subdesign') {
      const existing = state.masters.subDesignMap?.[parentValue] || [];
      if (!existing.includes(clean)) {
        handleSaveMasterList('subdesign', parentValue, [...existing, clean]);
      }
    }
  };

  const handleUpdateWorkspace = (patch) => {
    let nextWs = null;
    commitState((prev) => {
      nextWs = { ...prev.workspace, ...patch };
      return { ...prev, workspace: nextWs };
    });
    if (nextWs) {
      cloudUpdateWorkspace(nextWs).catch((e) => console.warn(e.message));
    }
  };

  const handleImportState = (imported) => {
    commitState((prev) => ({ ...prev, ...imported }));
  };

  const isCloud = !!getSupabaseConfig();
  const initials = activeUser
    ? activeUser.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'TT';

  const navItems = [
    { id: 'tracker', label: 'Time Tracker', icon: Clock },
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'timeoff', label: 'Time Off', icon: CalendarOff },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'admin', label: 'Admin Panel', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      {/* Slide-out Hamburger Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] bg-white dark:bg-slate-900 h-full shadow-2xl flex flex-col border-r border-slate-200 dark:border-slate-800">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white font-bold flex items-center justify-center text-sm">
                  {initials}
                </div>
                <div>
                  <div className="font-bold text-sm text-slate-900 dark:text-white">
                    {activeUser ? activeUser.name : 'Select Employee'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {activeUser ? activeUser.id : state.workspace.officeName}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = page === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setPage(item.id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </button>
                );
              })}

              {activeUser && (
                <button
                  onClick={() => {
                    handleSelectUser('');
                    setPage('tracker');
                    setDrawerOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  Switch Employee ID
                </button>
              )}
            </nav>

            <div className="p-4 border-t border-slate-100 dark:border-slate-800">
              <button
                onClick={() => setDarkMode((d) => !d)}
                className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  {darkMode ? 'Light Mode' : 'Dark Mode'}
                </span>
                <span className="text-[10px] uppercase text-slate-500">
                  {darkMode ? 'On' : 'Off'}
                </span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Top App Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="p-2 -ml-1 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                {navItems.find((n) => n.id === page)?.label || 'Time Tracker'}
              </h1>
              <div className="flex items-center gap-1 text-[10px] text-slate-500">
                {isCloud ? (
                  <>
                    <Cloud className="w-3 h-3 text-emerald-600" /> Cloud Synced
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3 h-3 text-amber-600" /> Local Mode
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {installPrompt && (
              <button
                onClick={handleInstallApp}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-bold cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" />
                Install
              </button>
            )}

            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                onClick={() => setPage('tracker')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  page === 'tracker'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Tracker
              </button>
              <button
                onClick={() => setPage('admin')}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  page === 'admin'
                    ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Admin
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 pt-4">
        {page === 'tracker' && (
          <ColleagueView
            state={state}
            activeUser={activeUser}
            onSelectUser={handleSelectUser}
            onUpdateAssignedTask={handleUpdateAssignedTask}
            onAddMasterItem={handleAddMasterItem}
            onSyncNow={syncFromCloud}
            syncing={syncing}
            activeTimer={activeTimer}
            onStartTimer={setActiveTimer}
            onStopTimer={handleStopTimer}
            elapsedSeconds={elapsedSeconds}
            remainingSeconds={remainingSeconds}
            overtimeSeconds={overtimeSeconds}
          />
        )}
        {page === 'calendar' && (
          <CalendarView logs={state.timeLogs} activeUserId={activeUser?.id} />
        )}
        {page === 'timeoff' && (
          <TimeOffView activeUser={activeUser} logs={state.timeLogs} onAddLog={handleAddLog} />
        )}
        {page === 'reports' && (
          <ReportsView logs={state.timeLogs} activeUserId={activeUser?.id} />
        )}
        {page === 'admin' && (
          <AdminView
            state={state}
            unlocked={adminUnlocked}
            onUnlock={() => setAdminUnlocked(true)}
            onLock={() => setAdminUnlocked(false)}
            onUpsertUser={handleUpsertUser}
            onDeleteUser={handleDeleteUser}
            onSaveMasterList={handleSaveMasterList}
            onAddAssignedTask={handleAddAssignedTask}
            onDeleteAssignedTask={handleDeleteAssignedTask}
            onDeleteLog={handleDeleteLog}
            onUpdateWorkspace={handleUpdateWorkspace}
            onSyncNow={syncFromCloud}
            onImportState={handleImportState}
            syncing={syncing}
          />
        )}
      </main>

      {/* Sticky Bottom Running Timer Bar (Clockify style, visible across all pages) */}
      {activeTimer && (
        <div className="fixed bottom-0 inset-x-0 z-40 bg-slate-900 text-white border-t border-slate-800 px-4 py-3 shadow-2xl">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                {activeTimer.entryType === 'tea_break' ? 'Tea Break' : 'Currently working on'}
              </div>
              <div className="text-xs font-bold truncate">
                {activeTimer.entryType === 'tea_break'
                  ? 'Tea Break'
                  : activeTimer.category === 'Non-Project'
                  ? activeTimer.nonProjectType
                  : `${activeTimer.project}${activeTimer.natureOfDesign ? ` · ${activeTimer.natureOfDesign}` : ''}`}
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span
                className={`font-mono text-base font-extrabold ${
                  overtimeSeconds > 0 ? 'text-rose-400' : 'text-white'
                }`}
              >
                {overtimeSeconds > 0
                  ? `+${formatSeconds(overtimeSeconds)}`
                  : formatSeconds(elapsedSeconds)}
              </span>
              <button
                onClick={handleStopTimer}
                className="w-10 h-10 rounded-full bg-orange-600 hover:bg-orange-700 text-white flex items-center justify-center shadow-md cursor-pointer"
                title="Stop Timer"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
