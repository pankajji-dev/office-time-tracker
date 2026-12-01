import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Square,
  Coffee,
  Utensils,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  ClipboardList,
  Briefcase,
  UserCheck,
  RefreshCw,
  Timer,
  Send,
} from 'lucide-react';
import {
  formatSeconds,
  formatHoursMinutes,
  todayDateStr,
  nowTimeStr,
  genUuid,
} from '../lib/timeUtils';

export default function ColleagueView({
  state,
  activeUser,
  onSelectUser,
  onUpdateAssignedTask,
  onAddMasterItem,
  onSyncNow,
  syncing,
  activeTimer,
  onStartTimer,
  onStopTimer,
  elapsedSeconds,
  remainingSeconds,
  overtimeSeconds,
}) {
  const [manualId, setManualId] = useState('');
  const [idError, setIdError] = useState('');
  const [subTab, setSubTab] = useState('list'); // 'list' | 'pomodoro'
  const [weekSubmitted, setWeekSubmitted] = useState(false);

  // Task form state
  const [category, setCategory] = useState('Project');
  const [project, setProject] = useState(state.masters.projects[0] || '');
  const [natureOfDesign, setNatureOfDesign] = useState(state.masters.natureOfDesign[0] || '');
  const [subDesign, setSubDesign] = useState('');
  const [customSubDesign, setCustomSubDesign] = useState('');
  const [nonProjectType, setNonProjectType] = useState(state.masters.nonProjectTypes[0] || '');
  const [natureOfWork, setNatureOfWork] = useState('');
  const [comments, setComments] = useState('');
  const [plannedMinutes, setPlannedMinutes] = useState(60);

  // Pomodoro preset
  const [pomoMinutes, setPomoMinutes] = useState(25);

  // Inline add-new master item
  const [addingKind, setAddingKind] = useState(null);
  const [newMasterValue, setNewMasterValue] = useState('');

  const subDesignOptions = useMemo(() => {
    return state.masters.subDesignMap?.[natureOfDesign] || [];
  }, [state.masters.subDesignMap, natureOfDesign]);

  useEffect(() => {
    if (subDesignOptions.length > 0 && !subDesignOptions.includes(subDesign)) {
      setSubDesign(subDesignOptions[0]);
    } else if (subDesignOptions.length === 0) {
      setSubDesign('');
    }
  }, [natureOfDesign, subDesignOptions]);

  // If no user selected yet, show simple ID / Name picker (NO login/password)
  if (!activeUser) {
    const handleIdSubmit = (e) => {
      e.preventDefault();
      const found = state.users.find(
        (u) => u.id.toLowerCase() === manualId.trim().toLowerCase() && u.active !== false
      );
      if (!found) {
        setIdError('Employee ID not found. Please contact your Admin for a valid ID or link.');
        return;
      }
      setIdError('');
      onSelectUser(found.id);
    };

    return (
      <div className="max-w-md mx-auto mt-6 bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center">
            <UserCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Enter Your Employee ID</h2>
            <p className="text-xs text-slate-500">No login or password required — simply enter your ID</p>
          </div>
        </div>

        <form onSubmit={handleIdSubmit} className="space-y-3">
          <input
            type="text"
            value={manualId}
            onChange={(e) => setManualId(e.target.value)}
            placeholder="e.g., EMP001"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-indigo-500 outline-none text-sm uppercase"
          />
          {idError && <p className="text-xs text-rose-600 font-medium">{idError}</p>}
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition cursor-pointer"
          >
            Continue
          </button>
        </form>

        {state.users.length > 0 && (
          <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2.5">
              Or select your name
            </p>
            <div className="grid grid-cols-1 gap-2 max-h-56 overflow-y-auto">
              {state.users
                .filter((u) => u.active !== false)
                .map((u) => (
                  <button
                    key={u.id}
                    onClick={() => onSelectUser(u.id)}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-300 hover:bg-indigo-50/50 dark:hover:bg-slate-800 text-left transition cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold text-sm text-slate-800 dark:text-slate-100">
                        {u.name}
                      </div>
                      <div className="text-xs text-slate-500">{u.department || 'Design'}</div>
                    </div>
                    <span className="text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-2 py-1 rounded-md">
                      {u.id}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const today = todayDateStr();
  const weekStartDate = (() => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    return monday.toISOString().slice(0, 10);
  })();

  const myAssignedTasks = state.assignedTasks.filter(
    (t) => t.userId === activeUser.id && t.status !== 'Completed'
  );
  const myTodayLogs = state.timeLogs.filter(
    (l) => l.userId === activeUser.id && l.logDate === today
  );
  const myWeekWorkSec = state.timeLogs
    .filter((l) => l.userId === activeUser.id && l.logDate >= weekStartDate && l.entryType === 'task')
    .reduce((acc, l) => acc + (l.durationSeconds || 0), 0);

  const totalWorkSecToday = myTodayLogs
    .filter((l) => l.entryType === 'task')
    .reduce((acc, l) => acc + (l.durationSeconds || 0), 0);
  const totalTeaSecToday = myTodayLogs
    .filter((l) => l.entryType === 'tea_break')
    .reduce((acc, l) => acc + (l.durationSeconds || 0), 0);

  const nowHHMM = new Date().toTimeString().slice(0, 5);
  const lunchStart = state.workspace.lunchStart || '12:30';
  const lunchEnd = state.workspace.lunchEnd || '13:40';
  const isLunchNow = nowHHMM >= lunchStart && nowHHMM <= lunchEnd;
  const isTaskTimer = activeTimer?.entryType === 'task';

  const handleStartSelfTask = (e, overrideMinutes = null) => {
    if (e) e.preventDefault();
    if (activeTimer) return;
    const finalSubDesign =
      category === 'Project' ? customSubDesign.trim() || subDesign || '' : '';
    onStartTimer({
      id: genUuid(),
      entryType: 'task',
      assignedTaskId: '',
      category,
      project: category === 'Project' ? project : '',
      natureOfDesign: category === 'Project' ? natureOfDesign : '',
      subDesign: finalSubDesign,
      nonProjectType: category === 'Non-Project' ? nonProjectType : '',
      natureOfWork: natureOfWork.trim(),
      comments: comments.trim(),
      plannedMinutes: Number(overrideMinutes ?? plannedMinutes) || 30,
      startedAtMs: Date.now(),
      startTime: nowTimeStr(),
      logDate: todayDateStr(),
    });
  };

  const handleReplayLog = (log) => {
    if (activeTimer) return;
    onStartTimer({
      id: genUuid(),
      entryType: log.entryType || 'task',
      assignedTaskId: '',
      category: log.category || 'Project',
      project: log.project || '',
      natureOfDesign: log.natureOfDesign || '',
      subDesign: log.subDesign || '',
      nonProjectType: log.nonProjectType || '',
      natureOfWork: log.natureOfWork || '',
      comments: log.comments || '',
      plannedMinutes: log.plannedMinutes || 60,
      startedAtMs: Date.now(),
      startTime: nowTimeStr(),
      logDate: todayDateStr(),
    });
  };

  const handleStartAssignedTask = (task) => {
    if (activeTimer) return;
    onUpdateAssignedTask(task.id, {
      status: 'In Progress',
      startedAt: new Date().toISOString(),
    });
    onStartTimer({
      id: genUuid(),
      entryType: 'task',
      assignedTaskId: task.id,
      category: task.category,
      project: task.project || '',
      natureOfDesign: task.natureOfDesign || '',
      subDesign: task.subDesign || '',
      nonProjectType: task.nonProjectType || '',
      natureOfWork: task.natureOfWork || '',
      comments: task.comments || '',
      plannedMinutes: task.targetMinutes || 60,
      startedAtMs: Date.now(),
      startTime: nowTimeStr(),
      logDate: todayDateStr(),
    });
  };

  const handleStartTeaBreak = () => {
    if (activeTimer) return;
    onStartTimer({
      id: genUuid(),
      entryType: 'tea_break',
      assignedTaskId: '',
      category: 'Break',
      project: '',
      natureOfDesign: '',
      subDesign: '',
      nonProjectType: 'TEA BREAK',
      natureOfWork: 'Tea Break',
      comments: 'Tea Break',
      plannedMinutes: 15,
      startedAtMs: Date.now(),
      startTime: nowTimeStr(),
      logDate: todayDateStr(),
    });
  };

  const handleSaveNewMaster = () => {
    const val = newMasterValue.trim();
    if (!val) return;
    if (addingKind === 'project') {
      onAddMasterItem('project', '', val);
      setProject(val);
    } else if (addingKind === 'nature_of_design') {
      onAddMasterItem('nature_of_design', '', val);
      setNatureOfDesign(val);
    } else if (addingKind === 'subdesign') {
      onAddMasterItem('subdesign', natureOfDesign, val);
      setSubDesign(val);
    } else if (addingKind === 'non_project_type') {
      onAddMasterItem('non_project_type', '', val);
      setNonProjectType(val);
    }
    setNewMasterValue('');
    setAddingKind(null);
  };

  const handleSubmitWeek = async () => {
    await onSyncNow();
    setWeekSubmitted(true);
    setTimeout(() => setWeekSubmitted(false), 3000);
  };

  return (
    <div className="space-y-4 pb-24">
      {/* List | Pomodoro Sub-Tabs (Clockify style) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-1 grid grid-cols-2 shadow-xs">
        <button
          onClick={() => setSubTab('list')}
          className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
            subTab === 'list'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          List &amp; Tasks
        </button>
        <button
          onClick={() => setSubTab('pomodoro')}
          className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition cursor-pointer ${
            subTab === 'pomodoro'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <Timer className="w-3.5 h-3.5" />
          Pomodoro
        </button>
      </div>

      {/* Colleague Header Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">{activeUser.name}</h2>
            <span className="text-xs font-mono bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 px-2 py-0.5 rounded-md font-semibold">
              {activeUser.id}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Today Work: <strong className="text-slate-700 dark:text-slate-200">{formatHoursMinutes(totalWorkSecToday)}</strong>
            {' · '}Tea Break: <strong className="text-slate-700 dark:text-slate-200">{formatHoursMinutes(totalTeaSecToday)}</strong>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onSyncNow}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 transition cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            Sync
          </button>
          {!activeTimer && (
            <button
              onClick={handleStartTeaBreak}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition cursor-pointer"
            >
              <Coffee className="w-3.5 h-3.5" />
              Tea Break
            </button>
          )}
        </div>
      </div>

      {/* This Week Summary Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 px-4 py-2.5 flex items-center justify-between text-xs shadow-xs">
        <div>
          <span className="text-slate-500 font-medium">This Week: </span>
          <strong className="font-mono text-slate-900 dark:text-white">
            {formatHoursMinutes(myWeekWorkSec)}
          </strong>
        </div>
        <button
          onClick={handleSubmitWeek}
          className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-bold hover:underline cursor-pointer"
        >
          <Send className="w-3 h-3" />
          {weekSubmitted ? 'Synced & Submitted!' : 'Submit Week'}
        </button>
      </div>

      {/* Default Lunch Break Banner */}
      <div
        className={`rounded-2xl border px-4 py-2.5 flex items-center justify-between text-xs ${
          isLunchNow
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-slate-100 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
        }`}
      >
        <div className="flex items-center gap-2 font-medium">
          <Utensils className="w-4 h-4 shrink-0" />
          <span>
            Default Lunch Break: <strong>{lunchStart}</strong> to <strong>{lunchEnd}</strong> (70 mins)
          </span>
        </div>
        {isLunchNow && (
          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white font-semibold text-[11px]">
            Lunch Time Now
          </span>
        )}
      </div>

      {/* Active Running Timer Card */}
      {activeTimer && (
        <div
          className={`rounded-2xl border-2 p-5 shadow-md transition ${
            activeTimer.entryType === 'tea_break'
              ? 'bg-amber-50 border-amber-300'
              : overtimeSeconds > 0
              ? 'bg-rose-50 border-rose-400'
              : 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-400'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                  activeTimer.entryType === 'tea_break'
                    ? 'bg-amber-200 text-amber-900'
                    : overtimeSeconds > 0
                    ? 'bg-rose-600 text-white animate-pulse'
                    : 'bg-indigo-600 text-white'
                }`}
              >
                {activeTimer.entryType === 'tea_break'
                  ? 'Tea Break Running'
                  : overtimeSeconds > 0
                  ? 'Target Time Crossed - Overtime'
                  : 'Task Timer Running'}
              </span>
              <h3 className="text-base font-bold text-slate-900 dark:text-white mt-2">
                {activeTimer.entryType === 'tea_break'
                  ? 'Tea Break'
                  : activeTimer.category === 'Non-Project'
                  ? `${activeTimer.nonProjectType}${
                      activeTimer.natureOfWork ? ` · ${activeTimer.natureOfWork}` : ''
                    }`
                  : `${activeTimer.project} · ${activeTimer.natureOfDesign}${
                      activeTimer.subDesign ? ` · ${activeTimer.subDesign}` : ''
                    }`}
              </h3>
              {(activeTimer.natureOfWork || activeTimer.comments) &&
                activeTimer.entryType !== 'tea_break' && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {activeTimer.natureOfWork}{' '}
                    {activeTimer.comments ? `— ${activeTimer.comments}` : ''}
                  </p>
                )}
            </div>

            <div className="text-right">
              {isTaskTimer ? (
                <>
                  {overtimeSeconds > 0 ? (
                    <div className="text-2xl font-mono font-extrabold text-rose-600">
                      +{formatSeconds(overtimeSeconds)}
                    </div>
                  ) : (
                    <div className="text-2xl font-mono font-extrabold text-indigo-700 dark:text-indigo-300">
                      {formatSeconds(remainingSeconds)}
                    </div>
                  )}
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Elapsed: {formatSeconds(elapsedSeconds)} / {activeTimer.plannedMinutes}m
                  </div>
                </>
              ) : (
                <div className="text-2xl font-mono font-extrabold text-amber-800">
                  {formatSeconds(elapsedSeconds)}
                </div>
              )}
            </div>
          </div>

          {overtimeSeconds > 0 && (
            <div className="mt-3 flex items-center gap-2 text-xs text-rose-700 bg-rose-100/80 px-3 py-2 rounded-xl font-medium">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Your planned target time has elapsed. Click Stop when the task is complete.</span>
            </div>
          )}

          <button
            onClick={onStopTimer}
            className="mt-4 w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
          >
            <Square className="w-4 h-4 fill-current" />
            {activeTimer.entryType === 'tea_break' ? 'End Tea Break' : 'Stop & Complete Task'}
          </button>
        </div>
      )}

      {/* POMODORO TAB VIEW */}
      {subTab === 'pomodoro' && !activeTimer && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center">
            <Timer className="w-7 h-7" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Pomodoro Focus Timer</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Select a focus interval for <strong>{project || nonProjectType}</strong>
            </p>
          </div>

          <div className="flex justify-center gap-2">
            {[15, 25, 45, 50].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPomoMinutes(m)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  pomoMinutes === m
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
              >
                {m}m Focus
              </button>
            ))}
          </div>

          <div className="text-4xl font-mono font-extrabold text-slate-900 dark:text-white py-2">
            {String(pomoMinutes).padStart(2, '0')}:00
          </div>

          <button
            type="button"
            onClick={() => handleStartSelfTask(null, pomoMinutes)}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            Start {pomoMinutes}m Pomodoro Session
          </button>
        </div>
      )}

      {/* LIST TAB VIEW */}
      {subTab === 'list' && (
        <>
          {/* Assigned Tasks from Admin */}
          {myAssignedTasks.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-3">
                <ClipboardList className="w-4 h-4 text-indigo-600" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Admin Assigned Tasks ({myAssignedTasks.length})
                </h3>
              </div>
              <div className="space-y-2.5">
                {myAssignedTasks.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-semibold bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded-md">
                          {t.taskDate} · {t.fromTime} - {t.toTime} ({t.targetMinutes}m)
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                          {t.status}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-1">
                        {t.category === 'Non-Project'
                          ? t.nonProjectType
                          : `${t.project}${t.natureOfDesign ? ` · ${t.natureOfDesign}` : ''}${
                              t.subDesign ? ` · ${t.subDesign}` : ''
                            }`}
                      </div>
                      {(t.natureOfWork || t.comments) && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                          {t.natureOfWork} {t.comments ? `— ${t.comments}` : ''}
                        </p>
                      )}
                    </div>

                    <button
                      onClick={() => handleStartAssignedTask(t)}
                      disabled={!!activeTimer}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold transition cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Start
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Start New Self-Defined Task Form */}
          {!activeTimer && (
            <form
              onSubmit={(e) => handleStartSelfTask(e)}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-indigo-600" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">Start New Task</h3>
                </div>
                <span className="text-[11px] text-slate-500">Set target time and start</span>
              </div>

              {/* Target Time Presets */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Target Time (Minutes)
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {[15, 30, 45, 60, 90, 120, 180].map((m) => (
                    <button
                      type="button"
                      key={m}
                      onClick={() => setPlannedMinutes(m)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        Number(plannedMinutes) === m
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {m >= 60 ? `${m / 60}h` : `${m}m`}
                    </button>
                  ))}
                  <input
                    type="number"
                    min="1"
                    max="720"
                    value={plannedMinutes}
                    onChange={(e) => setPlannedMinutes(e.target.value)}
                    className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-center outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Category Toggle */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                  Category
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {['Project', 'Non-Project'].map((cat) => (
                    <button
                      type="button"
                      key={cat}
                      onClick={() => setCategory(cat)}
                      className={`py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        category === cat
                          ? 'bg-slate-900 dark:bg-indigo-600 text-white border-slate-900 dark:border-indigo-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {addingKind && (
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 flex gap-2">
                  <input
                    type="text"
                    value={newMasterValue}
                    onChange={(e) => setNewMasterValue(e.target.value)}
                    placeholder="Enter new item name..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-indigo-300 bg-white text-slate-900 text-xs outline-none"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleSaveNewMaster}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingKind(null);
                      setNewMasterValue('');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white text-slate-600 text-xs font-semibold border border-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {category === 'Project' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                        Project
                      </label>
                      <button
                        type="button"
                        onClick={() => setAddingKind('project')}
                        className="text-[11px] font-semibold text-indigo-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Add New
                      </button>
                    </div>
                    <select
                      value={project}
                      onChange={(e) => setProject(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {state.masters.projects.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                        Nature of Design
                      </label>
                      <button
                        type="button"
                        onClick={() => setAddingKind('nature_of_design')}
                        className="text-[11px] font-semibold text-indigo-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Add New
                      </button>
                    </div>
                    <select
                      value={natureOfDesign}
                      onChange={(e) => setNatureOfDesign(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      {state.masters.natureOfDesign.map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                        Nature of SubDesign
                      </label>
                      <button
                        type="button"
                        onClick={() => setAddingKind('subdesign')}
                        className="text-[11px] font-semibold text-indigo-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" /> Add to List
                      </button>
                    </div>
                    {subDesignOptions.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={subDesign}
                          onChange={(e) => setSubDesign(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          {subDesignOptions.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={customSubDesign}
                          onChange={(e) => setCustomSubDesign(e.target.value)}
                          placeholder="Or type custom value (optional)"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                      </div>
                    ) : (
                      <input
                        type="text"
                        value={customSubDesign}
                        onChange={(e) => setCustomSubDesign(e.target.value)}
                        placeholder="Type custom SubDesign (optional)"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    )}
                  </div>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Non-Project Type
                    </label>
                    <button
                      type="button"
                      onClick={() => setAddingKind('non_project_type')}
                      className="text-[11px] font-semibold text-indigo-600 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add New
                    </button>
                  </div>
                  <select
                    value={nonProjectType}
                    onChange={(e) => setNonProjectType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {state.masters.nonProjectTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Nature of Work / Task
                  </label>
                  <input
                    type="text"
                    value={natureOfWork}
                    onChange={(e) => setNatureOfWork(e.target.value)}
                    placeholder="e.g., GA Drawing update, Cable routing..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Comments
                  </label>
                  <input
                    type="text"
                    value={comments}
                    onChange={(e) => setComments(e.target.value)}
                    placeholder="Extra notes (optional)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Task Timer ({plannedMinutes} min)
              </button>
            </form>
          )}
        </>
      )}

      {/* Today's Completed Log with Quick Replay */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-600 dark:text-slate-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Today&apos;s Log ({myTodayLogs.length})
            </h3>
          </div>
          <span className="text-xs text-slate-500">{today}</span>
        </div>

        {myTodayLogs.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">
            No tasks or breaks recorded today yet.
          </p>
        ) : (
          <div className="space-y-2">
            {myTodayLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        log.entryType === 'tea_break' ? 'text-amber-600' : 'text-emerald-600'
                      }`}
                    />
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {log.entryType === 'tea_break'
                        ? 'Tea Break'
                        : log.category === 'Non-Project'
                        ? log.nonProjectType
                        : `${log.project}${log.natureOfDesign ? ` · ${log.natureOfDesign}` : ''}`}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    {log.startTime.slice(0, 5)} – {log.endTime.slice(0, 5)}
                    {log.subDesign ? ` · ${log.subDesign}` : ''}
                    {log.natureOfWork ? ` · ${log.natureOfWork}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <div className="text-right">
                    <div className="text-xs font-mono font-bold text-slate-800 dark:text-slate-100">
                      {formatSeconds(log.durationSeconds)}
                    </div>
                    {log.overtimeSeconds > 0 && (
                      <div className="text-[10px] font-mono font-semibold text-rose-600">
                        OT +{formatSeconds(log.overtimeSeconds)}
                      </div>
                    )}
                  </div>
                  {!activeTimer && log.entryType === 'task' && (
                    <button
                      onClick={() => handleReplayLog(log)}
                      title="Restart this task"
                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
