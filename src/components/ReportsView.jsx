import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { formatHoursMinutes, todayDateStr } from '../lib/timeUtils';

export default function ReportsView({ logs, activeUserId }) {
  const [range, setRange] = useState('week'); // 'today' | 'week' | 'month'

  const filtered = useMemo(() => {
    const today = todayDateStr();
    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 6);
    const weekStr = weekAgo.toISOString().slice(0, 10);
    const monthStr = `${today.slice(0, 7)}-01`;

    return logs.filter((l) => {
      if (activeUserId && l.userId !== activeUserId) return false;
      if (l.entryType !== 'task') return false;
      if (range === 'today') return l.logDate === today;
      if (range === 'week') return l.logDate >= weekStr;
      return l.logDate >= monthStr;
    });
  }, [logs, activeUserId, range]);

  const totalSec = useMemo(
    () => filtered.reduce((acc, l) => acc + (l.durationSeconds || 0), 0),
    [filtered]
  );

  const byProject = useMemo(() => {
    const map = new Map();
    filtered.forEach((l) => {
      const key =
        l.category === 'Non-Project'
          ? `Non-Project: ${l.nonProjectType || 'General'}`
          : l.project || 'Unassigned';
      map.set(key, (map.get(key) || 0) + (l.durationSeconds || 0));
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [filtered]);

  return (
    <div className="space-y-4 pb-20">
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Work Reports</h2>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
            {[
              { id: 'today', label: 'Today' },
              { id: 'week', label: '7 Days' },
              { id: 'month', label: 'Month' },
            ].map((r) => (
              <button
                key={r.id}
                onClick={() => setRange(r.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  range === r.id
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/40 p-3">
            <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
              Total Work Time
            </div>
            <div className="text-xl font-extrabold text-indigo-950 dark:text-white mt-0.5">
              {formatHoursMinutes(totalSec)}
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 p-3">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              Completed Tasks
            </div>
            <div className="text-xl font-extrabold text-emerald-950 dark:text-white mt-0.5">
              {filtered.length}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Time by Project / Type</h3>
        {byProject.length === 0 ? (
          <p className="text-xs text-slate-400 text-center py-6">No project data for this period.</p>
        ) : (
          <div className="space-y-3">
            {byProject.map(([name, sec]) => {
              const pct = totalSec > 0 ? Math.round((sec / totalSec) * 100) : 0;
              return (
                <div key={name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 dark:text-slate-200 truncate pr-2">
                      {name}
                    </span>
                    <span className="font-mono text-slate-600 dark:text-slate-400 shrink-0">
                      {formatHoursMinutes(sec)} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
