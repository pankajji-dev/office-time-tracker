import React, { useState } from 'react';
import { CalendarOff, Plus, CheckCircle2 } from 'lucide-react';
import { genUuid, todayDateStr } from '../lib/timeUtils';

export default function TimeOffView({ activeUser, logs, onAddLog }) {
  const [leaveDate, setLeaveDate] = useState(todayDateStr());
  const [leaveType, setLeaveType] = useState('Full Day Leave');
  const [reason, setReason] = useState('');

  if (!activeUser) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 text-center text-xs text-slate-500">
        Please select your Employee ID in Time Tracker first.
      </div>
    );
  }

  const myLeaves = logs.filter(
    (l) => l.userId === activeUser.id && l.category === 'Non-Project' && l.nonProjectType === 'LEAVE'
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const mins = leaveType === 'Half Day Leave' ? 240 : 480;
    onAddLog({
      id: genUuid(),
      userId: activeUser.id,
      userName: activeUser.name,
      logDate: leaveDate,
      entryType: 'task',
      assignedTaskId: '',
      category: 'Non-Project',
      project: '',
      natureOfDesign: '',
      subDesign: '',
      nonProjectType: 'LEAVE',
      natureOfWork: leaveType,
      comments: reason.trim() || leaveType,
      plannedMinutes: mins,
      startTime: '09:00:00',
      endTime: leaveType === 'Half Day Leave' ? '13:00:00' : '17:00:00',
      durationSeconds: mins * 60,
      overtimeSeconds: 0,
      status: 'Completed',
      createdAt: new Date().toISOString(),
    });
    setReason('');
  };

  return (
    <div className="space-y-4 pb-20">
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3"
      >
        <div className="flex items-center gap-2">
          <CalendarOff className="w-4 h-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Log Time Off / Leave</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Date
            </label>
            <input
              type="date"
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Leave Type
            </label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none"
            >
              <option value="Full Day Leave">Full Day Leave</option>
              <option value="Half Day Leave">Half Day Leave</option>
              <option value="Sick Leave">Sick Leave</option>
              <option value="Casual Leave">Casual Leave</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
            Reason / Notes
          </label>
          <input
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Optional reason..."
            className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none"
          />
        </div>

        <button
          type="submit"
          className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Submit Time Off
        </button>
      </form>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-2">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          My Time Off History ({myLeaves.length})
        </h3>
        {myLeaves.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">No time off entries recorded.</p>
        ) : (
          myLeaves.map((l) => (
            <div
              key={l.id}
              className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5 flex items-center justify-between"
            >
              <div>
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  {l.natureOfWork || 'Leave'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {l.logDate} {l.comments ? `· ${l.comments}` : ''}
                </div>
              </div>
              <span className="text-xs font-semibold text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-900/40 px-2 py-0.5 rounded-md">
                {Math.round((l.durationSeconds || 0) / 3600)}h
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
