import React, { useCallback, useEffect, useState } from 'react';
import { Clock, ShieldCheck, Smartphone, Cloud, HardDrive } from 'lucide-react';
import ColleagueView from './components/ColleagueView';
import AdminView from './components/AdminView';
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

export default function App() {
  const [boot] = useState(() => parseUrlBootstrap());
  const [state, setState] = useState(() => loadLocalState());
  const [activeUserId, setActiveUserId] = useState(() => boot.urlUserId || getSavedUserId());
  const [mode, setMode] = useState(() => (boot.urlAdmin ? 'admin' : 'tracker')); // 'tracker' | 'admin'
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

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

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm font-extrabold text-slate-900 truncate">
                {state.workspace.officeName || 'Design Office'} · Time Tracker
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
                Install App
              </button>
            )}

            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                onClick={() => setMode('tracker')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  mode === 'tracker'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                My Tracker
              </button>
              <button
                onClick={() => setMode('admin')}
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  mode === 'admin'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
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
        {mode === 'tracker' ? (
          <ColleagueView
            state={state}
            activeUser={activeUser}
            onSelectUser={handleSelectUser}
            onAddLog={handleAddLog}
            onUpdateAssignedTask={handleUpdateAssignedTask}
            onAddMasterItem={handleAddMasterItem}
            onSyncNow={syncFromCloud}
            syncing={syncing}
          />
        ) : (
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
    </div>
  );
}
