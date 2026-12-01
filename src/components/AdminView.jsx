import React, { useMemo, useState } from 'react';
import {
  Lock,
  Users,
  ClipboardPlus,
  FileSpreadsheet,
  Settings,
  ListChecks,
  Copy,
  Check,
  Trash2,
  Pencil,
  Plus,
  RefreshCw,
  Download,
  Upload,
  Cloud,
  Share2,
  LogOut,
} from 'lucide-react';
import {
  formatSeconds,
  formatHoursMinutes,
  todayDateStr,
  diffTimeMinutes,
  genUuid,
} from '../lib/timeUtils';
import {
  generateColleagueLink,
  getSupabaseConfig,
  saveSupabaseConfig,
  testAndSeedSupabase,
} from '../lib/storage';
import { exportTimesheetExcel } from '../lib/excelExport';

export default function AdminView({
  state,
  unlocked,
  onUnlock,
  onLock,
  onUpsertUser,
  onDeleteUser,
  onSaveMasterList,
  onAddAssignedTask,
  onDeleteAssignedTask,
  onDeleteLog,
  onUpdateWorkspace,
  onSyncNow,
  onImportState,
  syncing,
}) {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [tab, setTab] = useState('logs'); // 'logs' | 'team' | 'assign' | 'masters' | 'settings'

  // Filters for Logs & Excel Export
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState(todayDateStr());
  const [filterUserId, setFilterUserId] = useState('ALL');

  // Team form
  const [newName, setNewName] = useState('');
  const [newId, setNewId] = useState('');
  const [newDept, setNewDept] = useState('Design');
  const [copiedId, setCopiedId] = useState('');

  // Assign Task form
  const [assignUserId, setAssignUserId] = useState(state.users[0]?.id || '');
  const [assignDate, setAssignDate] = useState(todayDateStr());
  const [assignFrom, setAssignFrom] = useState('10:00');
  const [assignTo, setAssignTo] = useState('11:30');
  const [assignCategory, setAssignCategory] = useState('Project');
  const [assignProject, setAssignProject] = useState(state.masters.projects[0] || '');
  const [assignDesign, setAssignDesign] = useState(state.masters.natureOfDesign[0] || '');
  const [assignSubDesign, setAssignSubDesign] = useState('');
  const [assignNonProj, setAssignNonProj] = useState(state.masters.nonProjectTypes[0] || '');
  const [assignWork, setAssignWork] = useState('');
  const [assignComments, setAssignComments] = useState('');

  // Master List Manager
  const [masterTab, setMasterTab] = useState('project'); // 'project' | 'nature_of_design' | 'subdesign' | 'non_project_type'
  const [subParent, setSubParent] = useState(state.masters.natureOfDesign[0] || 'BASIC');
  const [masterNewItem, setMasterNewItem] = useState('');
  const [editingIdx, setEditingIdx] = useState(-1);
  const [editingText, setEditingText] = useState('');

  // Workspace & Supabase Settings
  const existingSb = getSupabaseConfig();
  const [sbUrl, setSbUrl] = useState(existingSb?.url || '');
  const [sbKey, setSbKey] = useState(existingSb?.anonKey || '');
  const [sbWorkspace, setSbWorkspace] = useState(existingSb?.workspaceCode || state.workspace.code || 'OFFICE');
  const [sbStatus, setSbStatus] = useState('');
  const [sbBusy, setSbBusy] = useState(false);

  const [officeName, setOfficeName] = useState(state.workspace.officeName || 'Design Office');
  const [newPin, setNewPin] = useState(state.workspace.adminPin || '1234');
  const [lunchStart, setLunchStart] = useState(state.workspace.lunchStart || '12:30');
  const [lunchEnd, setLunchEnd] = useState(state.workspace.lunchEnd || '13:40');
  const [settingsSaved, setSettingsSaved] = useState(false);

  const filteredLogs = useMemo(() => {
    return state.timeLogs.filter((l) => {
      if (fromDate && l.logDate < fromDate) return false;
      if (toDate && l.logDate > toDate) return false;
      if (filterUserId !== 'ALL' && l.userId !== filterUserId) return false;
      return true;
    });
  }, [state.timeLogs, fromDate, toDate, filterUserId]);

  const totalWorkSeconds = useMemo(
    () =>
      filteredLogs
        .filter((l) => l.entryType === 'task')
        .reduce((a, l) => a + (l.durationSeconds || 0), 0),
    [filteredLogs]
  );

  // PIN Lock Screen
  if (!unlocked) {
    const handleUnlock = (e) => {
      e.preventDefault();
      if (pinInput.trim() === (state.workspace.adminPin || '1234')) {
        setPinError('');
        setPinInput('');
        onUnlock();
      } else {
        setPinError('Incorrect Admin PIN. Please try again.');
      }
    };

    return (
      <div className="max-w-sm mx-auto mt-10 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Admin Access</h2>
            <p className="text-xs text-slate-500">No email required — enter your Admin PIN</p>
          </div>
        </div>
        <form onSubmit={handleUnlock} className="space-y-3">
          <input
            type="password"
            inputMode="numeric"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="Enter Admin PIN (default: 1234)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm outline-none focus:ring-2 focus:ring-slate-900"
            autoFocus
          />
          {pinError && <p className="text-xs text-rose-600 font-medium">{pinError}</p>}
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition cursor-pointer"
          >
            Unlock Admin Panel
          </button>
        </form>
      </div>
    );
  }

  const handleCreateUser = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const autoNum = state.users.length + 1;
    const finalId = (newId.trim() || `EMP${String(autoNum).padStart(3, '0')}`).toUpperCase();
    onUpsertUser({
      id: finalId,
      name: newName.trim(),
      department: newDept.trim() || 'Design',
      active: true,
      createdAt: new Date().toISOString(),
    });
    setNewName('');
    setNewId('');
  };

  const handleCopyLink = (userId) => {
    const link = generateColleagueLink(userId);
    navigator.clipboard.writeText(link);
    setCopiedId(userId);
    setTimeout(() => setCopiedId(''), 2000);
  };

  const handleShareWhatsApp = (user) => {
    const link = generateColleagueLink(user.id);
    const text = `Hi ${user.name}, open this link to track your office time (ID: ${user.id}): ${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  const handleAssignSubmit = (e) => {
    e.preventDefault();
    const targetUser = state.users.find((u) => u.id === assignUserId);
    if (!targetUser) return;
    const targetMinutes = diffTimeMinutes(assignFrom, assignTo);
    onAddAssignedTask({
      id: genUuid(),
      userId: targetUser.id,
      userName: targetUser.name,
      taskDate: assignDate,
      fromTime: assignFrom,
      toTime: assignTo,
      targetMinutes,
      category: assignCategory,
      project: assignCategory === 'Project' ? assignProject : '',
      natureOfDesign: assignCategory === 'Project' ? assignDesign : '',
      subDesign: assignCategory === 'Project' ? assignSubDesign : '',
      nonProjectType: assignCategory === 'Non-Project' ? assignNonProj : '',
      natureOfWork: assignWork.trim(),
      comments: assignComments.trim(),
      status: 'Pending',
      actualSeconds: 0,
      createdAt: new Date().toISOString(),
    });
    setAssignWork('');
    setAssignComments('');
  };

  // Current master list items
  const currentMasterItems =
    masterTab === 'project'
      ? state.masters.projects
      : masterTab === 'nature_of_design'
      ? state.masters.natureOfDesign
      : masterTab === 'non_project_type'
      ? state.masters.nonProjectTypes
      : state.masters.subDesignMap?.[subParent] || [];

  const handleAddMaster = (e) => {
    e.preventDefault();
    const val = masterNewItem.trim();
    if (!val) return;
    if (currentMasterItems.includes(val)) return;
    onSaveMasterList(masterTab, masterTab === 'subdesign' ? subParent : '', [
      ...currentMasterItems,
      val,
    ]);
    setMasterNewItem('');
  };

  const handleSaveEditMaster = (idx) => {
    const val = editingText.trim();
    if (!val) return;
    const next = [...currentMasterItems];
    next[idx] = val;
    onSaveMasterList(masterTab, masterTab === 'subdesign' ? subParent : '', next);
    setEditingIdx(-1);
    setEditingText('');
  };

  const handleDeleteMaster = (idx) => {
    const next = currentMasterItems.filter((_, i) => i !== idx);
    onSaveMasterList(masterTab, masterTab === 'subdesign' ? subParent : '', next);
  };

  const handleConnectSupabase = async (e) => {
    e.preventDefault();
    setSbBusy(true);
    setSbStatus('');
    try {
      const cfg = { url: sbUrl.trim(), anonKey: sbKey.trim(), workspaceCode: sbWorkspace.trim() || 'OFFICE' };
      await testAndSeedSupabase(cfg);
      saveSupabaseConfig(cfg);
      await onSyncNow();
      setSbStatus('Connected & synced successfully! Cloud sync is now active.');
    } catch (err) {
      setSbStatus(`Error: ${err.message}. Please verify that supabase_schema.sql has been executed.`);
    } finally {
      setSbBusy(false);
    }
  };

  const handleDownloadBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TimeTracker_Backup_${todayDateStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreBackup = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        onImportState(parsed);
        alert('Backup restored successfully!');
      } catch {
        alert('Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    onUpdateWorkspace({
      officeName: officeName.trim() || 'Design Office',
      adminPin: newPin.trim() || '1234',
      lunchStart,
      lunchEnd,
    });
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2000);
  };

  return (
    <div className="space-y-4 pb-16">
      {/* Admin Top Bar */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold">Admin Control Center</h2>
          <p className="text-xs text-slate-300">
            {state.users.length} Colleagues · {state.timeLogs.length} Total Logs ·{' '}
            {getSupabaseConfig() ? 'Cloud Sync Active' : 'Local Mode'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onSyncNow}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            onClick={onLock}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Lock
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {[
          { id: 'logs', label: 'Logs & Excel', icon: FileSpreadsheet },
          { id: 'team', label: 'Team & Links', icon: Users },
          { id: 'assign', label: 'Assign Task', icon: ClipboardPlus },
          { id: 'masters', label: 'Master Lists', icon: ListChecks },
          { id: 'settings', label: 'Cloud & Settings', icon: Settings },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
                tab === item.id
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: LOGS & EXCEL EXPORT */}
      {tab === 'logs' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">From Date</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">To Date</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Colleague</label>
                <select
                  value={filterUserId}
                  onChange={(e) => setFilterUserId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                >
                  <option value="ALL">All Colleagues</option>
                  {state.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.id})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <button
                  onClick={() =>
                    exportTimesheetExcel({
                      logs: state.timeLogs,
                      assignedTasks: state.assignedTasks,
                      users: state.users,
                      fromDate,
                      toDate,
                      selectedUserId: filterUserId,
                    })
                  }
                  className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Export Excel (.xlsx)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-2 border-t border-slate-100 text-xs text-slate-600">
              <span>
                Filtered Entries: <strong className="text-slate-900">{filteredLogs.length}</strong>
              </span>
              <span>
                Total Work Time: <strong className="text-slate-900">{formatHoursMinutes(totalWorkSeconds)}</strong>
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <th className="p-3">Date & Time</th>
                    <th className="p-3">Colleague</th>
                    <th className="p-3">Category / Project</th>
                    <th className="p-3">Design / Work</th>
                    <th className="p-3">Duration</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="p-6 text-center text-slate-400">
                        No records found for the selected date range.
                      </td>
                    </tr>
                  ) : (
                    filteredLogs.map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50/60">
                        <td className="p-3 whitespace-nowrap">
                          <div className="font-semibold text-slate-800">{l.logDate}</div>
                          <div className="text-[11px] text-slate-500">
                            {l.startTime.slice(0, 5)} – {l.endTime.slice(0, 5)}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-800">{l.userName}</div>
                          <div className="text-[11px] font-mono text-slate-500">{l.userId}</div>
                        </td>
                        <td className="p-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold mb-1 ${
                              l.entryType === 'tea_break'
                                ? 'bg-amber-100 text-amber-800'
                                : l.category === 'Non-Project'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-indigo-100 text-indigo-800'
                            }`}
                          >
                            {l.entryType === 'tea_break' ? 'Tea Break' : l.category}
                          </span>
                          <div className="font-medium text-slate-800">
                            {l.category === 'Non-Project' ? l.nonProjectType : l.project}
                          </div>
                        </td>
                        <td className="p-3">
                          <div className="text-slate-800">
                            {l.natureOfDesign}
                            {l.subDesign ? ` · ${l.subDesign}` : ''}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {l.natureOfWork} {l.comments ? `— ${l.comments}` : ''}
                          </div>
                        </td>
                        <td className="p-3 whitespace-nowrap font-mono">
                          <div className="font-bold text-slate-800">{formatSeconds(l.durationSeconds)}</div>
                          {l.overtimeSeconds > 0 && (
                            <div className="text-[10px] text-rose-600 font-semibold">
                              OT +{formatSeconds(l.overtimeSeconds)}
                            </div>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => onDeleteLog(l.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                            title="Delete log"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TEAM & SHAREABLE LINKS */}
      {tab === 'team' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateUser}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900">Add New Colleague</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Full Name (e.g. Rahul Sharma)"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
              <input
                type="text"
                value={newId}
                onChange={(e) => setNewId(e.target.value)}
                placeholder="Custom ID (blank = auto EMP002)"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs uppercase outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <input
                type="text"
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
                placeholder="Department (e.g. Design)"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create ID & Link
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">All Colleagues ({state.users.length})</h3>
            {state.users.map((u) => (
              <div
                key={u.id}
                className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{u.name}</span>
                    <span className="text-xs font-mono bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-md font-semibold">
                      {u.id}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">{u.department || 'Design'}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopyLink(u.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    {copiedId === u.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Copy Link
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => handleShareWhatsApp(u)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" /> WhatsApp
                  </button>
                  <button
                    onClick={() => onDeleteUser(u.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg cursor-pointer"
                    title="Remove user"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: ASSIGN TASK WITH TIME INTERVAL */}
      {tab === 'assign' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAssignSubmit}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900">
              Assign Task to Colleague (With Time Interval)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Colleague</label>
                <select
                  value={assignUserId}
                  onChange={(e) => setAssignUserId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                >
                  {state.users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.id})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Date</label>
                <input
                  type="date"
                  value={assignDate}
                  onChange={(e) => setAssignDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">From Time</label>
                <input
                  type="time"
                  value={assignFrom}
                  onChange={(e) => setAssignFrom(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">To Time</label>
                <input
                  type="time"
                  value={assignTo}
                  onChange={(e) => setAssignTo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Category</label>
                <select
                  value={assignCategory}
                  onChange={(e) => setAssignCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                >
                  <option value="Project">Project</option>
                  <option value="Non-Project">Non-Project</option>
                </select>
              </div>

              {assignCategory === 'Project' ? (
                <>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Project</label>
                    <select
                      value={assignProject}
                      onChange={(e) => setAssignProject(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                    >
                      {state.masters.projects.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      Nature of Design
                    </label>
                    <select
                      value={assignDesign}
                      onChange={(e) => setAssignDesign(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                    >
                      {state.masters.natureOfDesign.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      SubDesign (Optional)
                    </label>
                    <input
                      type="text"
                      value={assignSubDesign}
                      onChange={(e) => setAssignSubDesign(e.target.value)}
                      placeholder="e.g. Calculations"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Type</label>
                  <select
                    value={assignNonProj}
                    onChange={(e) => setAssignNonProj(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white outline-none"
                  >
                    {state.masters.nonProjectTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={assignWork}
                onChange={(e) => setAssignWork(e.target.value)}
                placeholder="Nature of Work / Task details"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
              />
              <input
                type="text"
                value={assignComments}
                onChange={(e) => setAssignComments(e.target.value)}
                placeholder="Comments / Instructions"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
              />
            </div>

            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ClipboardPlus className="w-4 h-4" />
              Assign Task ({diffTimeMinutes(assignFrom, assignTo)} min)
            </button>
          </form>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-2.5">
            <h3 className="text-sm font-bold text-slate-900">
              Assigned Tasks List ({state.assignedTasks.length})
            </h3>
            {state.assignedTasks.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">No tasks assigned yet.</p>
            ) : (
              state.assignedTasks.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-xs text-slate-900">{t.userName}</span>
                      <span className="text-[11px] font-mono bg-slate-100 px-2 py-0.5 rounded">
                        {t.taskDate} · {t.fromTime}–{t.toTime}
                      </span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                          t.status === 'Completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : t.status === 'In Progress'
                            ? 'bg-indigo-100 text-indigo-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <div className="text-xs text-slate-700 mt-1">
                      {t.category === 'Non-Project'
                        ? t.nonProjectType
                        : `${t.project} · ${t.natureOfDesign}${t.subDesign ? ` · ${t.subDesign}` : ''}`}
                      {t.natureOfWork ? ` — ${t.natureOfWork}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {t.actualSeconds > 0 && (
                      <span className="text-xs font-mono font-bold text-emerald-700">
                        Done in {formatSeconds(t.actualSeconds)}
                      </span>
                    )}
                    <button
                      onClick={() => onDeleteAssignedTask(t.id)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: MASTER LISTS (ADD / EDIT / REMOVE) */}
      {tab === 'masters' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'project', label: 'Projects' },
              { id: 'nature_of_design', label: 'Nature of Design' },
              { id: 'subdesign', label: 'SubDesign' },
              { id: 'non_project_type', label: 'Non-Project Types' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  setMasterTab(m.id);
                  setEditingIdx(-1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                  masterTab === m.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {masterTab === 'subdesign' && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">For Nature of Design:</span>
              <select
                value={subParent}
                onChange={(e) => {
                  setSubParent(e.target.value);
                  setEditingIdx(-1);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white outline-none"
              >
                {state.masters.natureOfDesign.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          )}

          <form onSubmit={handleAddMaster} className="flex gap-2">
            <input
              type="text"
              value={masterNewItem}
              onChange={(e) => setMasterNewItem(e.target.value)}
              placeholder="Add new item..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add
            </button>
          </form>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {currentMasterItems.length === 0 ? (
              <p className="p-4 text-xs text-slate-400 text-center">No items in this list yet.</p>
            ) : (
              currentMasterItems.map((item, idx) => (
                <div key={`${item}-${idx}`} className="px-3 py-2 flex items-center justify-between gap-2 bg-white">
                  {editingIdx === idx ? (
                    <div className="flex-1 flex gap-2">
                      <input
                        type="text"
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        className="flex-1 px-2.5 py-1 rounded-lg border border-indigo-300 text-xs outline-none"
                        autoFocus
                      />
                      <button
                        onClick={() => handleSaveEditMaster(idx)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingIdx(-1)}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="text-xs font-medium text-slate-800">{item}</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingIdx(idx);
                            setEditingText(item);
                          }}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteMaster(idx)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Remove"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: CLOUD SYNC (SUPABASE) & SETTINGS */}
      {tab === 'settings' && (
        <div className="space-y-4">
          {/* Supabase Cloud Setup (Zero Email) */}
          <form
            onSubmit={handleConnectSupabase}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
          >
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-indigo-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Supabase Cloud Backup & Multi-Phone Sync (No Email Needed)
              </h3>
            </div>
            <p className="text-xs text-slate-500">
              Run <code>supabase_schema.sql</code> in your Supabase project and enter the URL &amp; Anon Key below. All colleague data will sync directly to your Supabase without any login.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="url"
                value={sbUrl}
                onChange={(e) => setSbUrl(e.target.value)}
                placeholder="https://xyz.supabase.co"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                required
              />
              <input
                type="text"
                value={sbKey}
                onChange={(e) => setSbKey(e.target.value)}
                placeholder="Supabase Anon Public Key"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                required
              />
              <input
                type="text"
                value={sbWorkspace}
                onChange={(e) => setSbWorkspace(e.target.value)}
                placeholder="Workspace Code (e.g. OFFICE)"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs uppercase outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                disabled={sbBusy}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                {sbBusy ? 'Connecting...' : 'Connect & Sync Database'}
              </button>
              {getSupabaseConfig() && (
                <button
                  type="button"
                  onClick={() => {
                    saveSupabaseConfig(null);
                    setSbUrl('');
                    setSbKey('');
                    setSbStatus('Disconnected from cloud. Switched to local mode.');
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Disconnect
                </button>
              )}
            </div>
            {sbStatus && (
              <p className="text-xs font-medium text-indigo-700 bg-indigo-50 px-3 py-2 rounded-xl">
                {sbStatus}
              </p>
            )}
          </form>

          {/* Office & Admin PIN Settings */}
          <form
            onSubmit={handleSaveSettings}
            className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900">Office, Lunch & Admin PIN Settings</h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Office Name</label>
                <input
                  type="text"
                  value={officeName}
                  onChange={(e) => setOfficeName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Admin PIN</label>
                <input
                  type="text"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Lunch Start</label>
                <input
                  type="time"
                  value={lunchStart}
                  onChange={(e) => setLunchStart(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Lunch End</label>
                <input
                  type="time"
                  value={lunchEnd}
                  onChange={(e) => setLunchEnd(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs outline-none"
                />
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                Save Settings
              </button>
              {settingsSaved && <span className="text-xs text-emerald-600 font-semibold">Saved!</span>}
            </div>
          </form>

          {/* Local JSON Backup */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Admin Local Backup (JSON)</h3>
              <p className="text-xs text-slate-500">Download full office data backup or restore anytime.</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadBackup}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download Backup
              </button>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer">
                <Upload className="w-4 h-4" /> Restore
                <input type="file" accept=".json" onChange={handleRestoreBackup} className="hidden" />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
