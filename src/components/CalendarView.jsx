import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock } from 'lucide-react';
import { formatHoursMinutes, formatSeconds, todayDateStr } from '../lib/timeUtils';

export default function CalendarView({ logs, activeUserId }) {
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(todayDateStr());

  const userLogs = useMemo(
    () => (activeUserId ? logs.filter((l) => l.userId === activeUserId) : logs),
    [logs, activeUserId]
  );

  const byDate = useMemo(() => {
    const map = {};
    userLogs.forEach((l) => {
      if (!map[l.logDate]) map[l.logDate] = { totalSec: 0, items: [] };
      map[l.logDate].items.push(l);
      if (l.entryType === 'task') {
        map[l.logDate].totalSec += l.durationSeconds || 0;
      }
    });
    return map;
  }, [userLogs]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDayOfWeek = new Date(year, month, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, dateStr });
  }

  const selectedDayData = byDate[selectedDate] || { totalSec: 0, items: [] };
  const monthLabel = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-4 pb-20">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{monthLabel}</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCursor(new Date(year, month - 1, 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setCursor(new Date(year, month + 1, 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400 mb-1.5">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell, idx) => {
            if (!cell) return <div key={`empty-${idx}`} className="h-14" />;
            const info = byDate[cell.dateStr];
            const isSelected = cell.dateStr === selectedDate;
            const isToday = cell.dateStr === todayDateStr();
            return (
              <button
                key={cell.dateStr}
                onClick={() => setSelectedDate(cell.dateStr)}
                className={`h-14 rounded-xl border p-1 flex flex-col items-center justify-between transition cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : isToday
                    ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-300 dark:border-indigo-700 text-indigo-900 dark:text-indigo-200'
                    : 'bg-slate-50/60 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100'
                }`}
              >
                <span className="text-xs font-bold">{cell.day}</span>
                {info?.totalSec > 0 ? (
                  <span
                    className={`text-[10px] font-mono px-1 rounded ${
                      isSelected
                        ? 'bg-white/20 text-white'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200'
                    }`}
                  >
                    {formatHoursMinutes(info.totalSec)}
                  </span>
                ) : (
                  <span className="text-[10px] opacity-30">—</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Entries */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {selectedDate} ({selectedDayData.items.length} entries)
            </h3>
          </div>
          <span className="text-xs font-mono font-bold text-indigo-600">
            {formatHoursMinutes(selectedDayData.totalSec)}
          </span>
        </div>

        {selectedDayData.items.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">No entries logged on this date.</p>
        ) : (
          <div className="space-y-2">
            {selectedDayData.items.map((l) => (
              <div
                key={l.id}
                className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {l.entryType === 'tea_break'
                      ? 'Tea Break'
                      : l.category === 'Non-Project'
                      ? l.nonProjectType
                      : `${l.project}${l.natureOfDesign ? ` · ${l.natureOfDesign}` : ''}`}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    {l.startTime.slice(0, 5)} – {l.endTime.slice(0, 5)}
                    {l.natureOfWork ? ` · ${l.natureOfWork}` : ''}
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-100 shrink-0">
                  {formatSeconds(l.durationSeconds)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
